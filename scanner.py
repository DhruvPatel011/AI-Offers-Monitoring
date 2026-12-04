"""Hourly evidence watch; no AI API. Public output contains metadata only."""
import json, os, sys, time, re
from datetime import date, datetime, timezone
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
import requests
from source_reader import SourceReadError, fetch, extract, retry_deferred, sha, valid_url
from offers_pipeline import (
    ACTIVE, BASE_FIELDS as OFFER_FIELDS, ENDED, IST, OPENAI_FREE_REFERRAL,
    PROMOTION, SAFE_STALE, UPCOMING, XML_TYPES, airtel_adobe, boundary, fingerprint, google_student,
    instant, offer_date, offer_terms, offer_url, openai_free_referral, parse_feed, validate_offer,
)

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'public/data.json'
CANDIDATES = 'offer-candidates.json'
EMPTY_PAGE_DIGEST = sha('')
MAX_DISCOVERED = 14
MAX_CANDIDATES = 160
ADAPTERS = {'airtel-adobe': airtel_adobe, 'google-student': google_student}
def stamp(): return datetime.now(timezone.utc).isoformat(timespec='seconds')
def read(p, default): return json.loads(p.read_text('utf-8')) if p.exists() else default
def write(p,x):
    tmp=p.with_suffix('.tmp'); tmp.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8'); tmp.replace(p)
def scan_one(item):
    provider,url,mode=item
    try:
        html,final,_,_=fetch(url, content_types=XML_TYPES) if mode == 'feed' else fetch(url)
        if html is None: raise SourceReadError('No current page content')
        result = parse_feed(html, final) if mode == 'feed' else extract(html, final, mode, full=True)
        return dict(provider=provider,url=url,mode=mode,checked=stamp(),error=None),result
    except SourceReadError as error:
        row = dict(provider=provider,url=url,mode=mode,checked=stamp(),error=str(error))
        if error.retry_at:
            row['retryAfter'] = error.retry_at
        return row, None


def discovery_url(url):
    if not valid_url(url):
        return None
    parts = urlsplit(url)
    return offer_url(parts._replace(path=parts.path.rstrip('/') or '/', query='', fragment='').geturl())

def update_page(row,result,previous):
    row=dict(row)
    if previous.get('digest') == EMPTY_PAGE_DIGEST:
        # Older scans counted empty extracts as successes and stored this digest.
        previous = {}
    if result is None:
        row.update(digest=previous.get('digest'),changed=previous.get('changed'),last_success=previous.get('last_success'))
    else:
        digest=sha(json.dumps(result,sort_keys=True) if isinstance(result,dict) else result)
        row.update(digest=digest,last_success=row['checked'],changed=(row['checked'] if previous.get('digest') and previous['digest']!=digest else previous.get('changed')))
    return row

def legacy_offer_notified(record, notified):
    # The old fingerprint included lifecycle. Check every status for these exact terms.
    if not isinstance(record, dict) or any(key not in record for key in OFFER_FIELDS):
        return False
    raw_terms = {key: record[key] for key in OFFER_FIELDS}
    return any(fingerprint({**raw_terms, 'status': status}) in notified for status in (ACTIVE, UPCOMING, ENDED))


