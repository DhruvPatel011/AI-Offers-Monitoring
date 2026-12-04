import json
from datetime import date
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import requests

import scanner
from source_reader import SourceReadError, extract, fetch, valid_url


URL = 'https://openai.com/news/'
PAGE = b'''<main><h1>Subscription plans</h1>
<p>The offer is available to new customers in eligible regions. A subscription includes access to several tools and can be cancelled at any time.</p></main>'''
NO_OFFER = b'''<main><h1>Company announcements</h1>
<p>Our research team has released a detailed report describing the architecture and evaluation procedures for its latest vision project.</p></main>'''


def response(status=200, body=PAGE, **headers):
    result = requests.Response()
    result.status_code = status
    result.url = URL
    result.headers['Content-Type'] = 'text/html; charset=utf-8'
    result.headers.update(headers)
    result._content = body
    result._content_consumed = True
    return result


class FetchTests(unittest.TestCase):
    def setUp(self):
        session = self.enterContext(patch('source_reader.requests.Session'))
        self.get = session.return_value.__enter__.return_value.get
        self.sleep = self.enterContext(patch('source_reader.sleep'))

    def test_current_pricing_source_uses_exact_official_host(self):
        registry = json.loads((scanner.ROOT / 'sources.json').read_text(encoding='utf-8'))
        self.assertIn(['Grok', 'https://grok.com/pricing', 'page'], registry)
        self.assertIn(['Cursor', 'https://cursor.com/terms/pricing', 'page'], registry)
        self.assertIn(['Jio / Gemini', 'https://www.jio.com/en-in/jio-google-gemini-terms-and-conditions/', 'page'], registry)
        self.assertFalse(any(url == 'https://www.jio.com/google-gemini-offer/' for _, url, _ in registry))
        self.assertTrue(valid_url('https://grok.com/pricing'))
        self.assertFalse(valid_url('https://login.grok.com/pricing'))

    def test_retries_once_then_returns_content(self):
        self.get.side_effect = [requests.Timeout(), response()]
        self.assertEqual(fetch(URL)[:2], (PAGE, URL))
        self.assertEqual(self.get.call_count, 2)
        self.sleep.assert_called_once_with(1)

    def test_transient_http_retry_is_bounded(self):
        self.get.side_effect = [response(503)] * 3
        with self.assertRaisesRegex(SourceReadError, 'HTTP 503'):
            fetch(URL)
        self.assertEqual(self.get.call_count, 3)
        self.assertEqual([call.args for call in self.sleep.call_args_list], [(1,), (2,)])

    @patch('source_reader.monotonic', side_effect=[0, 0, 35])
    def test_retry_does_not_reset_source_time_budget(self, clock):
        self.get.side_effect = requests.Timeout()
        with self.assertRaisesRegex(SourceReadError, 'time budget exhausted'):
            fetch(URL)
        self.get.assert_called_once()
        self.sleep.assert_not_called()

    def test_does_not_retry_access_denials_rate_limits_or_retry_after(self):
        for status, headers, reason in [
            (403, {}, 'access blocked'),
            (429, {'Retry-After': '30'}, 'rate limited'),
            (503, {'Retry-After': '30'}, 'HTTP 503'),
            (503, {'CF-Mitigated': 'challenge'}, 'HTTP 503.*challenge'),
        ]:
            with self.subTest(status=status):
                self.get.reset_mock()
                self.get.return_value = response(status, **headers)
                with self.assertRaisesRegex(SourceReadError, reason) as error:
                    fetch(URL)
                self.assertIsNotNone(error.exception.retry_at)
                self.get.assert_called_once()
        self.sleep.assert_not_called()

    def test_approved_redirect_is_followed_without_forwarding_validators(self):
        target = 'https://help.openai.com/article'
        self.get.side_effect = [response(302, Location=target), response()]
        self.assertEqual(fetch(URL, etag='old')[1], target)
        self.assertNotIn('If-None-Match', self.get.call_args.kwargs['headers'])

    def test_unapproved_redirect_is_never_requested(self):
        self.get.return_value = response(308, Location='https://outside.example/')
        with self.assertRaisesRegex(SourceReadError, 'Unapproved redirect'):
            fetch(URL)
        self.get.assert_called_once()

    def test_rejects_empty_non_html_and_incomplete_responses(self):
        for result, reason in [
            (response(body=b'  '), 'Empty response'),
            (response(**{'Content-Type': 'application/json'}), 'Unsupported response type'),
            (response(206), 'expected a full page'),
            (response(304), 'expected a full page'),
            (response(**{'CF-Mitigated': 'challenge'}), 'Access blocked'),
        ]:
            with self.subTest(reason=reason):
                self.get.return_value = result
                with self.assertRaisesRegex(SourceReadError, reason):
                    fetch(URL)


