"""Hourly evidence watch; no AI API. Public output contains metadata only."""
import json, os, sys, time, re
from datetime import datetime, timezone, timedelta, date
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from unicodedata import normalize
from urllib.parse import urlsplit
import requests
from source_reader import SourceReadError, fetch, extract, sha, clean, valid_url
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'public/data.json'
IST=timezone(timedelta(hours=5,minutes=30))
EMPTY_PAGE_DIGEST = sha('')
OFFER_FIELDS = (
    'id', 'provider', 'title', 'kind', 'eligibility', 'price', 'payment',
    'renewal', 'start', 'expiry', 'claim', 'source', 'india',
)
OFFER_KINDS = ('Free premium', 'Trial', 'Credits', 'Student/partner', 'Discount', 'Referral', 'Other')
ACTIVE = 'Active (reviewed terms)'
UPCOMING = 'Upcoming'
ENDED = 'Ended'

def stamp(): return datetime.now(timezone.utc).isoformat(timespec='seconds')
def read(p, default): return json.loads(p.read_text('utf-8')) if p.exists() else default
def write(p,x):
    tmp=p.with_suffix('.tmp'); tmp.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8'); tmp.replace(p)
def scan_one(item):
    provider,url,mode=item
    try:
        html,final,_,_=fetch(url)
        if html is None: raise SourceReadError('No current page content')
        result=extract(html,final,mode)
        return dict(provider=provider,url=url,mode=mode,checked=stamp(),error=None),result
    except SourceReadError as error:
        return dict(provider=provider,url=url,mode=mode,checked=stamp(),error=str(error)),None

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

def offer_url(value):
    if not isinstance(value, str):
        return None
    url = value.strip()
    if not valid_url(url):
        return None
    parts = urlsplit(url)
    return parts._replace(netloc=parts.hostname, path=parts.path or '/').geturl()


def offer_terms(record):
    if not isinstance(record, dict) or not all(isinstance(record.get(key), str) for key in OFFER_FIELDS):
        return None
    if not re.fullmatch(r'[a-z0-9-]{1,80}', record['id']):
        return None
    terms = {key: normalize('NFC', clean(record[key])) for key in OFFER_FIELDS}
    for key in ('claim', 'source'):
        terms[key] = offer_url(record[key])
    if not all(terms.values()) or terms['india'] != 'Confirmed India' or terms['kind'] not in OFFER_KINDS:
        return None
    return terms


def offer_date(value):
    if value == 'Unknown':
        return None
    if not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', value):
        raise ValueError('Expected YYYY-MM-DD or Unknown')
    return date.fromisoformat(value)


def fingerprint(terms):
    return sha(json.dumps(terms, sort_keys=True, ensure_ascii=False))


def legacy_offer_notified(record, notified):
    # The old fingerprint included lifecycle. Check every status for these exact terms.
    raw_terms = {key: record[key] for key in OFFER_FIELDS}
    return any(
        fingerprint({**raw_terms, 'status': status}) in notified
        for status in (ACTIVE, UPCOMING, ENDED)
    )


def validate_offer(record, evidence, today):
    terms = offer_terms(record)
    if terms is None or not isinstance(evidence, str) or not isinstance(record.get('evidence'), str):
        return None
    # A human supplies this excerpt after reviewing the official terms.
    anchor = normalize('NFC', clean(record['evidence']))
    if len(anchor) < 20 or anchor not in normalize('NFC', clean(evidence)):
        return None
    try:
        start = offer_date(terms['start'])
        end = offer_date(terms['expiry'])
    except ValueError:
        return None
    if start and end and start > end:
        return None
    status = ACTIVE
    if end and end < today:
        status = ENDED
    elif start and start > today:
        status = UPCOMING
    return {**terms, 'status': status, 'version': fingerprint(terms)}

def run():
    old=read(DATA,{})
    old_pages={p['url']:p for p in old.get('sources',[])}
    offers = read(ROOT/'offers.json', [])
    if not isinstance(offers, list) or any(not isinstance(offer, dict) for offer in offers):
        raise ValueError('offers.json must contain an array of offer objects')
    ids = [offer['id'] for offer in offers if isinstance(offer.get('id'), str)]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate reviewed offer id')
    seeds=read(ROOT/'sources.json',[])
    items={s[1]:s for s in seeds if len(s)==3 and valid_url(s[1])}
    entries = [(offer, offer_terms(offer)) for offer in offers]
    for _, terms in entries:
        if terms:
            source = terms['source']
            items[source] = [terms['provider'], source, 'page']
    # Keep discovered official pages in a bounded pool. No arbitrary user-submitted URLs.
    for p in sorted(old_pages.values(),key=lambda p:p.get('checked',''),reverse=True):
        if len(items)>=50: break
        if valid_url(p['url']):items.setdefault(p['url'],[p['provider'],p['url'],p['mode']])
    with ThreadPoolExecutor(max_workers=4) as pool: results=list(pool.map(scan_one,items.values()))
    new_items={}
    for r,e in results:
        if isinstance(e,dict):
            for url in list(e)[:4]:
                if url not in items and len(new_items)<min(12,max(0,60-len(items))): new_items[url]=[r['provider'],url,'page']
    with ThreadPoolExecutor(max_workers=4) as pool:results+=list(pool.map(scan_one,new_items.values()))
    pages=[]; content={}
    for row,e in results:
        pages.append(update_page(row,e,old_pages.get(row['url'],{})));content[row['url']]=e
    today = datetime.now(IST).date()
    reviewed = []
    old_offers = {offer['id']: offer for offer in old.get('offers', [])}
    # Persist seen versions across runs. Claim before sending (at-most-once attempts).
    notified = set(old.get('notified', []))
    alerts = []
    hook = os.environ.get('DISCORD_ENABLED') == 'true'
    for record, terms in entries:
        offer_id = record.get('id')
        prior = old_offers.get(offer_id) if isinstance(offer_id, str) else None
        verified = validate_offer(record, content.get(terms['source']), today) if terms else None
        if verified is None:
            if prior is not None:
                reviewed.append({**prior, 'status': 'Needs recheck'})
            continue
        reviewed.append(verified)
        version = verified['version']
        if version in notified:
            continue
        already_claimed = legacy_offer_notified(record, notified) or (
            offer_terms(prior) == terms and legacy_offer_notified(prior, notified)
        )
        if already_claimed or hook:
            notified.add(version)
        if hook and not already_claimed:
            alerts.append(verified)
    data={'schema':1,'checked':stamp(),'sources':pages,'offers':reviewed,'notified':sorted(notified),'successful':sum(not p['error'] for p in pages),'failed':sum(bool(p['error']) for p in pages)}
    write(DATA,data);write(ROOT/'pending-alerts.json',alerts)
    print(f"{data['successful']} successful, {data['failed']} failed, {len(reviewed)} reviewed offers, {len(alerts)} alert(s) queued")

def notify():
    hook=os.environ.get('DISCORD_WEBHOOK','');p=urlsplit(hook)
    if p.scheme!='https' or p.netloc!='discord.com' or not re.fullmatch(r'/api/webhooks/\d+/[A-Za-z0-9_-]+',p.path) or p.query or p.fragment: raise ValueError('Missing/invalid Discord webhook')
    failures=0
    receipts = []
    for o in read(ROOT/'pending-alerts.json',[]):
        msg=f"{o['provider']} — {o['title']} ({o['status']})\nIndia: {o['eligibility']}\nPrice: {o['price']} | Payment: {o['payment']}\nExpiry: {o['expiry']} | Renewal: {o['renewal']}\nClaim: {o['claim']}\nSource: {o['source']}"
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
