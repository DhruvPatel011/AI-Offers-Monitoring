from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import news_collector
from source_reader import SourceReadError


def rss(*items):
    return ('<rss><channel>' + ''.join(items) + '</channel></rss>').encode()


def item(url, category='Copilot'):
    return ('<item><title>Fixture announcement</title><link>' + url + '</link>'
            '<pubDate>Mon, 30 Nov 2026 10:20:00 +0530</pubDate><category>' + category + '</category></item>')


class NewsCollectorTests(unittest.TestCase):
    def test_date_category_and_canonical_deduplication(self):
        feed = news_collector.FEEDS[2]
        base = 'https://blog.github.com/changelog/example'
        records = news_collector.parse_feed(rss(item(base + '/?utm_medium=rss#top'), item(base),
                                                 item(base + '-other', 'GitHub Actions'),
                                                 item('https://example.invalid/untrusted'),
                                                 item('https://[invalid')), feed)
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]['source'], base)
        self.assertEqual(records[0]['published'], '2026-11-30T04:50:00+00:00')
        self.assertEqual(records[0]['tags'], ['Copilot'])

    def test_rejects_dtd_and_empty_content(self):
        for invalid in (b'<!DOCTYPE rss [<!ENTITY x "bad">]><rss/>', b'<html></html>', rss()):
            with self.subTest(body=invalid):
                with self.assertRaises(SourceReadError):
                    news_collector.parse_feed(invalid, news_collector.FEEDS[0])

    def test_refresh_keeps_last_valid_records_after_failure(self):
        provider = news_collector.FEEDS[0]
        body = rss(item('https://openai.com/index/fixture'))
        first = datetime(2026, 12, 1, 10, tzinfo=timezone.utc)
        with tempfile.TemporaryDirectory() as directory, patch.object(news_collector, 'FEEDS', (provider,)):
            path = Path(directory) / 'news.json'
            with patch.object(news_collector, 'fetch', return_value=(body, provider[2], '"receipt"', '')) as fetch:
                news_collector.run(path, first, include_reviewed=False)
                news_collector.run(path, first + timedelta(hours=1), include_reviewed=False)
                fetch.assert_called_once()
            before = news_collector.read(path, {})
            with patch.object(news_collector, 'fetch', return_value=(None, provider[2], '"receipt"', '')) as fetch:
                news_collector.run(path, first + timedelta(hours=3), include_reviewed=False)
                self.assertEqual(fetch.call_args.args[:3], (provider[2], '"receipt"', ''))
            refreshed = news_collector.read(path, {})
            with patch.object(news_collector, 'fetch', side_effect=SourceReadError('Network timeout')):
                news_collector.run(path, first + timedelta(hours=6), include_reviewed=False)
            after = news_collector.read(path, {})
            self.assertEqual(after['records'], before['records'])
            self.assertNotEqual(refreshed['feeds'][0]['lastSuccess'], before['feeds'][0]['lastSuccess'])
            self.assertEqual(after['feeds'][0]['lastSuccess'], refreshed['feeds'][0]['lastSuccess'])
            self.assertEqual(after['feeds'][0]['error'], 'Network timeout')

    def test_atom_requires_the_original_publication_date_and_bounds_the_excerpt(self):
        feed = next(feed for feed in news_collector.FEEDS if feed[0] == 'nvidia-dev')
        body = ('<feed xmlns="http://www.w3.org/2005/Atom">'
                '<entry><title>Fixture release</title><link href="/blog/fixture/"/>'
                '<published>2026-11-30T02:00:00Z</published><updated>2026-12-01T02:00:00Z</updated>'
                '<summary type="html">&lt;p&gt;' + 'documented ' * 40 + '&lt;/p&gt;</summary></entry>'
                '<entry><title>Updated only</title><link href="/blog/undated"/>'
                '<updated>2026-12-01T02:00:00Z</updated></entry></feed>').encode()
        records = news_collector.parse_feed(body, feed)
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]['published'], '2026-11-30T02:00:00+00:00')
        self.assertLessEqual(len(records[0]['excerpt'].split()), 23)
        self.assertNotIn('<p>', records[0]['excerpt'])

    def test_public_releases_exclude_drafts_and_prereleases_and_reject_forged_repo_paths(self):
        feed = next(feed for feed in news_collector.FEEDS if feed[0] == 'ollama')
        release = {'draft': False, 'prerelease': False, 'html_url': 'https://github.com/ollama/ollama/releases/tag/v1',
                   'name': 'v1', 'published_at': '2026-12-01T02:00:00Z', 'body': 'Unpublished as an excerpt'}
        body = json.dumps([release, {'draft': True, 'prerelease': False}, {'draft': False, 'prerelease': True}]).encode()
        record, = news_collector.parse_feed(body, feed)
        self.assertEqual(record['products'], ['Ollama'])
        self.assertEqual(record['published'], '2026-12-01T02:00:00+00:00')
        self.assertNotIn('excerpt', record)
        release['html_url'] = 'https://github.com/someone/else/releases/tag/v1'
        with self.assertRaises(SourceReadError):
            news_collector.parse_feed(json.dumps([release]).encode(), feed)
