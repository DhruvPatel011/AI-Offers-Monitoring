import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validCatalog } from '../public/js/catalog.mjs';
import { relatedOffers, toolHref, toolScore } from '../public/js/tools.mjs';

const catalog = JSON.parse(readFileSync(new URL('../public/data/tools.json', import.meta.url), 'utf8'));
const tool = id => catalog.records.find(item => item.id === id);

test('directory records carry documented sources and remain compatible with schema 1', () => {
  assert.ok(catalog.records.length >= 50 && catalog.records.length <= 100);
  assert.equal(validCatalog(catalog, 'tools'), true);
  for (const item of catalog.records) assert.ok(item.added && item.verified && item.openUrl && item.source);
  const unsafe = {...tool('chatgpt'), openUrl:'javascript:alert(1)'};
  assert.equal(validCatalog({...catalog, records:[unsafe]}, 'tools'), false);
});

test('tool search prioritizes titles and understands capability aliases', () => {
  assert.ok(toolScore(tool('ollama'), 'ollama') < toolScore(tool('chatgpt'), 'ollama'));
  assert.ok(Number.isFinite(toolScore(tool('whisper'), 'transcribe')));
  assert.equal(toolScore(tool('chatgpt'), 'transcribe image'), Infinity);
  assert.equal(toolHref('github-copilot'), '#/tools?tool=github-copilot');
});

test('related offers require a matching product, provider, India availability and active reviewed status', () => {
  const offer = {id:'match',title:'ChatGPT Plus access',provider:'Airtel / OpenAI',india:'Confirmed India',status:'active'};
  const records = [offer, {...offer,id:'another',title:'Codex credit'},
    {...offer,id:'ended',status:'ended'}, {...offer,id:'wrong-provider',provider:'Another company'},
    {...offer,id:'unknown',india:'Unknown'}];
  assert.deepEqual(relatedOffers(tool('chatgpt'), records, record => record.status === 'active'), [offer]);
});
