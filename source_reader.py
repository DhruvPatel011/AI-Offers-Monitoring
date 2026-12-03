import hashlib
import re
from time import sleep
from urllib.parse import urlsplit, urljoin
import requests
from bs4 import BeautifulSoup

MAX_BYTES = 3_000_000
# Exact hosts only; configuration cannot silently trust an arbitrary new domain.
HOSTS = set('''
    help.openai.com openai.com www.openai.com chatgpt.com www.chatgpt.com
    claude.com www.claude.com support.claude.com anthropic.com www.anthropic.com claude.ai
    one.google.com gemini.google.com accounts.google.com www.jio.com jio.com
    www.perplexity.ai perplexity.ai www.airtel.in
    docs.github.com education.github.com github.com www.microsoft.com support.microsoft.com
    x.ai www.x.ai grok.com api-docs.deepseek.com cursor.com www.cursor.com windsurf.com www.windsurf.com
    lovable.dev replit.com www.replit.com docs.replit.com elevenlabs.io www.elevenlabs.io
    docs.midjourney.com www.adobe.com
'''.split())
RETRYABLE_HTTP = {408, 500, 502, 503, 504}
BLOCKED_HEADING = re.compile(
    r'^(?:just a moment\b|access denied\b|attention required[!\s]+.*cloudflare|'
    r'verify (?:that )?you are (?:a )?human\b|captcha\b|request blocked\b|'
    r'(?:sign in|log in|login|please sign in|please log in)(?:\s*[|—-].*)?[.!]?$)',
    re.I,
)
OFFER = re.compile(r'\b(?:free|trial|offer|promotion|promo|discount|coupon|referral|student|credits?|complimentary|no charge|no cost|redeem|cashback|eligib\w*|expir\w*|renew\w*|payment|billing|subscription|pricing)\b|₹|\$\s*\d',re.I)
DISCOVERY = re.compile(r'\b(?:free|trial|offer|promotion|promo|discount|coupon|referral|student|credits?|complimentary|pricing|india|partner)\b',re.I)
def sha(s): return hashlib.sha256(s.encode()).hexdigest()
def clean(s): return ' '.join(s.split())


class SourceReadError(ValueError):
    """A safe, actionable diagnosis for the public source snapshot."""


def valid_url(url, hosts=HOSTS):
    if not isinstance(url, str) or re.search(r'[\x00-\x20\x7f\\]', url):
        return False
    try:
        p=urlsplit(url)
        return p.scheme=='https' and p.hostname in hosts and not p.username and not p.password and p.port in (None,443)
    except ValueError: return False

HTML_TYPES = ('text/html', 'application/xhtml+xml')


def fetch(url, etag='', modified='', *, hosts=HOSTS, content_types=HTML_TYPES):
    headers={'User-Agent':'AI-Offers-Watch-India/1.0 (personal offer monitoring; public pages only)','Accept':','.join(content_types)}
    if etag: headers['If-None-Match']=etag
    if modified: headers['If-Modified-Since']=modified
    with requests.Session() as session:
        for attempt in range(2):
            try:
                return _fetch_content(session, url, headers.copy(), hosts, content_types)
            except requests.HTTPError as error:
                response = error.response
                if response is None:
                    raise SourceReadError('HTTP request failed') from error
                status = response.status_code
                if status in (401, 403):
                    raise SourceReadError(f'HTTP {status} (access blocked)') from error
                if status == 429:
                    raise SourceReadError('HTTP 429 (rate limited)') from error
                if attempt or status not in RETRYABLE_HTTP or 'Retry-After' in response.headers:
                    raise SourceReadError(f'HTTP {status}') from error
            except requests.exceptions.SSLError as error:
                raise SourceReadError('TLS verification failed') from error
            except (requests.Timeout, requests.ConnectionError, requests.exceptions.ChunkedEncodingError) as error:
                if attempt:
                    message = 'Network timeout' if isinstance(error, requests.Timeout) else 'Network connection failed'
                    raise SourceReadError(message) from error
            except requests.RequestException as error:
                raise SourceReadError('HTTP request failed') from error
            sleep(1)


