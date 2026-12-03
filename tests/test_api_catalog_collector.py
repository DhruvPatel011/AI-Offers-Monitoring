import json
import unittest
from unittest.mock import patch

from monitor_collector import OPENROUTER_MODELS, api_models, openrouter_free_metadata, openrouter_free_models
from source_reader import SourceReadError


def model_list(*rows):
    return json.dumps({'data': list(rows)})


class ApiCatalogCollectorTests(unittest.TestCase):
    def test_selects_only_zero_price_variants(self):
        free = {'id': 'provider/model:free', 'pricing': {'prompt': '0', 'completion': '0.000'}}
        request_fee = {'id': 'provider/other:free', 'pricing': {'prompt': '0', 'completion': '0', 'request': '0.01'}}
        standard = {'id': 'provider/editor', 'pricing': {'prompt': '0', 'completion': '0'}}
        self.assertEqual(openrouter_free_models(model_list(free, free, request_fee, standard)), ['provider/model:free'])

    def test_rejects_empty_and_invalid_documents(self):
        for body in ('{}', model_list(), model_list({'id': 'provider/model:free'}),
                     model_list({'id': 'provider/model:free', 'pricing': {'prompt': 'NaN', 'completion': '0'}})):
            with self.subTest(body=body), self.assertRaises(SourceReadError):
                openrouter_free_models(body)

    def test_context_belongs_only_to_the_matching_free_routing_id(self):
        prices = {'prompt': '0', 'completion': '0'}
        body = model_list({'id':'provider/model:free', 'pricing':prices, 'context_length':32768},
                          {'id':'provider/other:free', 'pricing':prices, 'context_length':'1024'},
                          {'id':'provider/model', 'pricing':prices, 'context_length':999999})
        self.assertEqual(openrouter_free_metadata(body), {'provider/model:free':32768, 'provider/other:free':None})

    @patch('monitor_collector.fetch')
    def test_checks_at_most_daily_and_retains_last_good_list(self, fetch):
        fetch.return_value = (model_list({'id': 'provider/model:free', 'pricing': {'prompt':'0','completion':'0'}}),
                              OPENROUTER_MODELS, '', '')
        first = api_models({}, '2026-12-03T00:00:00+00:00')
        self.assertEqual(first['records'], ['provider/model:free'])
        fetch.assert_called_once_with(OPENROUTER_MODELS, hosts={'openrouter.ai'}, content_types=('application/json',))
        self.assertEqual(api_models(first, '2026-12-03T14:00:00+00:00'), first)
        self.assertEqual(fetch.call_count, 1)
        fetch.side_effect = SourceReadError('HTTP 429 (rate limited)')
        later = api_models(first, '2026-12-04T00:00:00+00:00')
        self.assertEqual(later['lastSuccess'], first['lastSuccess'])
        self.assertEqual(later['records'], first['records'])
        self.assertEqual(later['error'], 'HTTP 429 (rate limited)')
