"""Collect official AI feeds and public release metadata into the News snapshot."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from html import unescape
import json
from pathlib import Path
import re
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit
from xml.etree import ElementTree

from bs4 import BeautifulSoup

from scanner import read, write
from source_reader import SourceReadError, clean, fetch, retry_deferred, sha, valid_url


ROOT = Path(__file__).resolve().parent
DESTINATION = ROOT / 'public/data/news.json'
REVIEWED = ROOT / 'news_reviewed.json'
GITHUB = 'https://api.github.com/repos/'
RELEASES = (
    ('openai-python', 'OpenAI', 'openai/openai-python', 'OpenAI Python SDK'),
    ('claude-python', 'Anthropic', 'anthropics/anthropic-sdk-python', 'Claude Python SDK'),
    ('gemini-python', 'Google', 'googleapis/python-genai', 'Google Gen AI Python SDK'),
    ('transformers', 'Hugging Face', 'huggingface/transformers', 'Transformers'),
    ('diffusers', 'Hugging Face', 'huggingface/diffusers', 'Diffusers'),
    ('ollama', 'Ollama', 'ollama/ollama', 'Ollama'),
    ('pytorch', 'PyTorch', 'pytorch/pytorch', 'PyTorch'),
    ('vllm', 'vLLM', 'vllm-project/vllm', 'vLLM'),
    ('langchain', 'LangChain', 'langchain-ai/langchain', 'LangChain'),
    ('mcp-python', 'Model Context Protocol', 'modelcontextprotocol/python-sdk', 'MCP Python SDK'),
    ('mistral-python', 'Mistral AI', 'mistralai/client-python', 'Mistral Python SDK'),
    ('open-webui', 'Open WebUI', 'open-webui/open-webui', 'Open WebUI'),
)
FEEDS = (
    ('openai', 'OpenAI', 'https://openai.com/news/rss.xml', None),
    ('google', 'Google', 'https://blog.google/innovation-and-ai/technology/ai/rss/', None),
    ('github-copilot', 'GitHub', 'https://blog.github.com/changelog/feed/', 'Copilot'),
    ('aws-ml', 'AWS', 'https://aws.amazon.com/blogs/machine-learning/feed/', None),
    ('deepmind', 'Google', 'https://deepmind.google/blog/rss.xml', None),
    ('cloudflare-ai', 'Cloudflare', 'https://blog.cloudflare.com/tag/ai/rss/', None),
    ('huggingface', 'Hugging Face', 'https://huggingface.co/blog/feed.xml', None),
    ('mistral', 'Mistral AI', 'https://mistral.ai/news/rss', None),
    ('elevenlabs', 'ElevenLabs', 'https://elevenlabs.io/blog/rss.xml', None),
    ('meta-ml', 'Meta', 'https://engineering.fb.com/category/ml-applications/feed/', None),
    ('nvidia-dev', 'NVIDIA', 'https://developer.nvidia.com/blog/feed/', None),
    *((key, provider, GITHUB + repo + '/releases?per_page=12', None) for key, provider, repo, _ in RELEASES),
)
RELEASE_PROJECTS = {key: (repo, product) for key, _, repo, product in RELEASES}
XML_TYPES = ('application/rss+xml', 'application/atom+xml', 'application/xml', 'text/xml')
ATOM = '{http://www.w3.org/2005/Atom}'
LEGACY_FEED_COUNT = 3
RECORDS_PER_FEED = 8
RULES = (
    ('Deprecations', r'\b(?:deprecat\w*|retir(?:e|es|ed|ement|ing)|sunset(?:ting)?|end.of.life)\b'),
    ('Pricing', r'\b(?:pricing|price changes?|price cuts?|billing (?:changes?|will)|subscription prices?)\b'),
    ('Model releases', r'^(?:introduc\w*|launch\w*|releas\w*)\s+(?:gpt[\s‑-]?\d|gemini \d|claude (?:haiku|sonnet|opus)|llama \d|qwen\d|deepseek[\s-]?[vr]\d|grok \d|gpt.oss|mistral (?:small|medium|large))\b|\bmodel releases?\b'),
    ('Developer updates', r'\b(?:apis?|sdk|changelog|breaking changes?)\b'),
    ('Product updates', r'\b(?:introduc\w*|launch\w*|releas\w*|update\w*|now available|new feature)\b'),
)


def limit(feed):
    return 18 if feed[0] in {entry[0] for entry in FEEDS[:LEGACY_FEED_COUNT]} else RECORDS_PER_FEED


def canonical_url(url, host):
    if not valid_url(url, {host}):
        return None
    parts = urlsplit(url)
    query = sorted((key, value) for key, value in parse_qsl(parts.query, keep_blank_values=True)
                   if not key.lower().startswith('utm_'))
    return urlunsplit(('https', host, parts.path.rstrip('/') or '/', urlencode(query), ''))


def timestamp(value):
    try:
        try:
            date = datetime.fromisoformat(value)
        except ValueError:
            date = parsedate_to_datetime(value)
        if date.tzinfo is not None:
            return date.astimezone(timezone.utc).isoformat(timespec='seconds')
    except (TypeError, ValueError, OverflowError):
        pass
    return None


def visible_text(value):
    if not value:
        return ''
    return clean(BeautifulSoup(value, 'html.parser').get_text(' ', strip=True) if '<' in value else unescape(value))


def excerpt(value, title):
    value = visible_text(value)
    if len(value.split()) < 4 or value.casefold() == title.casefold():
        return None
    words = value.split()
    words_text = ' '.join(words[:23])
    return words_text[:230].rstrip() + '…' if len(words) > 23 or len(words_text) > 230 else words_text


def topic(title, tags, project=False):
    if project:
        return 'Developer updates'
    value = f'{title} {" ".join(tags)}'
    return next((name for name, pattern in RULES if re.search(pattern, value, re.I)), 'Announcements')


def record(feed, title, article, published, tags, summary=None, project=None):
    key, provider, _, _ = feed
    row = {'id': 'news-' + sha(article)[:20], 'provider': provider, 'feed': key, 'title': title[:200],
           'category': tags[0] if tags else 'Announcement', 'tags': tags[:10], 'source': article,
           'published': published}
    row['topic'] = topic(title, tags, project)
    if re.search(r'\b(?:India|Indian)\b', title, re.I):
        row['india'] = True
    if summary:
        row['excerpt'] = summary
    if project:
        row['products'] = [project]
    return row


def parse_feed(body, feed):
    key, _, url, required_tag = feed
    if key in RELEASE_PROJECTS:
        return parse_releases(body, feed)
    host = urlsplit(url).hostname
    try:
        text = body.decode('utf-8-sig')
        if re.search(r'<!\s*(DOCTYPE|ENTITY)\b', text, re.I):
            raise SourceReadError('Unsupported XML declarations in feed')
        root = ElementTree.fromstring(text)
    except (UnicodeError, ElementTree.ParseError) as error:
        raise SourceReadError('Unreadable news feed') from error
    atom = root.tag == ATOM + 'feed'
    ns = ATOM if atom else ''
    items = root.findall(ATOM + 'entry' if atom else './channel/item')
    if not items:
        raise SourceReadError('News feed contains no items')
    records = {}
    dated = False
    for item in items:
        title = visible_text(item.findtext(ns + 'title', ''))
        if atom:
            href = next((link.get('href', '') for link in item.findall(ns + 'link')
                         if link.get('rel', 'alternate') == 'alternate'), '')
            tags = [tag.get('term', '') for tag in item.findall(ns + 'category')]
        else:
            href = clean(item.findtext('link', ''))
            tags = [tag.text or '' for tag in item.findall('category')]
        tags = list(dict.fromkeys(clean(tag)[:60] for tag in tags if tag.strip()))
        try:
            article = canonical_url(urljoin(url, href), host) if href else None
        except ValueError:
            continue
        published = timestamp(item.findtext(ns + ('published' if atom else 'pubDate'), ''))
        if not title or not article or not published:
            continue
        dated = True
        if article in records or (required_tag and required_tag not in tags):
            continue
        description = item.findtext(ns + ('summary' if atom else 'description'), '')
        records[article] = record(feed, title, article, published, tags, excerpt(description, title))
    if not dated:
        raise SourceReadError('Feed contains no dated official articles')
    return sorted(records.values(), key=lambda row: row['published'], reverse=True)[:limit(feed)]


def parse_releases(body, feed):
    repo, product = RELEASE_PROJECTS[feed[0]]
    try:
        releases = json.loads(body)
    except (UnicodeError, TypeError, ValueError) as error:
        raise SourceReadError('Unreadable release list') from error
    if not isinstance(releases, list) or len(releases) > 12:
        raise SourceReadError('Invalid release list')
    records = {}
    for release in releases:
        if not isinstance(release, dict) or type(release.get('draft')) is not bool or type(release.get('prerelease')) is not bool:
            raise SourceReadError('Invalid release metadata')
        if release['draft'] or release['prerelease']:
            continue
        href = release.get('html_url')
        article = canonical_url(href, 'github.com')
        published = timestamp(release.get('published_at'))
        title = release.get('name') or release.get('tag_name')
        if not (published and article and urlsplit(article).path.lower().startswith(f'/{repo.lower()}/releases/tag/')
                and isinstance(title, str) and title.strip()):
            raise SourceReadError('Invalid stable release metadata')
        records[article] = record(feed, f'{product} · {clean(title)}', article, published, ['Release notes'], project=product)
    return sorted(records.values(), key=lambda row: row['published'], reverse=True)[:limit(feed)]


def validator(value):
    return value if isinstance(value, str) and len(value) <= 250 and re.fullmatch(r'[ -~]+', value) else ''


def refresh(feed, previous, old_records, checked):
    key, provider, url, _ = feed
    same_source = previous.get('url') == url
    state = {'id': key, 'provider': provider, 'url': url, 'checked': checked,
             'lastSuccess': previous.get('lastSuccess') if same_source else None, 'error': None}
    if state['lastSuccess']:
        state.update(etag=validator(previous.get('etag')), modified=validator(previous.get('modified')))
    types = ('application/json',) if key in RELEASE_PROJECTS else XML_TYPES
    if key == 'mistral':
        types += ('text/plain',)  # The official XML endpoint is served as text/plain.
    try:
        body, _, etag, modified = fetch(url, state.get('etag', ''), state.get('modified', ''),
                                        hosts={urlsplit(url).hostname}, content_types=types)
        current = [row for row in parse_feed(body, feed) if row['published'] <= checked] if body is not None else []
        state.update(lastSuccess=checked, etag=validator(etag), modified=validator(modified))
    except SourceReadError as error:
        current = []
        state['error'] = str(error)
        if error.retry_at:
            state['retryAfter'] = error.retry_at
    combined = {row['id']: row for row in (*old_records, *current)}
    return state, sorted(combined.values(), key=lambda row: row['published'], reverse=True)[:limit(feed)]


def run(path=DESTINATION, now=None, include_reviewed=True):
    now = now or datetime.now(timezone.utc)
    checked = now.isoformat(timespec='seconds')
    previous = read(path, {})
    old_feeds = {entry['id']: entry for entry in previous.get('feeds', [])}
    def due(feed):
        prior = old_feeds.get(feed[0], {})
        attempted = timestamp(prior.get('checked'))
        if prior.get('url') != feed[2] or not attempted:
            return True
        if retry_deferred(prior.get('retryAfter'), now):
            return False
        cadence = timedelta(hours=1 if prior.get('error') else 3)
        return not timedelta(0) <= now - datetime.fromisoformat(attempted) < cadence

    to_refresh = {feed[0] for feed in FEEDS if due(feed)}
    if not to_refresh and set(old_feeds) == {feed[0] for feed in FEEDS}:
        return
    def request(feed):
        key = feed[0]
        cached = [row for row in previous.get('records', []) if row['feed'] == key]
        if key not in to_refresh:
            return old_feeds[key], cached
        return refresh(feed, old_feeds.get(key, {}), cached, checked)
    with ThreadPoolExecutor(max_workers=4) as pool:
        collected = list(pool.map(request, FEEDS))
    feeds, records = [], {}
    for state, rows in collected:
        feeds.append(state)
        for row in rows:
            records.setdefault(row['source'], row)
    if include_reviewed:
        for item in read(REVIEWED, []):
            url = canonical_url(item['source'], urlsplit(item['source']).hostname)
            if not url:
                raise ValueError('Invalid reviewed news URL')
            existing = records.get(url)
            records[url] = {**(existing or {'id': 'news-' + sha(url)[:20], 'feed': 'reviewed', 'tags': []}), **item, 'source': url,
                            'published': existing['published'] if existing else item['published']}
    distinct = {}
    for row in sorted(records.values(), key=lambda row: (row['published'], row['id']), reverse=True):
        fingerprint = row['provider'].casefold(), re.sub(r'[\W_]+', '', row['title'].casefold())
        distinct.setdefault(fingerprint, row)
    path.parent.mkdir(parents=True, exist_ok=True)
    write(path, {'schema': 1, 'checked': checked if to_refresh else previous['checked'],
                 'feeds': feeds, 'records': list(distinct.values())})


if __name__ == '__main__':
    run()
