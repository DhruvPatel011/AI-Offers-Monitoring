import unittest
from datetime import date
from scanner import validate_offer,update_page
from source_reader import valid_url,extract

class ScannerTests(unittest.TestCase):
    def setUp(self):
        self.o=dict(id='sample',provider='Test',title='Sample',kind='Free premium',eligibility='Example',price='0',payment='Unknown',renewal='Unknown',start='2026-01-01',expiry='2026-12-01',claim='https://openai.com/claim',source='https://openai.com/test',evidence='Test evidence for sample offer.',india='Confirmed India')
    def test_host(self):
        self.assertFalse(valid_url('https://openai.com.evil.test/')); self.assertTrue(valid_url('https://openai.com/news/'))
    def test_baseline(self):
        self.assertIsNone(update_page(dict(checked='a'), 'x', {})['changed'])
    def test_change(self):
        a=update_page(dict(checked='a'),'x',{});b=update_page(dict(checked='b'),'y',a);self.assertEqual(b['changed'],'b'); self.assertEqual(update_page(dict(checked='c'),'y',b)['changed'],'b')
    def test_error_keeps_hash(self):
        a=update_page(dict(checked='a'),'x',{});self.assertEqual(update_page(dict(checked='b'),None,a)['digest'],a['digest'])
    def test_review(self):
        a=validate_offer(self.o,self.o['evidence'],date(2026,11,30));self.assertTrue(a);self.assertNotIn('evidence',a);self.assertEqual(a['version'],validate_offer(self.o,self.o['evidence'],date(2026,11,30))['version'])
    def test_missing_evidence(self):self.assertIsNone(validate_offer(self.o,'other text',date(2026,11,30)))
    def test_expired(self):self.assertEqual(validate_offer(self.o,self.o['evidence'],date(2026,12,2))['status'],'Ended')
    def test_india(self):self.o['india']='Unknown';self.assertIsNone(validate_offer(self.o,self.o['evidence'],date(2026,11,30)))
if __name__=='__main__':unittest.main()
