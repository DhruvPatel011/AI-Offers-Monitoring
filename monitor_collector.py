"""Keep bounded history of published observations and official status checks."""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
import subprocess
import sys
from unicodedata import normalize
from urllib.parse import urlsplit

from scanner import offer_terms, read, stamp, write
from offers_pipeline import BASE_FIELDS, DETAIL_FIELDS
from source_reader import SourceReadError, clean, fetch, sha, valid_url


ROOT = Path(__file__).resolve().parent
DESTINATION = ROOT / 'public/data/monitoring.json'
STATUS = (
    ('GitHub', 'https://www.githubstatus.com/api/v2/incidents/unresolved.json'),
    ('Cloudflare', 'https://www.cloudflarestatus.com/api/v2/incidents/unresolved.json'),
)
OFFER_TERMS = tuple(field for field in BASE_FIELDS if field not in ('id', 'expiry')) + DETAIL_FIELDS
PRICE_FIELDS = ('Free allowance', 'Billing', 'Hosted pricing', 'Pricing', 'Rate limits', 'Quota scope',
                'RPM', 'RPD', 'TPM', 'TPD', 'Lifecycle', 'Context')
OPENROUTER_MODELS = 'https://openrouter.ai/api/v1/models'
FREE_MODEL_ID = re.compile(r'[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+:free')


def utc_timestamp(text):
    try:
        value = datetime.fromisoformat(text)
        return value.astimezone(timezone.utc).isoformat(timespec='seconds') if value.tzinfo else None
    except (TypeError, ValueError, OverflowError):
        return None


def price_catalog(root):
    entries = {}
    for module in ('apis', 'models'):
        for record in read(root / f'public/data/{module}.json', {}).get('records', []):
            fields = {key: normalize('NFC', clean(record['facts'][key]))
                      for key in PRICE_FIELDS if key in record.get('facts', {})}
            if fields:
                entries[f"{module}:{record['id']}"] = {'title': record['title'], 'source': record['source'], 'fields': fields}
    return entries


def term_changes(before, after, fields):
    return [{'field': key, 'before': before.get(key), 'after': after.get(key)}
            for key in fields if before.get(key) != after.get(key)]


def history(previous, baseline, current, prices, duration=None, started=None):
    observed = utc_timestamp(current.get('checked'))
    previous_runs = {row['checked']: row for row in previous.get('runs', [])}
    if observed:
        same_run = previous_runs.get(observed, {})
        if duration is None:
            duration = same_run.get('durationSeconds')
        previous_runs[observed] = {'checked': observed, 'started': utc_timestamp(started) or same_run.get('started'),
                                   'successful': current['successful'],
                                   'failed': current['failed'], 'durationSeconds': duration}
    changes = {row['id']: row for row in previous.get('changes', [])}
    previous_offers = {offer['id']: offer for offer in baseline.get('offers', [])}

    def add(kind, record_id, title, source, fields):
        if not observed or not fields:
            return
        key = sha(json.dumps([kind, record_id, observed, fields], sort_keys=True, ensure_ascii=False))
        changes[key] = {'id': key, 'kind': kind, 'record': record_id, 'title': title,
                        'source': source, 'observed': observed, 'fields': fields}

    for offer in current.get('offers', []):
        prior = previous_offers.get(offer['id'])
        if offer.get('stale') or offer['status'] == 'Needs recheck':
            continue
        if prior:
            before, after = offer_terms(prior) or prior, offer_terms(offer) or offer
            fields = term_changes({'claimDeadline': before.get('expiry'), **before},
                                  {'claimDeadline': after.get('expiry'), **after}, OFFER_TERMS)
        elif utc_timestamp(baseline.get('checked')):
            fields = [{'field': 'Review', 'before': None, 'after': 'First seen in reviewed offers'}]
        else:
            fields = []
        add('offer', offer['id'], offer['title'], offer['source'], fields)

    for key, record in prices.items():
        prior = previous.get('prices', {}).get(key)
        if prior:
            fields = term_changes(prior['fields'], record['fields'], PRICE_FIELDS)
            add('pricing', key, record['title'], record['source'], fields)

    return {
        'runs': sorted(previous_runs.values(), key=lambda row: row['checked'], reverse=True)[:168],
        'changes': sorted(changes.values(), key=lambda row: row['observed'], reverse=True)[:120],
        'prices': prices,
    }


