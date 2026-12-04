import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalogState, validCatalog } from '../public/js/catalog.mjs';
import { comparableBenchmarks } from '../public/js/model-compare.mjs';
import { searchRank } from '../public/js/command.mjs';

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

test('global search ranks model titles ahead of incidental catalog mentions', () => {
  const llama = catalog('models').records[0];
  const ollama = catalog('tools').records.find(item => item.title === 'Ollama');
  assert.ok(searchRank(llama, 'llama', 'llama') < searchRank(ollama, 'llama', 'llama'));
  assert.ok(searchRank(ollama, 'llama', 'llama') < searchRank({title: 'Tool', provider: 'Example'}, 'llama', 'supports llama'));
  assert.ok(searchRank(ollama, 'ollama', 'ollama') <
    searchRank({title: 'Ollama · v0.40', provider: 'Ollama'}, 'ollama', 'ollama'));
  assert.equal(searchRank(llama, 'missing', 'llama'), Infinity);
});

test('catalogs reject unsafe links, duplicate IDs and invalid dates', () => {
  const tools = catalog('tools');
  assert.equal(validCatalog({...tools, records: [tools.records[0], tools.records[0]]}, 'tools'), false);
  assert.equal(validCatalog({...tools, records: [{...tools.records[0], source: 'javascript:alert(1)'}]}, 'tools'), false);
  assert.equal(validCatalog({...tools, records: [{...tools.records[0], id: 'not a canonical ID'}]}, 'tools'), false);
  const news = catalog('news');
  assert.equal(validCatalog({...news, records: [{...news.records[0], published: '2026-02-30T12:00:00Z'}]}, 'news'), false);
});

test('a hosted news failure identifies the validated bundled snapshot and reads it once', async t => {
  const snapshot = catalog('news');
  const fetch = t.mock.method(globalThis, 'fetch', async url => url.startsWith('https:')
    ? new Response('', {status: 404}) : new Response(JSON.stringify(snapshot)));
  const state = catalogState('news', {repository: 'Owner/Project', branch: 'audit'}, true);
  await state.pending;
  assert.equal(state.origin, 'Bundled snapshot');
  assert.equal(state.error, 'Unavailable');
  assert.equal(state.data.checked, snapshot.checked);
  assert.equal(fetch.mock.calls.filter(call => call.arguments[0] === 'data/news.json').length, 1);
});

test('manual News refresh bypasses the raw cache and keeps the latest valid observation', async t => {
  const snapshot = catalog('news');
  const older = {...snapshot, checked: '2026-11-30T00:00:00Z'};
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(snapshot)));
  const config = {repository: 'Owner/Project', branch: 'force-news'};
  const state = catalogState('news', config);
  await state.pending;
  fetch.mock.mockImplementation(async () => new Response(JSON.stringify(older)));
  catalogState('news', config, true);
  await state.pending;
  assert.equal(state.origin, 'Last loaded snapshot');
  assert.equal(state.data.checked, snapshot.checked);
  assert.ok(fetch.mock.calls.some(call => /news\.json\?t=\d+$/.test(call.arguments[0])));
});
