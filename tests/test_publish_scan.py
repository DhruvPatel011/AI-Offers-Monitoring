import json
from datetime import datetime, timezone
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import publish_scan
from offers_pipeline import ACTIVE, offer_terms


SCAN_FIXTURE = '''\
import json
import os
from pathlib import Path

assert 'SCAN_PUSH_TOKEN' not in os.environ
assert 'DISCORD_WEBHOOK' not in os.environ
path = Path('public/data.json')
state = json.loads(path.read_text(encoding='utf-8'))
alerts = []
if 'new-offer' not in state['notified'] and os.environ.get('DISCORD_ENABLED') != 'false':
    state['notified'].append('new-offer')
    alerts.append({'version': 'new-offer'})
state['checked'] = '2026-12-02T00:00:00+00:00'
path.write_text(json.dumps(state), encoding='utf-8')
Path('pending-alerts.json').write_text(json.dumps(alerts), encoding='utf-8')
'''


class PublishTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ))
        os.environ.pop('SCAN_PUSH_TOKEN', None)
        os.environ.pop('DISCORD_WEBHOOK', None)
        root = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        self.remote = root / 'remote.git'
        self.writer = root / 'writer'
        self.runner = root / 'runner'
        self.git(root, 'init', '--bare', '--initial-branch=main', str(self.remote))
        self.git(root, 'init', '--initial-branch=main', str(self.writer))
        self.git(self.writer, 'remote', 'add', 'origin', self.remote.as_uri())
        (self.writer / 'public').mkdir()
        (self.writer / 'public/data').mkdir()
        self.initial = {'schema': 1, 'notified': ['old-offer'], 'sources': [], 'offers': []}
        self.write_state(self.initial)
        (self.writer / 'scanner.py').write_text(SCAN_FIXTURE, encoding='utf-8')
        (self.writer / 'news_collector.py').write_text('# No news changes in this fixture.\n', encoding='utf-8')
        (self.writer / 'monitor_collector.py').write_text('# No monitoring changes in this fixture.\n', encoding='utf-8')
        (self.writer / publish_scan.NEWS_STATE).write_text('{"schema":1,"records":[]}', encoding='utf-8')
        (self.writer / publish_scan.MONITOR_STATE).write_text('{"schema":1,"runs":[]}', encoding='utf-8')
        (self.writer / '.gitignore').write_text('pending-alerts.json\ndelivery-receipts.json\n', encoding='utf-8')
        self.push_writer()
        self.git(root, 'clone', '--depth=1', self.remote.as_uri(), str(self.runner))
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(self.runner)

    def git(self, cwd, *args):
        result = subprocess.run(
            ['git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', *args],
            cwd=cwd, capture_output=True, text=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout.strip()

    def write_state(self, state):
        (self.writer / publish_scan.STATE).write_text(json.dumps(state), encoding='utf-8')

    def push_writer(self):
        self.git(self.writer, 'add', '.')
        self.git(self.writer, 'commit', '-m', 'Fixture update')
        self.git(self.writer, 'push', 'origin', 'main')
        return self.git(self.writer, 'rev-parse', 'HEAD')

    def read_remote(self, path):
        return self.git(self.remote, 'show', f'main:{path}')

    def test_publishes_only_snapshot_before_enabling_alert_step(self):
        output = self.runner.parent / 'output'
        env = {'SCAN_PUSH_TOKEN': 'fixture', 'GITHUB_REF_NAME': 'main', 'GITHUB_OUTPUT': str(output)}
        with patch.dict(os.environ, env):
            publish_scan.main()
        self.assertEqual(output.read_text(encoding='utf-8'), 'published=true\nalerts=true\n')
        published = json.loads(self.read_remote(publish_scan.STATE))
        self.assertEqual(published['notified'], ['old-offer', 'new-offer'])
        changed = self.git(self.remote, 'diff-tree', '--no-commit-id', '--name-only', '-r', 'main')
        self.assertEqual(changed, publish_scan.STATE)

        head = self.git(self.remote, 'rev-parse', 'main')
        self.assertFalse(publish_scan.publish('main'))
        self.assertEqual(self.git(self.remote, 'rev-parse', 'main'), head)

    def test_push_race_rescans_and_keeps_newer_snapshot_and_claims(self):
        original_git = publish_scan.git
        winner = None

        def advance_on_push(*args, **kwargs):
            nonlocal winner
            if args[0] == 'push' and winner is None:
                state = {**self.initial, 'sources': [{'provider': 'Fixture provider', 'url': 'https://openai.com/fixture'}],
                         'notified': ['old-offer', 'new-offer', 'concurrent-offer']}
                self.write_state(state)
                (self.writer / 'README.md').write_text('Concurrent edit', encoding='utf-8')
                winner = self.push_writer()
            return original_git(*args, **kwargs)

        with patch.object(publish_scan, 'git', side_effect=advance_on_push):
            self.assertFalse(publish_scan.publish('main'))
        self.assertIsNotNone(winner)
        self.assertEqual(self.git(self.remote, 'rev-parse', 'main^'), winner)
        self.assertEqual(self.read_remote('README.md'), 'Concurrent edit')
        state = json.loads(self.read_remote(publish_scan.STATE))
        self.assertEqual(state['sources'], [{'provider': 'Fixture provider', 'url': 'https://openai.com/fixture'}])
        self.assertEqual(state['notified'], ['old-offer', 'new-offer', 'concurrent-offer'])
        self.assertEqual(json.loads(Path(publish_scan.PENDING).read_text(encoding='utf-8')), [])

    def test_refuses_to_publish_with_different_scan_inputs(self):
        (self.writer / 'offers.json').write_text('[]', encoding='utf-8')
        updated = self.push_writer()
        with self.assertRaisesRegex(RuntimeError, 'registry or tests changed'):
            publish_scan.publish('main')
        self.assertEqual(self.git(self.remote, 'rev-parse', 'main'), updated)
        self.assertFalse(Path(publish_scan.PENDING).exists())

    def test_recovers_corrupt_tip_without_queueing_alerts(self):
        (self.writer / publish_scan.STATE).write_text('{corrupt', encoding='utf-8')
        self.push_writer()
        self.assertFalse(publish_scan.publish('main'))
        published = json.loads(self.read_remote(publish_scan.STATE))
        self.assertEqual(published['notified'], ['old-offer'])
        self.assertEqual(published['checked'], '2026-12-02T00:00:00+00:00')

    def test_backup_requires_stale_or_failed_snapshot(self):
        path = Path(publish_scan.STATE)
        state = {**self.initial, 'checked': '2026-12-02T00:00:00+00:00', 'successful': 15}
        path.write_text(json.dumps(state), encoding='utf-8')
        self.assertFalse(publish_scan.backup_needed(path, datetime(2026, 12, 2, 1, 15, tzinfo=timezone.utc)))
        self.assertTrue(publish_scan.backup_needed(path, datetime(2026, 12, 2, 1, 16, tzinfo=timezone.utc)))
        path.write_text('{invalid', encoding='utf-8')
        self.assertTrue(publish_scan.backup_needed(path))

    def test_backup_rechecks_offers_when_only_unrelated_sources_succeeded(self):
        path = Path(publish_scan.STATE)
        registry = json.loads((Path(publish_scan.__file__).parent / 'offers.json').read_bytes())
        terms = offer_terms(next(row for row in registry if row['id'] == 'airtel-adobe-express-2026'))
        checked = '2026-12-04T10:00:00+00:00'
        offer = {**terms, 'version': 'fixture', 'status': ACTIVE, 'firstSeen': checked, 'verifiedAt': checked}
        state = {**self.initial, 'offerSchema': 2, 'checked': checked, 'successful': 1, 'failed': 0,
                 'sources': [{'url': 'https://openai.com/news/'}],
                 'offers': [{**offer, 'verification': 'needs-recheck', 'stale': True}]}
        path.write_text(json.dumps(state), encoding='utf-8')
        now = datetime.fromisoformat(state['checked'])
        self.assertTrue(publish_scan.backup_needed(path, now))
        path.write_text(json.dumps({**state, 'offers': [{**offer, 'verification': 'verified', 'stale': False,
                                                        'verifiedAt': state['checked']}]}), encoding='utf-8')
        self.assertFalse(publish_scan.backup_needed(path, now))

    def test_push_failure_does_not_release_alert_step(self):
        original_git = publish_scan.git
        pushes = []

        def reject_push(*args, **kwargs):
            if args[0] == 'push':
                pushes.append(args)
                return subprocess.CompletedProcess(args, 1)
            return original_git(*args, **kwargs)

        output = self.runner.parent / 'output'
        env = {'SCAN_PUSH_TOKEN': 'fixture', 'GITHUB_REF_NAME': 'main', 'GITHUB_OUTPUT': str(output)}
        with patch.object(publish_scan, 'git', side_effect=reject_push), patch.dict(os.environ, env):
            with self.assertRaisesRegex(SystemExit, 'push failed without a branch update'):
                publish_scan.main()
        self.assertEqual(len(pushes), 1)
        self.assertFalse(output.exists())
        self.assertEqual(json.loads(self.read_remote(publish_scan.STATE)), self.initial)

    def test_repeated_races_stop_after_the_attempt_budget(self):
        original_git = publish_scan.git
        winners = []

        def advance_on_push(*args, **kwargs):
            if args[0] == 'push':
                (self.writer / 'README.md').write_text(str(len(winners)), encoding='utf-8')
                winners.append(self.push_writer())
            return original_git(*args, **kwargs)

        with patch.object(publish_scan, 'git', side_effect=advance_on_push):
            with self.assertRaisesRegex(RuntimeError, 'kept changing'):
                publish_scan.publish('main')
        self.assertEqual(len(winners), publish_scan.MAX_ATTEMPTS)
        self.assertEqual(self.git(self.remote, 'rev-parse', 'main'), winners[-1])
        self.assertEqual(json.loads(self.read_remote(publish_scan.STATE)), self.initial)

    def test_rejects_alert_without_claim_in_snapshot(self):
        Path(publish_scan.PENDING).write_text('[{"version":"unclaimed"}]', encoding='utf-8')
        with self.assertRaisesRegex(RuntimeError, 'must have claims'):
            publish_scan.has_claimed_alerts()

    def test_optional_snapshot_cannot_release_alert_with_no_offer_snapshot_change(self):
        scanner = """from pathlib import Path
Path('pending-alerts.json').write_text('[{"version":"old-offer"}]', encoding='utf-8')
"""
        collector = """from pathlib import Path
Path('public/data/monitoring.json').write_text('{"schema":1,"runs":[{}]}', encoding='utf-8')
"""
        (self.writer / 'scanner.py').write_text(scanner, encoding='utf-8')
        (self.writer / 'monitor_collector.py').write_text(collector, encoding='utf-8')
        head = self.push_writer()
        self.git(self.runner, 'pull', '--ff-only')
        with self.assertRaisesRegex(RuntimeError, 'newly persisted snapshot'):
            publish_scan.publish('main')
        self.assertEqual(self.git(self.remote, 'rev-parse', 'main'), head)

    def test_receipt_publication_filters_private_fields_and_is_idempotent(self):
        event, failed_event = 'a' * 64, 'b' * 64
        self.write_state({**self.initial, 'notified': [event, failed_event]})
        previous = self.push_writer()
        record = {'id': event, 'offer': 'fixture', 'checked': '2026-12-02T00:00:00+00:00',
                  'outcome': 'accepted', 'httpStatus': 204}
        failure = {**record, 'id': failed_event, 'outcome': 'failed', 'httpStatus': None}
        Path(publish_scan.RECEIPTS).write_text(json.dumps([
            {**record, 'id': 'c' * 64}, {**record, 'outcome': 'failed'}, {**record, 'checked': 'Unknown'},
            {**record, 'private': 'fixture field'}, {**record, 'httpStatus': 200}, failure,
        ]), encoding='utf-8')
        publish_scan.publish_delivery('main')
        self.assertEqual(self.git(self.remote, 'rev-parse', 'main^'), previous)
        snapshot = json.loads(self.read_remote(publish_scan.DELIVERY_STATE))
        self.assertEqual(snapshot['schema'], 1)
        self.assertTrue(publish_scan.utc_timestamp(snapshot['checked']))
        self.assertEqual(snapshot['records'], [record, failure])
        self.assertEqual(self.git(self.remote, 'diff-tree', '--no-commit-id', '--name-only', '-r', 'main'),
                         publish_scan.DELIVERY_STATE)
        head = self.git(self.remote, 'rev-parse', 'main')
        publish_scan.publish_delivery('main')
        self.assertEqual(self.git(self.remote, 'rev-parse', 'main'), head)

    def test_receipt_push_race_preserves_concurrent_records(self):
        new_event, other_event = 'a' * 64, 'b' * 64
        self.write_state({**self.initial, 'notified': [new_event, other_event]})
        self.push_writer()
        record = {'id': new_event, 'offer': 'fixture', 'checked': '2026-12-02T03:00:00+00:00',
                  'outcome': 'accepted', 'httpStatus': 204}
        other = {**record, 'id': other_event, 'checked': '2026-12-02T04:00:00+00:00'}
        Path(publish_scan.RECEIPTS).write_text(json.dumps([record]), encoding='utf-8')
        original_git = publish_scan.git
        winner = None

        def advance_on_push(*args, **kwargs):
            nonlocal winner
            if args[0] == 'push' and winner is None:
                snapshot = {'schema': 1, 'checked': other['checked'], 'records': [other]}
                (self.writer / publish_scan.DELIVERY_STATE).write_text(json.dumps(snapshot), encoding='utf-8')
                winner = self.push_writer()
            return original_git(*args, **kwargs)

        with patch.object(publish_scan, 'git', side_effect=advance_on_push):
            publish_scan.publish_delivery('main')
        self.assertEqual(self.git(self.remote, 'rev-parse', 'main^'), winner)
        self.assertEqual(json.loads(self.read_remote(publish_scan.DELIVERY_STATE))['records'], [other, record])
