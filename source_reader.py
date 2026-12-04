import hashlib
import json
import re
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from time import monotonic, sleep
from urllib.parse import urlsplit, urljoin
import requests
from bs4 import BeautifulSoup
from bs4.element import Comment, NavigableString

MAX_BYTES = 3_000_000
# Exact hosts only; configuration cannot silently trust an arbitrary new domain.
HOSTS = set('''
    help.openai.com openai.com www.openai.com chatgpt.com www.chatgpt.com
    claude.com www.claude.com support.claude.com anthropic.com www.anthropic.com claude.ai
    one.google.com gemini.google.com accounts.google.com blog.google support.google.com www.jio.com jio.com
    www.perplexity.ai perplexity.ai www.airtel.in
    docs.github.com education.github.com github.com www.microsoft.com support.microsoft.com
    x.ai www.x.ai grok.com spacexsi.com api-docs.deepseek.com cursor.com www.cursor.com
    windsurf.com www.windsurf.com devin.ai docs.devin.ai
    lovable.dev replit.com www.replit.com docs.replit.com elevenlabs.io www.elevenlabs.io
    docs.midjourney.com updates.midjourney.com www.adobe.com helpx.adobe.com
    www.aboutamazon.in www.amazon.in www.mi.com www.canva.com
'''.split())
RELATED_HOSTS = tuple(frozenset(group.split()) for group in (
    'openai.com www.openai.com help.openai.com',
    'claude.com www.claude.com anthropic.com www.anthropic.com support.claude.com',
    'one.google.com gemini.google.com blog.google support.google.com',
    'jio.com www.jio.com',
    'perplexity.ai www.perplexity.ai',
    'x.ai www.x.ai grok.com spacexsi.com',
    'windsurf.com www.windsurf.com devin.ai docs.devin.ai',
    'cursor.com www.cursor.com',
    'replit.com www.replit.com docs.replit.com',
    'elevenlabs.io www.elevenlabs.io',
    'www.adobe.com helpx.adobe.com',
))
RETRYABLE_HTTP = {408, 500, 502, 503, 504}
ACCESS_RECHECK_SECONDS = 6 * 3600
BLOCKED_HEADING = re.compile(
    r'^(?:just a moment\b|access denied\b|attention required[!\s]+.*cloudflare|'
    r'verify (?:that )?you are (?:a )?human\b|captcha\b|request blocked\b|'
    r'(?:sign in|log in|login|please sign in|please log in)(?:\s*[|—-].*)?[.!]?$)',
    re.I,
)
OFFER = re.compile(r'\b(?:free|trial|offer|promotion|promo|discount|coupon|referral|student|credits?|complimentary|no charge|no cost|early access|redeem|cashback|eligib\w*|expir\w*|renew\w*|payment|billing|subscription|pricing)\b|₹|\$\s*\d',re.I)
DISCOVERY = re.compile(r'\b(?:free|trial|offer|promotion|promo|discount|coupon|referral|student|credits?|complimentary|pricing|india|partner)\b',re.I)
def sha(s): return hashlib.sha256(s.encode()).hexdigest()
def clean(s): return ' '.join(s.split())


class SourceReadError(ValueError):
    """A safe, actionable diagnosis for the public source snapshot."""

    def __init__(self, message, retry_at=None):
        super().__init__(message)
        self.retry_at = retry_at


def retry_time(value, default_seconds=None):
    now = datetime.now(timezone.utc)
    try:
        if value is None:
            if default_seconds is None:
                return None
            when = now + timedelta(seconds=default_seconds)
        elif value.strip().isascii() and value.strip().isdecimal():
            when = now + timedelta(seconds=int(value))
        else:
            when = parsedate_to_datetime(value)
        if when.tzinfo is None or when <= now:
            return None
        return when.astimezone(timezone.utc).isoformat(timespec='seconds')
    except (TypeError, ValueError, OverflowError):
        return None


def retry_deferred(value, now):
    try:
        return bool(value and datetime.fromisoformat(value) > now)
    except (TypeError, ValueError, OverflowError):
        return False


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
    deadline = monotonic() + 35
    with requests.Session() as session:
        for attempt in range(3):
            try:
                return _fetch_content(session, url, headers.copy(), hosts, content_types, deadline)
            except requests.HTTPError as error:
                response = error.response
                if response is None:
                    raise SourceReadError('HTTP request failed') from error
                status = response.status_code
                if status in (401, 403):
                    raise SourceReadError(f'HTTP {status} (access blocked)',
                                          retry_time(response.headers.get('Retry-After'), ACCESS_RECHECK_SECONDS)) from error
                if status == 429:
                    raise SourceReadError('HTTP 429 (rate limited)',
                                          retry_time(response.headers.get('Retry-After'), 3600)) from error
                if attempt == 2 or status not in RETRYABLE_HTTP or 'Retry-After' in response.headers:
                    raise SourceReadError(f'HTTP {status}', retry_time(response.headers.get('Retry-After'))) from error
            except requests.exceptions.SSLError as error:
                raise SourceReadError('TLS verification failed') from error
            except (requests.Timeout, requests.ConnectionError, requests.exceptions.ChunkedEncodingError) as error:
                if attempt == 2:
                    message = 'Network timeout' if isinstance(error, requests.Timeout) else 'Network connection failed'
                    raise SourceReadError(message) from error
            except requests.RequestException as error:
                raise SourceReadError('HTTP request failed') from error
            delay = 2 ** attempt
            if deadline - monotonic() <= delay:
                raise SourceReadError('Source request time budget exhausted')
            sleep(delay)