class ExtractionTests(unittest.TestCase):
    def test_public_terms_in_collapsed_blocks_and_nested_divs_remain_readable(self):
        url = 'https://www.jio.com/offers/brand-partners/jio-xiaomi-17-series-offer-2026/'
        html = b'''<main><h1>Device promotion</h1><div aria-hidden="true" class="j-accordion-panel__inner">
            <div><strong>Offer closed for new subscriptions</strong></div>
            <div><span>Eligible customers previously received a subscription with an eligible recharge.</span></div>
            </div><div aria-hidden="true">Unrelated hidden promotion</div></main>'''
        evidence = extract(html, url, 'page', full=True)
        self.assertIn('Offer closed for new subscriptions', evidence)
        self.assertIn('eligible recharge', evidence)
        self.assertNotIn('Unrelated hidden promotion', evidence)

    def test_empty_and_blocked_documents_fail_in_both_modes(self):
        for mode in ('page', 'index'):
            with self.subTest(mode=mode):
                with self.assertRaisesRegex(SourceReadError, 'Insufficient readable'):
                    extract(b'<title>News</title><main><script>app()</script></main>', URL, mode)
                with self.assertRaisesRegex(SourceReadError, 'Access blocked'):
                    extract(b'<title>Just a moment...</title>' + PAGE, URL, mode)
                with self.assertRaisesRegex(SourceReadError, 'Access blocked'):
                    extract(b'<main><h1>Sign in</h1><p>Please enter your account details.</p></main>', URL, mode)

    def test_readable_page_with_no_matching_evidence_fails(self):
        with self.assertRaisesRegex(SourceReadError, 'No relevant offer'):
            extract(NO_OFFER, URL, 'page')
        self.assertIn('available to new customers', extract(PAGE, URL, 'page'))

    def test_valid_index_can_have_zero_candidates(self):
        self.assertEqual(extract(NO_OFFER, URL, 'index'), {})
        index = NO_OFFER.replace(b'</main>', b'<a href="/promo#details">Official student promotion</a></main>')
        self.assertEqual(extract(index, URL, 'index'), {'https://openai.com/promo': 'Official student promotion'})

    def test_scan_counts_invalid_source_and_keeps_last_valid_state(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            data_path = root / 'public' / 'data.json'
            data_path.parent.mkdir()
            previous = dict(provider='OpenAI', url=URL, mode='page', checked='2026-12-01T00:00:00+00:00')
            previous = scanner.update_page(previous, 'Earlier valid offer terms', {})
            reviewed = dict(id='reviewed', title='Trial', provider='OpenAI', kind='Trial', eligibility='India',
                            price='Unknown', payment='Unknown', renewal='Unknown', start='Unknown', expiry='Unknown',
                            source=URL, claim=URL, india='Confirmed India', evidence='Earlier valid offer terms')
            prior_offer = scanner.validate_offer(reviewed, reviewed['evidence'], date(2026, 12, 1))
            scanner.write(data_path, {'sources': [previous], 'offers': [prior_offer]})
            scanner.write(root / 'offers.json', [reviewed])
            scanner.write(root / 'sources.json', [['OpenAI', URL, 'page']])
            with (
                patch.object(scanner, 'ROOT', root),
                patch.object(scanner, 'DATA', data_path),
                patch.object(scanner, 'fetch', return_value=(NO_OFFER, URL, '', '')),
                patch('builtins.print'),
            ):
                scanner.run()
            snapshot = json.loads(data_path.read_text(encoding='utf-8'))
            self.assertEqual((snapshot['schema'], snapshot['successful'], snapshot['failed']), (1, 0, 1))
            row, = snapshot['sources']
            self.assertEqual(row['error'], 'No relevant offer or pricing content')
            for field in ('digest', 'changed', 'last_success'):
                self.assertEqual(row[field], previous[field])
            self.assertEqual(snapshot['offers'], [{**prior_offer, 'status': 'Needs recheck', 'verification': 'needs-recheck'}])
            self.assertEqual(json.loads((root / 'pending-alerts.json').read_text(encoding='utf-8')), [])

    def test_legacy_empty_page_digest_cannot_count_as_last_success(self):
        previous = dict(digest=scanner.EMPTY_PAGE_DIGEST, last_success='old', changed='old')
        failed = scanner.update_page({'checked': 'new'}, None, previous)
        self.assertIsNone(failed['digest'])
        self.assertIsNone(failed['last_success'])
        recovered = scanner.update_page({'checked': 'new'}, 'First valid content', previous)
        self.assertIsNone(recovered['changed'])
        self.assertEqual(recovered['last_success'], 'new')