def valid_state(state):
    if not isinstance(state, dict) or state.get('schema') != 1:
        return False
    if any(not isinstance(state.get(key, []), list) for key in ('sources', 'offers', 'notified', 'seenOffers')):
        return False
    if any(key not in state for key in ('sources', 'offers', 'notified')):
        return False
    if any(not isinstance(value, str) for value in state['notified'] + state.get('seenOffers', [])):
        return False
    if any(not isinstance(row, dict) or not valid_url(row.get('url')) for row in state['sources']):
        return False
    offers = state['offers']
    if not all(offer_terms(row) and isinstance(row.get('version'), str) for row in offers):
        return False
    if len({row['id'] for row in offers}) != len(offers):
        return False
    if state.get('offerSchema') != 2:
        return state.get('offerSchema') is None
    try:
        checked = instant(state.get('checked'))
        last_success = instant(state.get('lastSuccess') or 'Unknown')
        if not checked or (last_success and last_success > checked):
            return False
        if state.get('startedAt') is not None and instant(state['startedAt']) > checked:
            return False
        if state.get('publishedAt') is not None and instant(state['publishedAt']) < checked:
            return False
        for row in offers:
            offer_date(row['start'])
            offer_date(row['expiry'])
            if 'availability' in row:
                verified_at = instant(row.get('verifiedAt'))
                first_seen = instant(row.get('firstSeen'))
                if not verified_at or not first_seen or not first_seen <= verified_at <= checked:
                    return False
                boundary(row['claimDeadline'])
                boundary(row['benefitExpiry'])
    except (TypeError, ValueError, OverflowError):
        return False
    failed = sum(bool(row.get('error')) for row in state['sources'])
    return state.get('failed') == failed and state.get('successful') == len(state['sources']) - failed


def alertable(record, verified, prior, today):
    if verified['status'] not in (ACTIVE, UPCOMING):
        return False
    if prior:
        return prior.get('version') != verified['version']
    if record.get('imported'):
        return False
    if not record.get('adapter'):
        return True  # A new explicitly reviewed campaign.
    try:
        announced = date.fromisoformat(record.get('announcedAt', ''))
    except ValueError:
        return False
    return 0 <= (today - announced).days <= 7


