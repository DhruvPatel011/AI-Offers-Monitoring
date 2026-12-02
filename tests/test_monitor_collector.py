import json
import unittest
from unittest.mock import patch

from monitor_collector import STATUS, history, service_status, status_incidents
from source_reader import SourceReadError


FIRST = '2026-12-01T06:00:00+00:00'
SECOND = '2026-12-01T07:00:00+00:00'
OFFER = {
    'id': 'fixture', 'provider': 'Fixture', 'title': 'Reviewed offer', 'kind': 'Trial',
    'india': 'Confirmed India', 'eligibility': 'Fixture eligibility', 'price': 'Free',
    'payment': 'Unknown', 'renewal': 'Unknown', 'start': 'Unknown', 'expiry': 'Unknown',
    'claim': 'https://openai.com/claim', 'source': 'https://openai.com/terms',
    'status': 'Upcoming',
}
PRICING = {'models:example': {'title': 'Fixture model', 'source': 'https://example.com/terms',
                              'fields': {'Billing': 'Fixture usage rates'}}}


def scan(checked, *offers):
    return {'checked': checked, 'successful': 21, 'failed': 13, 'offers': list(offers)}


class MonitorCollectorTests(unittest.TestCase):
    def test_bootstrap_retains_real_report_without_assuming_changes_or_duration(self):
        result = history({}, {}, scan(FIRST, OFFER), PRICING)
        self.assertEqual(result['runs'], [
            {'checked': FIRST, 'started': None, 'successful': 21, 'failed': 13, 'durationSeconds': None},
        ])
        self.assertEqual(result['changes'], [])
        self.assertEqual(result['prices'], PRICING)

    def test_lifecycle_cosmetic_and_recheck_states_do_not_create_history(self):
        before = scan(FIRST, OFFER)
        prior = history({}, {}, before, PRICING)
        for changes in ({'status': 'Active (reviewed terms)', 'title': '  Reviewed   offer  '},
                        {'status': 'Needs recheck', 'price': 'Unconfirmed claim'}):
            after = scan(SECOND, {**OFFER, **changes})
            self.assertEqual(history(prior, before, after, PRICING)['changes'], [])

    def test_preserves_actual_deltas_and_repeated_timestamps(self):
        before = scan(FIRST, OFFER)
        prior = history({}, {}, before, PRICING, 12)
        after = scan(SECOND, {**OFFER, 'price': 'INR 100'}, {**OFFER, 'id': 'recently-reviewed'})
        prices = {'models:example': {**PRICING['models:example'], 'fields': {'Billing': 'Updated usage rates'}}}
        updated = history(prior, before, after, prices, 18.2, '2026-12-01T06:59:42+00:00')
        self.assertEqual(updated['runs'][0]['started'], '2026-12-01T06:59:42+00:00')
        self.assertEqual([row['durationSeconds'] for row in updated['runs']], [18.2, 12])
        self.assertEqual([row['kind'] for row in updated['changes']], ['offer', 'offer', 'pricing'])
        self.assertEqual(updated['changes'][0]['fields'], [{'field': 'price', 'before': 'Free', 'after': 'INR 100'}])
        self.assertEqual(updated['changes'][1]['fields'][0]['after'], 'First seen in reviewed offers')
        self.assertEqual(updated['changes'][2]['fields'][0]['after'], 'Updated usage rates')
        self.assertEqual(history(updated, before, after, prices), updated)

    def test_status_rejects_bad_documents_and_links_to_official_incident(self):
        url = STATUS[0][1]
        for body in ('{"page":{}}', 'null', '{"incidents":[{}]}', ''):
            with self.subTest(body=body), self.assertRaises(SourceReadError):
                status_incidents(body, url)
        payload = {'id': 'id123', 'name': 'Fixture connectivity issue', 'status': 'investigating',
                   'shortlink': 'https://short.example/id123', 'updated_at': FIRST}
        row, = status_incidents(json.dumps({'incidents': [payload]}), url)
        self.assertEqual(row['url'], 'https://www.githubstatus.com/incidents/id123')
        self.assertEqual(row['updated'], FIRST)

    @patch('monitor_collector.fetch')
    def test_refresh_failure_keeps_last_successful_status(self, fetch):
        payload = {'id': 'id123', 'name': 'Fixture connectivity issue', 'status': 'investigating',
                   'shortlink': 'https://www.githubstatus.com/incidents/id123', 'updated_at': FIRST}
        fetch.side_effect = [
            (json.dumps({'incidents': [payload]}), '', None, None), ('{"incidents":[]}', '', None, None),
            SourceReadError('HTTP 503'), ('{"incidents":[]}', '', None, None),
        ]
        old = service_status([], FIRST)
        new = service_status(old, SECOND)
        self.assertEqual(new[0]['lastSuccess'], FIRST)
        self.assertEqual(new[0]['incidents'], old[0]['incidents'])
        self.assertEqual(new[0]['error'], 'HTTP 503')
        self.assertEqual(new[1]['lastSuccess'], SECOND)
        self.assertEqual(new[1]['incidents'], [])
        self.assertEqual(fetch.call_args_list[0].kwargs['hosts'], {'www.githubstatus.com'})
