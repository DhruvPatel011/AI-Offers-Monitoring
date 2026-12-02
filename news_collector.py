"""Collect recent announcements from the official public RSS feeds."""

from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from xml.etree import ElementTree

from scanner import read, write
from source_reader import SourceReadError, clean, fetch, sha, valid_url


DESTINATION = Path(__file__).resolve().parent / 'public/data/news.json'
FEEDS = (
    ('openai', 'OpenAI', 'https://openai.com/news/rss.xml', None),
    ('google', 'Google', 'https://blog.google/innovation-and-ai/technology/ai/rss/', None),
    ('github-copilot', 'GitHub', 'https://blog.github.com/changelog/feed/', 'Copilot'),
)
XML_TYPES = ('application/rss+xml', 'application/xml', 'text/xml')
RECORDS_PER_FEED = 18


def canonical_url(url, host):
    if not valid_url(url, {host}):
        return None
    parts = urlsplit(url)
    query = [(key, value) for key, value in parse_qsl(parts.query, keep_blank_values=True)
             if not key.lower().startswith('utm_')]
    return urlunsplit(('https', host, parts.path.rstrip('/') or '/', urlencode(query), ''))


def parse_feed(body, feed):
    key, provider, url, required_tag = feed
    host = urlsplit(url).hostname
    try:
        text = body.decode('utf-8-sig')
        if re.search(r'<!\s*(DOCTYPE|ENTITY)\b', text, re.I):
            raise SourceReadError('Unsupported XML declarations in feed')
        items = ElementTree.fromstring(text).findall('./channel/item')
    except (UnicodeError, ElementTree.ParseError) as error:
        raise SourceReadError('Unreadable RSS feed') from error
    if not items:
        raise SourceReadError('RSS feed contains no items')
    records = {}
    for item in items:
        title = clean(item.findtext('title', ''))
        article = canonical_url(clean(item.findtext('link', '')), host)
        tags = list(dict.fromkeys(clean(tag.text)[:60] for tag in item.findall('category') if tag.text and tag.text.strip()))
        if not title or not article or (required_tag and required_tag not in tags):
            continue
        try:
            published = parsedate_to_datetime(item.findtext('pubDate', ''))
            if published.tzinfo is None:
                continue
            published = published.astimezone(timezone.utc).isoformat(timespec='seconds')
        except (ValueError, OverflowError):
            continue
        if article in records:
            continue
        records[article] = {
            'id': 'news-' + sha(article)[:20], 'provider': provider, 'feed': key,
            'title': title[:200], 'category': tags[0] if tags else 'Announcement',
            'tags': tags[:10], 'source': article,
            'published': published,
        }
    if not records and required_tag is None:
        raise SourceReadError('RSS feed contains no dated official articles')
    return sorted(records.values(), key=lambda row: row['published'], reverse=True)[:RECORDS_PER_FEED]


def run(path=DESTINATION, now=None):
    now = now or datetime.now(timezone.utc)
    checked = now.isoformat(timespec='seconds')
    previous = read(path, {})
    last = previous.get('checked')
    if last and timedelta(0) <= now - datetime.fromisoformat(last) < timedelta(hours=3):
        return
    old_feeds = {entry['id']: entry for entry in previous.get('feeds', [])}
    records, feeds = {}, []
    for feed in FEEDS:
        key, provider, url, _ = feed
        state = {'id': key, 'provider': provider, 'url': url, 'checked': checked,
                 'lastSuccess': old_feeds.get(key, {}).get('lastSuccess'), 'error': None}
        old_records = [row for row in previous.get('records', []) if row['feed'] == key]
        try:
            body, _, _, _ = fetch(url, hosts={urlsplit(url).hostname}, content_types=XML_TYPES)
            current = parse_feed(body, feed)
            state['lastSuccess'] = checked
        except SourceReadError as error:
            current = []
            state['error'] = str(error)
        # Keep recent prior articles when a feed rotates or fails.
        combined = {row['id']: row for row in (*old_records, *current)}
        for row in sorted(combined.values(), key=lambda row: row['published'], reverse=True)[:RECORDS_PER_FEED]:
            records.setdefault(row['id'], row)
        feeds.append(state)
    path.parent.mkdir(parents=True, exist_ok=True)
    write(path, {'schema': 1, 'checked': checked, 'feeds': feeds,
                 'records': sorted(records.values(), key=lambda row: row['published'], reverse=True)})


if __name__ == '__main__':
    run()
