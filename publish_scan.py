"""Publish scan state from a clean Actions checkout of the default branch."""

import base64
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

from monitor_collector import utc_timestamp
from scanner import CANDIDATES, stamp, valid_state, write
from offers_pipeline import instant


STATE = 'public/data.json'
NEWS_STATE = 'public/data/news.json'
MONITOR_STATE = 'public/data/monitoring.json'
DELIVERY_STATE = 'public/data/delivery.json'
RECEIPTS = 'delivery-receipts.json'
PENDING = 'pending-alerts.json'
SCAN_INPUTS = (
    'scanner.py', 'offers_pipeline.py', 'source_reader.py', 'news_collector.py', 'monitor_collector.py', 'publish_scan.py', 'sources.json',
    'offers.json', 'news_reviewed.json', 'requirements.txt', 'tests', '.github/workflows/scan.yml', 'public/data/apis.json',
    'public/data/models.json', 'public/js/data.mjs', 'public/js/offer-lifecycle.mjs',
)
MAX_ATTEMPTS = 3


def backup_needed(path=Path(STATE), now=None):
    try:
        state = json.loads(path.read_bytes())
        checked = utc_timestamp(state.get('checked')) if valid_state(state) else None
        if not checked or not state.get('successful'):
            return True
        now = now or datetime.now(timezone.utc)
        max_age = timedelta(minutes=75)
        if not timedelta(0) <= now - datetime.fromisoformat(checked) <= max_age:
            return True
        offers = [row for row in state['offers'] if row.get('status') != 'Ended']
        return bool(state.get('offerSchema') == 2 and offers and not any(
            row.get('verifiedAt') and not row.get('stale') and row.get('verification') == 'verified'
            and timedelta(0) <= now - instant(row['verifiedAt']) <= max_age for row in offers
        ))
    except (OSError, ValueError, TypeError):
        return True


def git(*args, env=None, capture=False, check=True):
    return subprocess.run(
        ['git', *args], env=env, encoding='utf-8',
        stdout=subprocess.PIPE if capture else None, check=check,
    )


def remote_tip(ref, credentials):
    git('fetch', '--no-tags', '--depth=12', '--refmap=', 'origin', ref, env=credentials)
    return git('rev-parse', 'FETCH_HEAD', capture=True).stdout.strip()


def has_claimed_alerts():
    pending = json.loads(Path(PENDING).read_text(encoding='utf-8'))
    state = json.loads(Path(STATE).read_text(encoding='utf-8'))
    if not isinstance(state, dict) or state.get('schema') != 1 or not isinstance(state.get('notified'), list):
        raise RuntimeError('Scanner produced invalid publication state')
    if state.get('offerSchema') == 2 and not valid_state(state):
        raise RuntimeError('Scanner produced invalid offer records')
    if not isinstance(pending, list) or any(
        not isinstance(offer, dict) or not isinstance(offer.get('version'), str)
        or offer['version'] not in state['notified'] for offer in pending
    ):
        raise RuntimeError('Pending alerts must have claims in the snapshot')
    return bool(pending)


def ensure_tested_inputs(tested, tip):
    inputs = git('diff', '--quiet', tested, tip, '--', *SCAN_INPUTS, check=False)
    if inputs.returncode == 1:
        raise RuntimeError('Scan code, registry or tests changed on the branch. Run a new scan from the updated branch.')
    inputs.check_returncode()


def commit_and_push(outputs, ref, credentials, message):
    git('add', '--', *outputs)
    staged = git('diff', '--cached', '--quiet', '--', *outputs, check=False)
    if staged.returncode == 0:
        return None
    if staged.returncode != 1:
        staged.check_returncode()
    git('-c', 'user.name=github-actions[bot]',
        '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
        'commit', '-m', message, '--', *outputs)
    return git('push', 'origin', f'HEAD:{ref}', env=credentials, check=False).returncode == 0


def recover_snapshot():
    path = Path(STATE)
    if not path.exists():
        raise RuntimeError('Expected a tracked scan snapshot')
    try:
        current = json.loads(path.read_bytes())
    except ValueError:
        current = None
    if valid_state(current):
        return None
    # Restore only from Git history of the current tip. A corrupt tip must not reset
    # the published offers or the notification claims to empty state.
    commits = git('log', '-n', '10', '--format=%H', '--', STATE, capture=True).stdout.splitlines()[1:]
    for commit in commits:
        try:
            prior = json.loads(git('show', f'{commit}:{STATE}', capture=True).stdout)
        except ValueError:
            continue
        if valid_state(prior):
            write(path, prior)
            print(f'::warning::Recovered the previous valid offer snapshot from {commit[:12]}')
            return commit
    raise RuntimeError('No valid offer snapshot found in the recent default-branch history')