def status_incidents(body, url):
    try:
        data = json.loads(body)
    except (TypeError, ValueError, UnicodeError) as error:
        raise SourceReadError('Unreadable status response') from error
    if not isinstance(data, dict) or not isinstance(data.get('incidents'), list):
        raise SourceReadError('Invalid incident list')
    host = urlsplit(url).hostname
    incidents = []
    for item in data['incidents']:
        if not isinstance(item, dict) or not all(isinstance(item.get(k), str) and item[k].strip()
                                               for k in ('id', 'name', 'status', 'shortlink')):
            raise SourceReadError('Invalid status incident')
        checked = utc_timestamp(item.get('updated_at'))
        destination = item['shortlink']
        # Statuspage also returns branded shortlinks. Link to the official incident page instead.
        if not valid_url(destination, {host}):
            if not item['id'].isalnum():
                raise SourceReadError('Invalid status incident link')
            destination = f'https://{host}/incidents/{item["id"]}'
        if not checked:
            raise SourceReadError('Invalid status incident timestamp')
        incidents.append({'id': item['id'], 'title': item['name'][:200], 'state': item['status'][:50],
                          'updated': checked, 'url': destination})
    return incidents[:25]


def service_status(previous, checked):
    by_name = {row['provider']: row for row in previous}
    states = []
    for name, url in STATUS:
        prior = by_name.get(name, {})
        state = {'provider': name, 'url': url, 'checked': checked, 'lastSuccess': prior.get('lastSuccess'),
                 'incidents': prior.get('incidents', []), 'error': None}
        try:
            body, _, _, _ = fetch(url, hosts={urlsplit(url).hostname}, content_types=('application/json',))
            state['incidents'] = status_incidents(body, url)
            state['lastSuccess'] = checked
        except SourceReadError as error:
            state['error'] = str(error)
        states.append(state)
    return states


def openrouter_free_metadata(body):
    try:
        document = json.loads(body)
    except (TypeError, ValueError, UnicodeError) as error:
        raise SourceReadError('Unreadable model response') from error
    rows = document.get('data') if isinstance(document, dict) else None
    if not isinstance(rows, list) or not 1 <= len(rows) <= 2000:
        raise SourceReadError('Invalid model list')
    models = {}
    for row in rows:
        model = row.get('id') if isinstance(row, dict) else None
        if not isinstance(model, str) or not model or len(model) > 200:
            raise SourceReadError('Invalid model ID')
        if not FREE_MODEL_ID.fullmatch(model):
            continue
        prices = row.get('pricing')
        if not isinstance(prices, dict):
            raise SourceReadError('Invalid free model pricing')
        amounts = [prices.get('prompt'), prices.get('completion'), prices.get('request', '0')]
        if any(not isinstance(value, str) or not re.fullmatch(r'[0-9]+(?:\.[0-9]+)?', value)
               for value in amounts):
            raise SourceReadError('Invalid free model pricing')
        if all(re.fullmatch(r'0(?:\.0+)?', value) for value in amounts):
            context = row.get('context_length')
            # This is the router's advertised limit and belongs only to its routing ID.
            models[model] = context if type(context) is int and 1 <= context <= 100_000_000 else None
    return {model: models[model] for model in sorted(models)[:12]}


def openrouter_free_models(body):
    return list(openrouter_free_metadata(body))


def api_models(previous, checked):
    last_check = utc_timestamp(previous.get('checked'))
    if last_check:
        age = datetime.fromisoformat(checked) - datetime.fromisoformat(last_check)
        if 0 <= age.total_seconds() < 86400:
            return previous
    current = {'source': OPENROUTER_MODELS, 'checked': checked, 'lastSuccess': previous.get('lastSuccess'),
               'records': previous.get('records', []), 'contexts': previous.get('contexts', {}), 'error': None}
    try:
        body, _, _, _ = fetch(OPENROUTER_MODELS, hosts={'openrouter.ai'}, content_types=('application/json',))
        models = openrouter_free_metadata(body)
        current['records'] = list(models)
        current['contexts'] = {model: size for model, size in models.items() if size is not None}
        current['lastSuccess'] = checked
    except SourceReadError as error:
        current['error'] = str(error)
    return current


def run(duration=None, started=None, baseline_commit='HEAD'):
    baseline = json.loads(subprocess.check_output(['git', 'show', f'{baseline_commit}:public/data.json'], cwd=ROOT))
    current = read(ROOT / 'public/data.json', {})
    previous = read(DESTINATION, {})
    checked = stamp()
    data = history(previous, baseline, current, price_catalog(ROOT), duration, started)
    states = service_status(previous.get('services', []), checked)
    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    write(DESTINATION, {'schema': 1, 'checked': checked, **data, 'services': states,
                        'apiModels': api_models(previous.get('apiModels') or {}, checked)})


if __name__ == '__main__':
    run(float(sys.argv[1]) if len(sys.argv) > 1 else None, *sys.argv[2:4])
