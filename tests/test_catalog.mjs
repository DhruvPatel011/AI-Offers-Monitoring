import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validCatalog } from '../public/js/catalog.mjs';
import { comparableBenchmarks } from '../public/js/model-compare.mjs';

function catalog(name) {
  return JSON.parse(readFileSync(new URL(`../public/data/${name}.json`, import.meta.url), 'utf8'));
}

test('bundled discovery catalogs conform to their public format', () => {
  for (const name of ['tools', 'apis', 'news', 'models', 'developer']) {
    const snapshot = catalog(name);
    assert.equal(validCatalog(snapshot, name), true, name);
    assert.ok(snapshot.records.length > 0, name);
  }
});

test('model comparison only includes benchmarks with matching evaluation methods', () => {
  const [small, medium, hosted] = catalog('models').records;
  assert.deepEqual(comparableBenchmarks([small, medium])[0].map(item => item.score), ['49.3', '63.4']);
  assert.deepEqual(comparableBenchmarks([small, medium, hosted]), []);
  const changed = {...medium, benchmarks: [{...medium.benchmarks[0], evaluator: 'Different evaluator'}]};
  assert.deepEqual(comparableBenchmarks([small, changed]), []);
});

test('catalogs reject unsafe links, duplicate IDs and invalid dates', () => {
  const tools = catalog('tools');
  assert.equal(validCatalog({...tools, records: [tools.records[0], tools.records[0]]}, 'tools'), false);
  assert.equal(validCatalog({...tools, records: [{...tools.records[0], source: 'javascript:alert(1)'}]}, 'tools'), false);
  const news = catalog('news');
  assert.equal(validCatalog({...news, records: [{...news.records[0], published: '2026-02-30T12:00:00Z'}]}, 'news'), false);
});