def _fetch_content(session, url, headers, hosts, content_types, deadline):
    if not valid_url(url, hosts):
        raise SourceReadError('Unapproved source URL')
    initial_host = urlsplit(url).hostname
    redirect_hosts = hosts
    if hosts is HOSTS:
        redirect_hosts = next((group for group in RELATED_HOSTS if initial_host in group), {initial_host})
    for _ in range(5):
        remaining = deadline - monotonic()
        if remaining <= 0:
            raise requests.Timeout()
        with session.get(url, headers=headers, timeout=(min(5, remaining), min(8, remaining)),
                         stream=True, allow_redirects=False) as response:
            if response.status_code in (301, 302, 303, 307, 308):
                location = response.headers.get('Location')
                try:
                    target = urljoin(url, location) if location else ''
                except ValueError as error:
                    raise SourceReadError('Invalid redirect') from error
                if not target:
                    raise SourceReadError('Invalid redirect')
                if not valid_url(target, redirect_hosts):
                    raise SourceReadError('Unapproved redirect destination')
                if re.search(r'/(?:page-not-found(?:\.html)?|404|sign-?in|login)/?$', urlsplit(target).path, re.I):
                    raise SourceReadError('Redirect to missing page or sign-in')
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
                raise SourceReadError(message, retry_time(response.headers.get('Retry-After'), ACCESS_RECHECK_SECONDS))
            response.raise_for_status()
            if response.status_code != 200:
                raise SourceReadError(f'HTTP {response.status_code} (expected a full page)')
            content_type = response.headers.get('Content-Type', '').split(';', 1)[0].strip().lower()
            if content_type not in content_types:
                expected = 'HTML' if content_types == HTML_TYPES else ', '.join(content_types)
                raise SourceReadError(f'Unsupported response type (expected {expected})')
            body = bytearray()
            for chunk in response.iter_content(16384):
                if monotonic() >= deadline:
                    raise requests.Timeout()
                body.extend(chunk)
                if len(body) > MAX_BYTES:
                    raise SourceReadError('Response exceeds size limit')
            if not body.strip():
                raise SourceReadError('Empty response body')
            return bytes(body), url, response.headers.get('ETag', ''), response.headers.get('Last-Modified', '')
    raise SourceReadError('Redirect limit exceeded')

def extract(html, url, mode, *, full=False):
    if mode not in ('page', 'index'):
        raise SourceReadError('Unsupported source mode')
    soup=BeautifulSoup(html,'html.parser')
    title = clean(soup.title.get_text(' ', strip=True)) if soup.title else ''
    metadata = structured_offer_links(soup, url) if mode == 'index' else {}
    if soup.head:
        soup.head.decompose()
    parts = urlsplit(url)
    public_accordions = {
        'www.airtel.in': 'accordion-content',
        'www.jio.com': 'j-accordion-panel__inner',
    }
    for tag in soup.select('script,style,noscript,nav,footer,body > header,aside,svg,[role="navigation"],[aria-hidden="true"]'):
        if tag.attrs is None:
            continue  # A selected ancestor was already removed.
        # Published terms may be inside initially collapsed public accordion panels.
        if public_accordions.get(parts.hostname) in tag.get('class', []):
            continue
        tag.decompose()
    # A terms page can contain many sibling articles, including accordion panels.
    main = soup.select_one('main, [role="main"]') or soup.body or soup
    headings = [clean(tag.get_text(' ', strip=True)) for tag in main.select('h1')]
    if any(BLOCKED_HEADING.match(label) for label in [title, *headings]):
        raise SourceReadError('Access blocked (sign-in or challenge page)')
    blocks = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'tr', 'div', 'section',
              'dt', 'dd', 'figcaption', 'button', 'article', 'pre']
    lines = {}
    pending = []
    container = None

    def flush():
        line = clean(' '.join(pending))
        if 5 <= len(line) <= 10000:
            lines.setdefault(line, None)
        pending.clear()

    for part in main.descendants:
        if isinstance(part, NavigableString) and not isinstance(part, Comment) and part.strip():
            parent = part.find_parent(['li', 'tr']) or part.find_parent(blocks) or main
            if parent is not container:
                flush()
                container = parent
            pending.append(part.strip())
        elif part.name == 'br':
            flush()
    flush()
    lines = list(lines)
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
        return {**metadata, **links}
    # Neighboring text keeps context such as exclusions and expiry clauses.
    keep=set()
    for i,t in enumerate(lines):
        if OFFER.search(t): keep.update(range(max(0,i-1),min(len(lines),i+2)))
    evidence='\n'.join(lines[i] for i in sorted(keep))[:30000]
    if not evidence:
        raise SourceReadError('No relevant offer or pricing content')
    return '\n'.join(lines) if full else evidence


def structured_offer_links(soup, url):
    """Structured metadata is a discovery signal. It never verifies terms."""
    links = {}
    for script in soup.find_all('script', type='application/ld+json', limit=12):
        try:
            data = json.loads(script.string or '')
        except (ValueError, RecursionError):
            continue
        pending = [data]
        for _ in range(100):
            if not pending:
                break
            item = pending.pop()
            if isinstance(item, list):
                pending.extend(item[:40])
            if not isinstance(item, dict):
                continue
            pending.extend(item[key] for key in ('@graph', 'offers', 'itemListElement', 'item') if key in item)
            item_type = item.get('@type')
            if item_type != 'Offer' and not (isinstance(item_type, list) and 'Offer' in item_type):
                continue
            name, target = item.get('name'), item.get('url')
            if not isinstance(name, str) or not isinstance(target, str):
                continue
            try:
                target = urljoin(url, target)
            except ValueError:
                continue
            if valid_url(target) and urlsplit(target).hostname == urlsplit(url).hostname:
                links[target] = 'Offer: ' + clean(name)[:180]
    return links

