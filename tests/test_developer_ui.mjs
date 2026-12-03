import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { validCatalog } from '../public/js/catalog.mjs';
import { developerHref, developerRank, developerSections } from '../public/js/developer-data.mjs';

const data = JSON.parse(readFileSync(new URL('../public/data/developer.json', import.meta.url), 'utf8'));

test('Developer resources preserve actionable sections and safe paths', () => {
  assert.equal(validCatalog(data, 'developer'), true);
  assert.deepEqual(new Set(data.records.map(row => row.section)), new Set(Object.keys(developerSections).slice(1)));
  const sample = data.records.find(item => item.id === 'skill-template');
  assert.equal(validCatalog({...data, records:[{...sample, asset:'../config.json'}]}, 'developer'), false);
  assert.equal(validCatalog({...data, records:[{...sample, guides:[{os:'Linux',url:'javascript:alert(1)'}]}]}, 'developer'), false);
  const agent = data.records.find(item => item.id === 'codex-cli');
  assert.equal(developerRank(agent, agent.title), 0);
  assert.ok(Number.isFinite(developerRank(agent, 'OpenAI terminal')));
  assert.equal(developerRank(agent, 'unsourced capability'), Infinity);
  assert.equal(developerHref(agent.id), '#/developer?resource=codex-cli');
});

test('every static Developer download exists and contains reusable content', () => {
  const assets = new Set(data.records.map(row => row.asset).filter(Boolean));
  assert.equal(assets.size, 9);
  for (const asset of assets) {
    const file = readFileSync(new URL('../public/downloads/developer/' + asset, import.meta.url));
    assert.ok(file.length > 200);
    if (asset.endsWith('.zip')) assert.equal(file.subarray(0, 4).toString('hex'), '504b0304');
    else assert.match(file.toString(), /^(?:#|---)/);
  }
});
