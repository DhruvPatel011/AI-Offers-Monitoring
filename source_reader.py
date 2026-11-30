import hashlib, re
from urllib.parse import urlsplit, urljoin
import requests
from bs4 import BeautifulSoup

MAX_BYTES = 3_000_000
# Exact hosts only; configuration cannot silently trust an arbitrary new domain.
HOSTS = set('help.openai.com openai.com www.openai.com claude.com www.claude.com support.claude.com anthropic.com www.anthropic.com one.google.com www.jio.com jio.com www.perplexity.ai perplexity.ai docs.github.com education.github.com github.com www.microsoft.com support.microsoft.com x.ai www.x.ai api-docs.deepseek.com cursor.com www.cursor.com windsurf.com www.windsurf.com lovable.dev replit.com www.replit.com elevenlabs.io www.elevenlabs.io docs.midjourney.com www.adobe.com chatgpt.com www.chatgpt.com claude.ai gemini.google.com accounts.google.com'.split())
OFFER = re.compile(r'\b(?:free|trial|offer|promotion|promo|discount|coupon|referral|student|credits?|complimentary|no charge|no cost|redeem|cashback|eligib\w*|expir\w*|renew\w*|payment|billing|subscription|pricing)\b|₹|\$\s*\d',re.I)
DISCOVERY = re.compile(r'\b(?:free|trial|offer|promotion|promo|discount|coupon|referral|student|credits?|complimentary|pricing|india|partner)\b',re.I)
def sha(s): return hashlib.sha256(s.encode()).hexdigest()
def clean(s): return ' '.join(s.split())
def valid_url(url):
    try:
        p=urlsplit(url)
        return p.scheme=='https' and p.hostname in HOSTS and not p.username and not p.password and p.port in (None,443)
    except ValueError: return False

def fetch(url, etag='', modified=''):
    headers={'User-Agent':'AI-Offers-Watch-India/1.0 (personal offer monitoring; public pages only)','Accept':'text/html,application/xhtml+xml'}
    if etag: headers['If-None-Match']=etag
    if modified: headers['If-Modified-Since']=modified
    with requests.Session() as session:
        for _ in range(5):
            if not valid_url(url): raise ValueError('Unapproved host or URL')
            with session.get(url,headers=headers,timeout=(8,20),stream=True,allow_redirects=False) as r:
                if r.is_redirect:
                    url=urljoin(url,r.headers['Location']); headers.pop('If-None-Match',None);headers.pop('If-Modified-Since',None); continue
                if r.status_code==304: return None,url,etag,modified
                r.raise_for_status()
                if 'html' not in r.headers.get('Content-Type','').lower(): raise ValueError('Non-HTML response')
                buf=bytearray()
                for chunk in r.iter_content(16384):
                    buf.extend(chunk)
                    if len(buf)>MAX_BYTES: raise ValueError('Page exceeds size limit')
                return bytes(buf),url,r.headers.get('ETag',''),r.headers.get('Last-Modified','')
    raise ValueError('Too many redirects')

def extract(html, url, mode):
    soup=BeautifulSoup(html,'html.parser')
    for tag in soup.select('script,style,noscript,nav,footer,header,aside,svg,[role="navigation"],[aria-hidden="true"]'): tag.decompose()
    main=soup.select_one('main, article, [role="main"]') or soup.body or soup
    if mode=='index':
        links={}
        for a in main.select('a[href]'):
            label=clean(a.get_text(' ',strip=True)); target=urljoin(url,a['href']).split('#')[0]
            if valid_url(target) and target!=url and len(label)>12 and DISCOVERY.search(label+' '+urlsplit(target).path.replace('-',' ')):
                links[target]=label[:500]
        return links
    lines=[]
    for tag in main.find_all(['h1','h2','h3','h4','p','li','tr','dt','dd']):
        if tag.find_parent(['li','tr']): continue
        t=clean(tag.get_text(' ',strip=True))
        if 5<=len(t)<=5000 and t not in lines: lines.append(t)
    if not lines: lines=[clean(x) for x in main.stripped_strings if 5<=len(clean(x))<=5000]
    joined='\n'.join(lines)
    if len(joined)<100 or re.search(r'^(just a moment|access denied|verify you are human)',joined,re.I): raise ValueError('Empty or blocked page')
    # Neighboring text keeps context such as exclusions and expiry clauses.
    keep=set()
    for i,t in enumerate(lines):
        if OFFER.search(t): keep.update(range(max(0,i-1),min(len(lines),i+2)))
    evidence='\n'.join(lines[i] for i in sorted(keep))[:30000]
    return evidence