def publish(branch, credentials=None, *, backup=False):
    ref = f'refs/heads/{branch}'
    git('check-ref-format', ref)
    if git('status', '--porcelain', '--untracked-files=no', capture=True).stdout:
        raise RuntimeError('A clean tracked checkout is required for publication')
    tested = git('rev-parse', 'HEAD', capture=True).stdout.strip()
    tip = remote_tip(ref, credentials)

    for attempt in range(1, MAX_ATTEMPTS + 1):
        ensure_tested_inputs(tested, tip)

        git('switch', '--detach', tip)
        if backup and not backup_needed():
            print('Backup scan skipped: the latest default-branch snapshot is fresh')
            return False
        recovered = recover_snapshot()
        started = stamp()
        start = time.monotonic()
        scan_env = {**os.environ, 'DISCORD_ENABLED': 'false'} if recovered else None
        subprocess.run([sys.executable, 'scanner.py'], env=scan_env, check=True)
        duration = str(round(time.monotonic() - start, 2))
        outputs = [STATE]
        if Path(CANDIDATES).exists():
            outputs.append(CANDIDATES)
        monitoring_args = [duration, started] + ([recovered] if recovered else [])
        for script, path, args, timeout in (
            ('news_collector.py', NEWS_STATE, [], 150), ('monitor_collector.py', MONITOR_STATE, monitoring_args, 90)
        ):
            try:
                collector = subprocess.run([sys.executable, script, *args], check=False, timeout=timeout)
            except subprocess.TimeoutExpired:
                print(f'::warning::{script} exceeded its time budget. Keeping its published snapshot.')
                continue
            if collector.returncode == 0:
                outputs.append(path)
            else:
                print(f'::warning::{script} failed. Skipping its snapshot.')
        alerts = has_claimed_alerts()
        if alerts:
            updated = git('diff', '--quiet', 'HEAD', '--', STATE, check=False)
            if updated.returncode == 0:
                raise RuntimeError('Pending alerts require a newly persisted snapshot')
            if updated.returncode != 1:
                updated.check_returncode()
        snapshot = json.loads(Path(STATE).read_bytes())
        if snapshot.get('offerSchema') == 2:
            snapshot['publishedAt'] = stamp()
            write(Path(STATE), snapshot)
        pushed = commit_and_push(outputs, ref, credentials, 'Update offer monitor data [skip ci]')
        if pushed is None:
            print('Scan snapshot is unchanged')
            return False
        if pushed:
            if output := os.environ.get('GITHUB_OUTPUT'):
                with Path(output).open('a', encoding='utf-8') as file:
                    file.write('published=true\n')
            return alerts

        updated = remote_tip(ref, credentials)
        if updated == tip:
            raise RuntimeError('Snapshot push failed without a branch update. Check Actions write permissions and branch rules.')
        if attempt < MAX_ATTEMPTS:
            print('Branch advanced during publication. Rescanning from its latest snapshot.')
        tip = updated

    raise RuntimeError('Branch kept changing during publication. Run a new scan.')


def publish_delivery(branch, credentials=None):
    receipt_file = Path(RECEIPTS)
    if not receipt_file.exists():
        return
    receipts = json.loads(receipt_file.read_text(encoding='utf-8'))
    if not isinstance(receipts, list):
        raise RuntimeError('Invalid delivery receipts')
    if not receipts:
        return

    ref = f'refs/heads/{branch}'
    git('check-ref-format', ref)
    tested = git('rev-parse', 'HEAD', capture=True).stdout.strip()
    tip = remote_tip(ref, credentials)
    for _ in range(MAX_ATTEMPTS):
        ensure_tested_inputs(tested, tip)
        git('switch', '--detach', tip)
        published = json.loads(Path(STATE).read_text(encoding='utf-8'))
        path = Path(DELIVERY_STATE)
        current = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'schema': 1, 'checked': None, 'records': []}
        records = {row['id']: row for row in current['records']}
        claims = set(published.get('notified', []))
        for row in receipts:
            record = delivery_outcome(row, claims)
            if record:
                records.setdefault(record['id'], record)
        ordered = sorted(records.values(), key=lambda row: row['checked'], reverse=True)[:100]
        if ordered == current['records']:
            return
        write(path, {'schema': 1, 'checked': stamp(), 'records': ordered})
        if commit_and_push([DELIVERY_STATE], ref, credentials, 'Record alert delivery outcomes [skip ci]') is not False:
            return
        updated = remote_tip(ref, credentials)
        if updated == tip:
            raise RuntimeError('Delivery outcome push failed. Check Actions permissions and branch rules.')
        tip = updated
    raise RuntimeError('Branch kept changing while recording delivery outcomes.')


def delivery_outcome(row, claims):
    if not isinstance(row, dict):
        return None
    event, offer, outcome = row.get('id'), row.get('offer'), row.get('outcome')
    checked = utc_timestamp(row.get('checked'))
    if (not isinstance(event, str) or not re.fullmatch(r'[0-9a-f]{64}', event) or event not in claims or
            not isinstance(offer, str) or not re.fullmatch(r'[a-z0-9-]{1,80}', offer) or not checked):
        return None
    code = row.get('httpStatus')
    if code is not None and (type(code) is not int or not 100 <= code <= 599):
        return None
    if outcome != ('accepted' if code is not None and 200 <= code < 300 else 'failed'):
        return None
    return {'id': event, 'offer': offer, 'checked': checked, 'outcome': outcome, 'httpStatus': code}


def main():
    token = os.environ.pop('SCAN_PUSH_TOKEN', '')
    if not token:
        raise SystemExit('Missing GitHub publication token')
    authorization = base64.b64encode(f'x-access-token:{token}'.encode()).decode('ascii')
    credentials = {
        **os.environ,
        'GIT_TERMINAL_PROMPT': '0',
        'GIT_CONFIG_COUNT': '1',
        'GIT_CONFIG_KEY_0': 'http.https://github.com/.extraheader',
        'GIT_CONFIG_VALUE_0': f'Authorization: Basic {authorization}',
    }
    try:
        if sys.argv[1:] == ['delivery']:
            publish_delivery(os.environ['GITHUB_REF_NAME'], credentials)
            return
        alerts = publish(os.environ['GITHUB_REF_NAME'], credentials, backup=os.environ.get('SCAN_BACKUP') == 'true')
    except RuntimeError as error:
        raise SystemExit(str(error)) from error
    with Path(os.environ['GITHUB_OUTPUT']).open('a', encoding='utf-8') as output:
        output.write(f'alerts={str(alerts).lower()}\n')


if __name__ == '__main__':
    main()
