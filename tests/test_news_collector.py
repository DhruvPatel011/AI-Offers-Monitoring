from datetime import datetime, timedelta, timezone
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
                                                 item('https://example.invalid/untrusted')), feed)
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
            with patch.object(news_collector, 'fetch', return_value=(body, provider[2], '', '')) as fetch:
                news_collector.run(path, first)
                news_collector.run(path, first + timedelta(hours=1))
                fetch.assert_called_once()
            before = news_collector.read(path, {})
            with patch.object(news_collector, 'fetch', side_effect=SourceReadError('Network timeout')):
                news_collector.run(path, first + timedelta(hours=3))
            after = news_collector.read(path, {})
            self.assertEqual(after['records'], before['records'])
            self.assertEqual(after['feeds'][0]['lastSuccess'], before['feeds'][0]['lastSuccess'])
            self.assertEqual(after['feeds'][0]['error'], 'Network timeout')
