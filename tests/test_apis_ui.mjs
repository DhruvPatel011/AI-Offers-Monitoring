import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apiHref,estimateCost,metadataExamples} from '../public/js/apis.mjs';
import {validCatalog} from '../public/js/catalog.mjs';
import {blankHub,validateHub} from '../public/js/hub-state.mjs';

const data = JSON.parse(readFileSync(new URL('../public/data/apis.json',import.meta.url),'utf8'));

test('API catalog validates evidence, model IDs and bounded metadata examples',() => {
  assert.ok(data.records.length >= 20 && data.records.length <= 30);
  assert.equal(validCatalog(data,'apis'),true);
  const record = {...data.records[0],example:{url:'http://192.168.0.1/v1/models',auth:'none',source:'https://example.test/'}};
  assert.equal(validCatalog({...data,records:[record]},'apis'),false);
  assert.equal(apiHref('openrouter'),'#/apis?api=openrouter');
});

test('calculator accepts whole nonnegative token counts and uses published rates per million',() => {
  const rate = {input:0.75,output:4.5};
  assert.equal(estimateCost(rate,1e6,500000),3);
  assert.equal(estimateCost(rate,0,0),0);
  assert.equal(estimateCost(rate,-1,0),null);
  assert.equal(estimateCost(rate,0,1.2),null);
});

test('examples use environment placeholders and model discovery endpoints',() => {
  const item = data.records.find(record => record.id === 'gemini-api');
  const entries = new Map(metadataExamples(item.example));
  assert.match(entries.get('cURL'), /x-goog-api-key: \$GEMINI_API_KEY/);
  assert.match(entries.get('Python'), /os\.environ\["GEMINI_API_KEY"\]/);
  assert.match(entries.get('JavaScript'), /process\.env\.GEMINI_API_KEY/);
  assert.ok([...entries.values()].every(value => value.includes('/models') && !value.includes('POST')));
});

test('old My Hub backups without API bookmarks remain valid',() => {
  const old = blankHub();
  old.saved.tools = ['chatgpt'];
  delete old.saved.apis;
  assert.deepEqual(validateHub(old).saved.apis,[]);
  assert.deepEqual(validateHub(old).saved.tools,['chatgpt']);
  old.saved.apis = null;
  assert.equal(validateHub(old),null);
});