def run(previous=None):
    old = read(DATA, {}) if previous is None else previous
    if not isinstance(old, dict) or any(
        not isinstance(old.get(key, []), list) for key in ('sources', 'offers', 'notified', 'seenOffers')
    ):
        raise ValueError('Invalid previous offer snapshot. Restore the last valid publication.')
    old_pages = {row['url']: row for row in old.get('sources', [])}
    registry = read(ROOT / 'offers.json', [])
    if not isinstance(registry, list) or any(not offer_terms(offer) for offer in registry):
        raise ValueError('offers.json must contain valid offer objects')
    if len({offer['id'] for offer in registry}) != len(registry):
        raise ValueError('Duplicate reviewed offer id')
    seeds = read(ROOT / 'sources.json', [])
    items = {s[1]: s for s in seeds if len(s) == 3 and valid_url(s[1])}
    for record in registry + old.get('offers', []):
        terms = offer_terms(record)
        if not terms:
            raise ValueError('Invalid offer in previous snapshot')
        url = terms['source']
        items[url] = [record['provider'], url, 'page']
        for url in record.get('supportingEvidence', {}):
            if not valid_url(url):
                raise ValueError('Invalid supporting evidence URL')
            items[url] = [record['provider'], url, 'page']
    scan_time = datetime.now(timezone.utc)

    def check(item):
        provider, url, mode = item
        previous = old_pages.get(url, {})
        if previous.get('error') and retry_deferred(previous.get('retryAfter'), scan_time):
            return {**previous, 'provider': provider, 'mode': mode}, None
        return scan_one(item)

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(check, items.values()))

    discovered_at = stamp()
    previous_queue = read(ROOT / CANDIDATES, {}).get('records', [])
    candidates = {key: {**row, 'url': key} for row in previous_queue if (key := discovery_url(row.get('url')))}
    discovered = {}
    known_pages = {discovery_url(url) for url in items}
    # Rotate the backlog so permanent failures cannot crowd new campaign links out.
    for row, links in results:
        if not isinstance(links, dict):
            continue
        for url, title in links.items():
            key = discovery_url(url)
            if key and key not in known_pages and PROMOTION.search(f"{title} {urlsplit(key).path.replace('-', ' ')}"):
                discovered.setdefault(key, (row['provider'], title))
    for url, (provider, title) in discovered.items():
        prior = candidates.get(url, {})
        candidates[url] = {**prior, 'url': url, 'provider': provider, 'title': title[:200],
                           'firstSeen': prior.get('firstSeen', discovered_at), 'lastSeen': discovered_at,
                           'reason': prior.get('reason', 'Awaiting campaign review')}

    # Previously discovered campaigns may have short-lived index entries.
    backlog = [url for url, row in candidates.items() if url not in known_pages and
               (url in discovered or (date.fromisoformat(discovered_at[:10]) - date.fromisoformat(row['lastSeen'][:10])).days <= 14)]
    to_scan = sorted(backlog, key=lambda url: (candidates[url].get('lastChecked', ''), url))[:MAX_DISCOVERED]
    with ThreadPoolExecutor(max_workers=4) as pool:
        results += list(pool.map(check, ([candidates[url]['provider'], url, 'page'] for url in to_scan)))
    pages = []
    content = {}
    for row, evidence in results:
        url = row['url']
        pages.append(update_page(row, evidence, old_pages.get(url, {})))
        content[url] = evidence
        key = discovery_url(url)
        if key in candidates:
            candidates[key].update(lastChecked=row['checked'], reason=row['error'] or 'Awaiting campaign review')

    checked = stamp()
    entries = []
    for record in registry:
        evidence = content.get(offer_terms(record)['source'])
        adapter = ADAPTERS.get(record.get('adapter'))
        if adapter:
            parsed = adapter(evidence, record) if isinstance(evidence, str) else None
            entries.append(parsed or (record, None))
        else:
            entries.append((record, evidence))
    referral_evidence = content.get(OPENAI_FREE_REFERRAL)
    if isinstance(referral_evidence, str):
        referral = openai_free_referral(referral_evidence)
        if referral and referral[0]['id'] not in {record['id'] for record, _ in entries}:
            entries.append(referral)
    known_sources = {record['source'] for record, _ in entries}
    for row, evidence in results:
        url = row['url']
        key = discovery_url(url)
        if not key or not isinstance(evidence, str) or url in known_sources or key in candidates:
            continue
        title = evidence.splitlines()[0][:200]
        if PROMOTION.search(title):
            candidates[key] = {'url': key, 'provider': row['provider'], 'title': title,
                'firstSeen': checked, 'lastSeen': checked, 'lastChecked': row['checked'], 'reason': 'Awaiting campaign review'}

    now = datetime.now(IST)
    today = now.date()
    reviewed = {}
    old_offers = {offer['id']: offer for offer in old.get('offers', [])}
    notified = set(old.get('notified', []))
    seen = set(old.get('seenOffers', []))
    alerts = []
    hook = os.environ.get('DISCORD_ENABLED') == 'true'
    failed_campaigns = {}
    verified_sources = set()
    for record, evidence in entries:
        offer_id = record['id']
        prior = old_offers.get(offer_id)
        verified = validate_offer(record, evidence, today, now, content)
        if verified is None:
            url = discovery_url(offer_terms(record)['source'])
            row = candidates.get(url, {})
            failed_campaigns[url] = {**row, 'url': url, 'provider': record['provider'], 'title': record['title'],
                                     'firstSeen': row.get('firstSeen', checked), 'lastSeen': checked, 'lastChecked': checked,
                                     'reason': 'Official terms could not be reverified' if prior else 'Evidence gate did not pass'}
            continue

        url = verified['source']
        verified_sources.add(discovery_url(url))
        verified['verification'] = 'verified'
        if 'availability' in verified:
            verified['verifiedAt'] = checked
            verified['firstSeen'] = (prior or {}).get('firstSeen', checked)
            verified['evidenceExcerpt'] = record['evidence']
            if record.get('supportingEvidence'):
                verified['evidenceSources'] = list(record['supportingEvidence'])
        reviewed[offer_id] = verified
        version = verified['version']
        already_claimed = version in notified or legacy_offer_notified(record, notified) or (
            offer_terms(prior) == offer_terms(record) and legacy_offer_notified(prior, notified)
        )
        if already_claimed:
            notified.add(version)
        if version not in seen and not already_claimed and hook and alertable(record, verified, prior, today):
            notified.add(version)
            alerts.append(verified)
        seen.add(version)

    for offer_id, prior in old_offers.items():
        if offer_id not in reviewed:
            if 'availability' in prior:
                closed = boundary(prior['claimDeadline'])
                benefit_end = boundary(prior['benefitExpiry']) if prior['availability'] == 'benefit' else None
                status = ENDED if any(at and now >= at for at in (closed, benefit_end)) else prior.get('lifecycle', prior['status'])
                reviewed[offer_id] = {**prior, 'status': status if status in SAFE_STALE else 'Needs recheck',
                                      'verification': 'needs-recheck', 'stale': True}
            else:
                status = ENDED if prior['status'] == ENDED or ((end := boundary(prior['expiry'])) and now >= end) else 'Needs recheck'
                reviewed[offer_id] = {**prior, 'status': status, 'verification': 'needs-recheck'}

    for url in verified_sources:
        candidates.pop(url, None)
    candidates.update(failed_campaigns)
    queue = sorted(candidates.values(), key=lambda row: (row['lastSeen'], row['url']), reverse=True)[:MAX_CANDIDATES]
    for candidate in queue:
        candidate['verification'] = 'unverified'
    successful = sum(not page['error'] for page in pages)
    last_success = max(
        filter(None, [old.get('lastSuccess'), *(page.get('last_success') for page in (*pages, *old_pages.values())
                                               if page.get('digest') != EMPTY_PAGE_DIGEST)]),
        key=instant, default=None)
    data = {'schema': 1, 'offerSchema': 2, 'startedAt': scan_time.isoformat(timespec='seconds'),
            'checked': checked, 'lastSuccess': last_success,
            'sources': pages, 'offers': list(reviewed.values()),
            'notified': sorted(notified), 'seenOffers': sorted(seen),
            'successful': successful, 'failed': len(pages) - successful}
    if not valid_state(data):
        raise ValueError('Refusing to write an invalid offer snapshot')
    write(DATA, data)
    if queue or (ROOT / CANDIDATES).exists():
        write(ROOT / CANDIDATES, {'schema': 1, 'records': queue})
    write(ROOT / 'pending-alerts.json', alerts)
    print(f"{data['successful']} successful, {data['failed']} failed, {len(reviewed)} verified or retained offers, "
          f"{len(queue)} candidates, {len(alerts)} alert(s) queued")


