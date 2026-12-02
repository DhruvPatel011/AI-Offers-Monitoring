import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import requests

import scanner


class NotificationTests(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(patch.object(scanner, 'ROOT', root))
        self.enterContext(patch.object(scanner.time, 'sleep'))
        self.post = self.enterContext(patch.object(scanner.requests, 'post'))
        self.env = self.enterContext(patch.dict(scanner.os.environ, {
            'DISCORD_WEBHOOK': 'https://discord.com/api/webhooks/1/fixture',
        }))
        scanner.write(root / 'pending-alerts.json', [{
            'id': 'fixture', 'version': 'f' * 64,
            'provider': 'Fixture provider', 'title': 'Fixture reviewed offer',
            'status': 'Upcoming', 'eligibility': 'Fixture terms', 'price': 'Unknown',
            'payment': 'Unknown', 'expiry': 'Unknown', 'renewal': 'Unknown',
            'claim': 'https://openai.com/claim', 'source': 'https://openai.com/terms',
        }])

    def test_sends_once_with_mentions_and_redirects_disabled(self):
        self.post.return_value = Mock(status_code=204)
        scanner.notify()
        self.post.assert_called_once()
        request = self.post.call_args.kwargs
        self.assertFalse(request['allow_redirects'])
        self.assertEqual(request['json']['allowed_mentions'], {'parse': []})
        self.assertIn('Fixture reviewed offer', request['json']['content'])
        recorded = scanner.read(scanner.ROOT / 'delivery-receipts.json', [])
        self.assertEqual([(row['id'], row['outcome'], row['httpStatus']) for row in recorded], [('f' * 64, 'accepted', 204)])

    def test_rate_limited_or_ambiguous_failure_is_reported_without_retry(self):
        for outcome in (Mock(status_code=429), requests.Timeout()):
            with self.subTest(outcome=type(outcome).__name__):
                self.post.reset_mock()
                self.post.side_effect = [outcome]
                with self.assertRaisesRegex(SystemExit, '1 Discord delivery attempt'):
                    scanner.notify()
                self.post.assert_called_once()
                record, = scanner.read(scanner.ROOT / 'delivery-receipts.json', [])
                self.assertEqual(record['outcome'], 'failed')
                self.assertEqual(record['httpStatus'], None if isinstance(outcome, requests.Timeout) else 429)

    def test_invalid_destination_is_rejected_before_send(self):
        self.env['DISCORD_WEBHOOK'] = 'https://example.invalid/api/webhooks/1/fixture'
        with self.assertRaisesRegex(ValueError, 'Missing/invalid Discord webhook'):
            scanner.notify()
        self.post.assert_not_called()
