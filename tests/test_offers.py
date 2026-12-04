import json
import tempfile
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from unittest.mock import patch

import scanner
from source_reader import sha


SOURCE = 'https://openai.com/student-offer'
ANCHOR = 'The trial is available to eligible students in India.'
TERMS = 'Payment details are required and subscription charges apply after the trial.'
PAGE = f'<main><h1>Student trial</h1><p>{ANCHOR}</p><p>{TERMS}</p></main>'.encode()
OFFER = {
    'id': 'student-trial', 'provider': 'Test Provider', 'title': 'Résumé student trial',
    'kind': 'Trial', 'eligibility': 'Eligible students', 'price': '₹0 during the trial',
    'payment': 'Card required', 'renewal': 'Paid renewal', 'start': '2026-12-01',
    'expiry': '2026-12-02', 'claim': 'https://openai.com/redeem', 'source': SOURCE,
    'india': 'Confirmed India', 'evidence': ANCHOR,
}


class OfferValidationTests(unittest.TestCase):
    def validate(self, changes=None):
        return scanner.validate_offer({**OFFER, **(changes or {})}, f'{ANCHOR} {TERMS}', date(2026, 12, 1))

    def test_lifecycle_changes_without_version_changes(self):
        verified = [scanner.validate_offer(OFFER, ANCHOR, day) for day in (
            date(2026, 11, 30), date(2026, 12, 1), date(2026, 12, 2), date(2026, 12, 3),
        )]
        self.assertEqual([offer['status'] for offer in verified], [
            'Upcoming', 'Active (reviewed terms)', 'Active (reviewed terms)', 'Ended',
        ])
        self.assertEqual(len({offer['version'] for offer in verified}), 1)
        self.assertEqual(set(verified[0]), (set(OFFER) - {'evidence'}) | {'status', 'version'})

    def test_unknown_terms_remain_explicit(self):
        verified = self.validate(dict(start='Unknown', expiry='Unknown', payment='Unknown', renewal='Unknown'))
        self.assertEqual(verified['status'], 'Unknown')
        for field in ('start', 'expiry', 'payment', 'renewal'):
            self.assertEqual(verified[field], 'Unknown')

    def test_rejects_invalid_date_formats_and_ranges(self):
        for expiry in ('20261202', '2026-W49-3', '2026-12-02T23:59:59', '2026-02-30', '2026-11-30'):
            with self.subTest(expiry=expiry):
                self.assertIsNone(self.validate({'expiry': expiry}))

    def test_requires_review_fields_india_and_official_urls(self):
        for field in OFFER:
            with self.subTest(missing=field):
                incomplete = {key: value for key, value in OFFER.items() if key != field}
                self.assertIsNone(scanner.validate_offer(incomplete, ANCHOR, date(2026, 12, 1)))
        for changes in (
            {'id': 'Student trial'}, {'india': 'Unknown'}, {'price': '  '},
            {'claim': 'https://example.invalid/'}, {'source': {'url': SOURCE}}, {'kind': 'Free tier'},
            {'evidence': 'in India.'}, {'evidence': 'Different text with enough characters.'},
        ):
            with self.subTest(changes=changes):
                self.assertIsNone(self.validate(changes))
        index = {SOURCE: ANCHOR}
        self.assertIsNone(scanner.validate_offer(OFFER, index, date(2026, 12, 1)))

    def test_cosmetic_edits_and_new_valid_anchor_keep_version(self):
        revised = self.validate({
            'title': '  Re\u0301sume\u0301\u00a0 student   trial  ',
            'claim': ' https://OpenAI.com:443/redeem ', 'evidence': TERMS,
        })
        self.assertEqual(revised, self.validate())

    def test_meaningful_edits_change_version(self):
        original = self.validate()['version']
        for changes in (
            {'price': '₹100'}, {'expiry': '2026-12-03'}, {'payment': 'No card required'},
            {'claim': 'https://openai.com/redeem?region=in'},
            {'claim': 'https://openai.com/redeem#students'},
        ):
            with self.subTest(changes=changes):
                self.assertNotEqual(self.validate(changes)['version'], original)


class OfferScanTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.data = self.root / 'data.json'
        self.registry = self.root / 'offers.json'
        self.pending = self.root / 'pending-alerts.json'
        self.enterContext(patch.object(scanner, 'ROOT', self.root))
        self.enterContext(patch.object(scanner, 'DATA', self.data))
        self.enterContext(patch('builtins.print'))
        self.env = self.enterContext(patch.dict(scanner.os.environ, {'DISCORD_ENABLED': 'true'}))
        self.fetch = self.enterContext(patch.object(scanner, 'fetch', return_value=(PAGE, SOURCE, '', '')))
        self.post = self.enterContext(patch.object(scanner.requests, 'post'))
        self.now = datetime(2026, 11, 30, 18, 29, tzinfo=timezone.utc)
        clock = self.enterContext(patch.object(scanner, 'datetime'))
        clock.now.side_effect = lambda zone: self.now.astimezone(zone)
        scanner.write(self.registry, [OFFER])

    def scan(self):
        scanner.run()
        self.post.assert_not_called()
        return scanner.read(self.data, {}), scanner.read(self.pending, [])

    def test_queues_new_and_changed_terms_across_scan_retries(self):
        first, pending = self.scan()
        self.assertEqual(first['schema'], 1)
        offer, = first['offers']
        self.assertEqual(offer['status'], 'Upcoming')
        self.assertEqual(pending, [offer])
        self.assertEqual(first['notified'], [offer['version']])

        self.now = datetime(2026, 11, 30, 18, 30, tzinfo=timezone.utc)
        active, pending = self.scan()
        self.assertEqual(active['offers'], [{**offer, 'status': 'Active (reviewed terms)'}])
        self.assertEqual(pending, [])

        self.now = datetime(2026, 12, 2, 18, 30, tzinfo=timezone.utc)
        ended, pending = self.scan()
        self.assertEqual(ended['offers'], [{**offer, 'status': 'Ended'}])
        self.assertEqual(pending, [])

        scanner.write(self.registry, [{**OFFER, 'expiry': '2026-12-04'}])
        changed, pending = self.scan()
        revised, = changed['offers']
        self.assertEqual(revised['status'], 'Active (reviewed terms)')
        self.assertEqual(pending, [revised])
        self.assertEqual(set(changed['notified']), {offer['version'], revised['version']})
        self.assertEqual(self.scan()[1], [])

    def test_recovers_stale_offer_without_requeuing_unchanged_terms(self):
        before, _ = self.scan()
        self.fetch.return_value = (PAGE.replace(ANCHOR.encode(), b'The terms have changed.'), SOURCE, '', '')
        recheck, pending = self.scan()
        original, = before['offers']
        self.assertEqual(recheck['offers'], [{**original, 'status': 'Needs recheck', 'verification': 'needs-recheck'}])
        self.assertEqual(pending, [])
        self.fetch.return_value = (PAGE, SOURCE, '', '')
        self.assertEqual(self.scan()[1], [])

    def test_discovery_does_not_publish_a_candidate_without_review(self):
        index = 'https://openai.com/news/'
        html = f'<main><p>{TERMS}</p><a href="{SOURCE}">Official student trial offer in India</a></main>'
        scanner.write(self.registry, [])
        scanner.write(self.root / 'sources.json', [['Test Provider', index, 'index']])
        self.fetch.side_effect = lambda url: (html.encode() if url == index else PAGE, url, '', '')
        snapshot, pending = self.scan()
        self.assertEqual({row['url'] for row in snapshot['sources']}, {index, SOURCE})
        self.assertEqual(snapshot['offers'], [])
        self.assertEqual(pending, [])

    def test_upgrades_legacy_alert_state_across_status_and_cosmetic_changes(self):
        legacy = {key: value for key, value in OFFER.items() if key != 'evidence'}
        old = sha(json.dumps({**legacy, 'status': 'Upcoming'}, sort_keys=True, ensure_ascii=False))
        scanner.write(self.data, {'schema': 1, 'notified': [old], 'offers': [
            {**legacy, 'status': 'Needs recheck', 'version': old},
        ]})
        scanner.write(self.registry, [{**OFFER, 'title': 'Résumé  student trial'}])
        self.now = datetime(2026, 12, 1, 0, tzinfo=timezone.utc)
        self.env['DISCORD_ENABLED'] = 'false'
        migrated, pending = self.scan()
        current, = migrated['offers']
        self.assertEqual(current['status'], 'Active (reviewed terms)')
        self.assertNotEqual(current['version'], old)
        self.assertEqual(set(migrated['notified']), {old, current['version']})
        self.assertEqual(pending, [])
        self.env['DISCORD_ENABLED'] = 'true'
        self.assertEqual(self.scan()[1], [])

        scanner.write(self.registry, [{**OFFER, 'renewal': 'No automatic renewal'}])
        updated, pending = self.scan()
        self.assertEqual(pending, updated['offers'])
        self.assertEqual(len(pending), 1)

    def test_duplicate_registry_ids_fail_before_fetch_or_state_write(self):
        scanner.write(self.registry, [OFFER, {**OFFER, 'expiry': 'Unknown'}])
        with self.assertRaisesRegex(ValueError, 'Duplicate reviewed offer id'):
            scanner.run()
        self.fetch.assert_not_called()
        self.assertFalse(self.data.exists())
        self.assertFalse(self.pending.exists())