def _fetch_content(session, url, headers, hosts, content_types):
    if not valid_url(url, hosts):
        raise SourceReadError('Unapproved source URL')
    for _ in range(5):
        with session.get(url, headers=headers, timeout=(8, 20), stream=True, allow_redirects=False) as response:
            if response.status_code in (301, 302, 303, 307, 308):
                location = response.headers.get('Location')
                try:
                    target = urljoin(url, location) if location else ''
                except ValueError as error:
                    raise SourceReadError('Invalid redirect') from error
                if not target:
                    raise SourceReadError('Invalid redirect')
                if not valid_url(target, hosts):
                    raise SourceReadError('Unapproved redirect destination')
                url = target
                headers.pop('If-None-Match', None)
                headers.pop('If-Modified-Since', None)
                continue
            if response.status_code == 304 and (headers.get('If-None-Match') or headers.get('If-Modified-Since')):
                return None, url, headers.get('If-None-Match', ''), headers.get('If-Modified-Since', '')
            if response.headers.get('CF-Mitigated', '').lower() == 'challenge':
                message = 'Access blocked (challenge page)'
                if response.status_code != 200:
                    message = f'HTTP {response.status_code} — {message}'
                raise SourceReadError(message)
            response.raise_for_status()
            if response.status_code != 200:
                raise SourceReadError(f'HTTP {response.status_code} (expected a full page)')
            content_type = response.headers.get('Content-Type', '').split(';', 1)[0].strip().lower()
            if content_type not in content_types:
                expected = 'HTML' if content_types == HTML_TYPES else ', '.join(content_types)
                raise SourceReadError(f'Unsupported response type (expected {expected})')
            body = bytearray()
            for chunk in response.iter_content(16384):
                body.extend(chunk)
                if len(body) > MAX_BYTES:
                    raise SourceReadError('Response exceeds size limit')
            if not body.strip():
                raise SourceReadError('Empty response body')
            return bytes(body), url, response.headers.get('ETag', ''), response.headers.get('Last-Modified', '')
    raise SourceReadError('Redirect limit exceeded')

def extract(html, url, mode):
    if mode not in ('page', 'index'):
        raise SourceReadError('Unsupported source mode')
    soup=BeautifulSoup(html,'html.parser')
    title = clean(soup.title.get_text(' ', strip=True)) if soup.title else ''
    if soup.head:
        soup.head.decompose()
    for tag in soup.select('script,style,noscript,nav,footer,header,aside,svg,[role="navigation"],[aria-hidden="true"]'): tag.decompose()
    main=soup.select_one('main, article, [role="main"]') or soup.body or soup
    headings = [clean(tag.get_text(' ', strip=True)) for tag in main.select('h1')]
    if any(BLOCKED_HEADING.match(label) for label in [title, *headings]):
        raise SourceReadError('Access blocked (sign-in or challenge page)')
    lines=[]
    for tag in main.find_all(['h1','h2','h3','h4','p','li','tr','dt','dd']):
        if tag.find_parent(['li','tr']): continue
        t=clean(tag.get_text(' ',strip=True))
        if 5<=len(t)<=5000 and t not in lines: lines.append(t)
    if not lines:
        for token in main.stripped_strings:
            line = clean(token)
            if 5 <= len(line) <= 5000:
                lines.append(line)
    if lines and BLOCKED_HEADING.match(lines[0]):
        raise SourceReadError('Access blocked (sign-in or challenge page)')
    if len('\n'.join(lines)) < 100 and len(clean(main.get_text(' ', strip=True))) < 100:
        raise SourceReadError('Insufficient readable page content')
    if mode=='index':
        links={}
        for a in main.select('a[href]'):
            label=clean(a.get_text(' ',strip=True))
            try:
                target=urljoin(url,a['href']).split('#')[0]
            except ValueError:
                continue
            if valid_url(target) and target!=url and len(label)>12 and DISCOVERY.search(label+' '+urlsplit(target).path.replace('-',' ')):
                links[target]=label[:500]
        return links
    # Neighboring text keeps context such as exclusions and expiry clauses.
    keep=set()
    for i,t in enumerate(lines):
        if OFFER.search(t): keep.update(range(max(0,i-1),min(len(lines),i+2)))
    evidence='\n'.join(lines[i] for i in sorted(keep))[:30000]
    if not evidence:
        raise SourceReadError('No relevant offer or pricing content')
    return evidence

