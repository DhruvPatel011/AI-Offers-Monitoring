import json
import os
from datetime import date, datetime, timezone
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import scanner
from offers_pipeline import OPENAI_FREE_REFERRAL, airtel_adobe, google_student, parse_feed, validate_offer
from source_reader import SourceReadError, extract


ROOT = Path(__file__).resolve().parents[1]
REGISTRY = {row['id']: row for row in json.loads((ROOT / 'offers.json').read_bytes())}
REFERRAL_TERMS = '''
This ChatGPT Free referral campaign is available from August 18, 2026 to September 17, 2026 for users on the ChatGPT Free plan in Mexico, India, and Indonesia.
A qualifying referral doubles your ChatGPT Free usage limits for seven days.
Referral codes expire 30 days after they are created.
If you upgrade to a paid ChatGPT plan, any active or upcoming referral rewards expire immediately.
'''


class DiscoveryTests(unittest.TestCase):
    def test_feed_and_structured_metadata_are_discovery_signals(self):
        home = 'https://openai.com/news/'
        feed = b'<rss><channel><item><title>Student offer</title><link>/student</link></item></channel></rss>'
        self.assertEqual(parse_feed(feed, home), {'https://openai.com/student': 'Student offer'})
        with self.assertRaises(SourceReadError):
            parse_feed(b'<!DOCTYPE rss><rss><channel/></rss>', home)
        html = b'''<main><h1>Latest updates</h1><p>A comprehensive set of articles on the platform
            and its official announcements for developers and users.</p>
            <script type="application/ld+json">{"@type":"Offer","name":"Student trial","url":"/student"}</script></main>'''
        self.assertEqual(extract(html, home, 'index'), {'https://openai.com/student': 'Offer: Student trial'})
        self.assertEqual(scanner.discovery_url('https://openai.com/student/?token=example#claim'), 'https://openai.com/student')

    def test_scan_registers_real_campaign_without_registry_entry_and_retains_it_on_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = root / 'data.json'
            scanner.write(root / 'sources.json', [['OpenAI', OPENAI_FREE_REFERRAL, 'page']])
            body = f'<main><h1>ChatGPT Free referral campaign</h1><p>{REFERRAL_TERMS}</p></main>'.encode()
            with (patch.object(scanner, 'ROOT', root), patch.object(scanner, 'DATA', data),
                  patch.object(scanner, 'fetch', return_value=(body, OPENAI_FREE_REFERRAL, '', '')) as fetch,
                  patch.dict(os.environ, {'DISCORD_ENABLED': 'true'})):
                scanner.run()
                before, = scanner.read(data, {})['offers']
                self.assertEqual(before['id'], 'chatgpt-free-referral-2026-08-18')
                self.assertEqual(before['status'], 'Ended')
                self.assertEqual(before['india'], 'Confirmed India')
                self.assertEqual(scanner.read(root / 'pending-alerts.json', None), [])
                fetch.side_effect = SourceReadError('HTTP 403 (access blocked)')
                scanner.run()
                after, = scanner.read(data, {})['offers']
                self.assertEqual(after, {**before, 'stale': True, 'verification': 'needs-recheck'})
                self.assertEqual(scanner.read(data, {})['sources'][0]['error'], 'HTTP 403 (access blocked)')

    def test_airtel_reads_public_accordion_and_requires_multiple_terms(self):
        offer = REGISTRY['airtel-adobe-express-2026']
        clauses = [offer['evidence'], *offer['checks']]
        html = f'''<nav aria-hidden="true"><svg></svg></nav><article>
            <button>Airtel X Adobe – Adobe Express Premium 12-Month Free Subscription Offer</button>
            <div class="accordion-content" aria-hidden="true">
              <p>The Offer redemption period is from January 29, 2026, to January 28, 2027.</p>
              {' '.join(f'<p>{clause}.</p>' for clause in clauses)}
            </div></article>'''.encode()
        evidence = extract(html, offer['source'], 'page', full=True)
        parsed, section = airtel_adobe(evidence, offer)
        secondary = {url: ' '.join(required) for url, required in offer['supportingEvidence'].items()}
        self.assertIsNone(validate_offer(parsed, section, date(2026, 12, 3)))
        verified = validate_offer(parsed, section, date(2026, 12, 3), source_content=secondary)
        self.assertEqual(verified['claimDeadline'], '2027-01-28')
        self.assertEqual(verified['benefitExpiry'], 'Unknown')
        self.assertIsNone(airtel_adobe(evidence.replace(offer['checks'][0], ''), offer))
        self.assertIsNone(validate_offer(parsed, section + ' This offer is no longer available.', date(2026, 12, 3),
                                         source_content=secondary))

    def test_global_claim_and_exact_benefit_end(self):
        google = REGISTRY['google-ai-pro-us-student-2026']
        evidence = (f"{google['evidence']}. {google['checks'][0]}.\n"
                    "Eligible students in the U.S. only. Redeem until December 31, 2026. "
                    "Valid form of payment required. Google AI Pro will automatically charge $19.99/month.")
        revised, text = google_student(evidence, google)
        self.assertEqual(validate_offer(revised, text, date(2026, 12, 3))['india'], 'Outside India')
        claude = REGISTRY['claude-security-launch-credits']
        clauses = ' '.join([claude['evidence'], *claude['checks']])
        for utc, expected in [('2026-12-31T23:59:59+00:00', 'Ongoing benefit'), ('2027-01-01T00:00:00+00:00', 'Ended')]:
            now = datetime.fromisoformat(utc)
            self.assertEqual(validate_offer(claude, clauses, now.date(), now)['status'], expected)

    def test_imported_and_old_discoveries_cannot_alert(self):
        today = datetime(2026, 12, 3, tzinfo=timezone.utc).date()
        active = {'status': scanner.ACTIVE, 'version': 'new'}
        self.assertFalse(scanner.alertable({'imported': True}, active, None, today))
        self.assertFalse(scanner.alertable({'adapter': True, 'announcedAt': '2026-01-01'}, active, None, today))
        self.assertTrue(scanner.alertable({'adapter': True, 'announcedAt': '2026-12-02'}, active, None, today))