def notify():
    hook=os.environ.get('DISCORD_WEBHOOK','');p=urlsplit(hook)
    if p.scheme!='https' or p.netloc!='discord.com' or not re.fullmatch(r'/api/webhooks/\d+/[A-Za-z0-9_-]+',p.path) or p.query or p.fragment: raise ValueError('Missing/invalid Discord webhook')
    failures=0
    receipts = []
    for o in read(ROOT/'pending-alerts.json',[]):
        region = o.get('region') or o.get('india', 'Unknown')
        msg=f"{o['provider']} — {o['title']} ({o['status']})\nRegion: {region} | {o['eligibility']}\nPrice: {o['price']} | Payment: {o['payment']}\nClaim deadline: {o.get('claimDeadline', o['expiry'])} | Renewal: {o['renewal']}\nClaim: {o['claim']}\nSource: {o['source']}"
        outcome, code = 'failed', None
        try:
            r=requests.post(hook,json={'content':msg[:1900],'allowed_mentions':{'parse':[]}},timeout=20,allow_redirects=False)
            code = r.status_code
            if 200 <= code < 300:
                outcome = 'accepted'
        except requests.RequestException:
            pass
        if outcome == 'failed':
            failures += 1
        receipts.append({'id': o['version'], 'offer': o['id'], 'checked': stamp(), 'outcome': outcome, 'httpStatus': code})
        write(ROOT/'delivery-receipts.json', receipts)
        time.sleep(1)
    if failures:raise SystemExit(f'{failures} Discord delivery attempt(s) failed; not retried automatically to prevent duplicates.')

if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='notify':notify()
    else:run()
