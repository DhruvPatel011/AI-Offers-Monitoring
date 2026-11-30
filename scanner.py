"""Hourly evidence watch; no AI API. Public output contains metadata only."""
import json, os, sys, time, re
from datetime import datetime, timezone, timedelta, date
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
import requests
from source_reader import fetch, extract, sha, clean, valid_url
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'public/data.json'
IST=timezone(timedelta(hours=5,minutes=30))

def stamp(): return datetime.now(timezone.utc).isoformat(timespec='seconds')
def read(p, default): return json.loads(p.read_text('utf-8')) if p.exists() else default
def write(p,x):
    tmp=p.with_suffix('.tmp'); tmp.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8'); tmp.replace(p)
def scan_one(item):
    provider,url,mode=item
    try:
        html,final,_,_=fetch(url)
        if html is None: raise ValueError('Unexpected empty response')
        result=extract(html,final,mode)
        return dict(provider=provider,url=url,mode=mode,checked=stamp(),error=None),result
    except Exception as e:
        error=type(e).__name__
        if isinstance(e,requests.HTTPError) and e.response is not None: error+=f' HTTP {e.response.status_code}'
        return dict(provider=provider,url=url,mode=mode,checked=stamp(),error=error),None

def update_page(row,result,previous):
    row=dict(row)
    if result is None:
        row.update(digest=previous.get('digest'),changed=previous.get('changed'),last_success=previous.get('last_success'))
    else:
        digest=sha(json.dumps(result,sort_keys=True) if isinstance(result,dict) else result)
        row.update(digest=digest,last_success=row['checked'],changed=(row['checked'] if previous.get('digest') and previous['digest']!=digest else previous.get('changed')))
    return row

def validate_offer(o,evidence,today):
    fields=['id','provider','title','kind','eligibility','price','payment','renewal','start','expiry','claim','source','evidence','india']
    if not all(isinstance(o.get(k),str) and o[k].strip() for k in fields): return None
    if not re.fullmatch(r'[a-z0-9-]{1,80}',o['id']): return None
    if o['india']!='Confirmed India' or not valid_url(o['source']) or not valid_url(o['claim']): return None
    if o['kind'] not in ('Free premium','Trial','Credits','Student/partner','Discount','Referral','Other'): return None
    # The excerpt is an editor-provided verification anchor, not automatically inferred terms.
    if not isinstance(evidence,str) or len(clean(o['evidence']))<20 or clean(o['evidence']) not in clean(evidence): return None
    try:
        start=date.fromisoformat(o['start']) if o['start']!='Unknown' else None
        end=date.fromisoformat(o['expiry']) if o['expiry']!='Unknown' else None
        if start and end and start>end: return None
    except ValueError:return None
    status='Ended' if end and end<today else 'Upcoming' if start and start>today else 'Active (reviewed terms)'
    result={k:o[k] for k in fields if k!='evidence'}; result['status']=status
    result['version']=sha(json.dumps(result,sort_keys=True,ensure_ascii=False));return result

def run():
    old=read(DATA,{})
    old_pages={p['url']:p for p in old.get('sources',[])}
    seeds=read(ROOT/'sources.json',[]); offers=read(ROOT/'offers.json',[])
    items={s[1]:s for s in seeds if len(s)==3 and valid_url(s[1])}
    for o in offers:
        if valid_url(o.get('source','')): items[o['source']]=[o.get('provider','Unknown'),o['source'],'page']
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
    today=datetime.now(IST).date(); reviewed=[]; seen=set(); old_offers={o['id']:o for o in old.get('offers',[])}
    for o in offers:
        if o.get('id') in seen: raise ValueError('Duplicate reviewed offer id')
        seen.add(o.get('id'))
        r=validate_offer(o,content.get(o.get('source')),today)
        if r: reviewed.append(r)
        elif o.get('id') in old_offers:
            prior=dict(old_offers[o['id']]);prior['status']='Needs recheck';reviewed.append(prior)
    # Persist seen versions across runs. Claim before sending (at-most-once attempts).
    notified=set(old.get('notified',[])); alerts=[]
    hook=os.environ.get('DISCORD_ENABLED')=='true'
    for o in reviewed:
        if o['status']=='Needs recheck':continue
        version=o['version']
        if version not in notified and hook:
            notified.add(version);alerts.append(o)
    data={'schema':1,'checked':stamp(),'sources':pages,'offers':reviewed,'notified':sorted(notified),'successful':sum(not p['error'] for p in pages),'failed':sum(bool(p['error']) for p in pages)}
    write(DATA,data);write(ROOT/'pending-alerts.json',alerts)
    print(f"{data['successful']} successful, {data['failed']} failed, {len(reviewed)} reviewed offers, {len(alerts)} alert(s) queued")

def notify():
    hook=os.environ.get('DISCORD_WEBHOOK','');p=urlsplit(hook)
    if p.scheme!='https' or p.netloc!='discord.com' or not re.fullmatch(r'/api/webhooks/\d+/[A-Za-z0-9_-]+',p.path) or p.query or p.fragment: raise ValueError('Missing/invalid Discord webhook')
    failures=0
    for o in read(ROOT/'pending-alerts.json',[]):
        msg=f"{o['provider']} — {o['title']} ({o['status']})\nIndia: {o['eligibility']}\nPrice: {o['price']} | Payment: {o['payment']}\nExpiry: {o['expiry']} | Renewal: {o['renewal']}\nClaim: {o['claim']}\nSource: {o['source']}"
        try:
            r=requests.post(hook,json={'content':msg[:1900],'allowed_mentions':{'parse':[]}},timeout=20,allow_redirects=False)
            if not 200<=r.status_code<300: raise ValueError('Webhook HTTP failure')
        except Exception: failures+=1
        time.sleep(1)
    if failures:raise SystemExit(f'{failures} Discord delivery attempt(s) failed; not retried automatically to prevent duplicates.')

if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='notify':notify()
    else:run()
