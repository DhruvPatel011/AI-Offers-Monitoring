import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validCatalog} from '../public/js/catalog.mjs';
import {modelComparisonExport} from '../public/js/model-compare.mjs';
import {matchesModel,modelHref,modelScore} from '../public/js/models.mjs';

const data=JSON.parse(readFileSync(new URL('../public/data/models.json',import.meta.url),'utf8'));
const model=id=>data.records.find(item=>item.id===id);
const filters={provider:'All providers',variant:'All variants',modality:'All modalities',context:'Any context',
  calling:'Any tool support',category:'All models'};

test('Models catalog keeps hosted and weights records distinct with official evidence',()=>{
  assert.ok(data.records.length>=50&&data.records.length<=100);
  assert.equal(validCatalog(data,'models'),true);
  assert.equal(model('gpt-oss-20b').access,'Downloadable weights');
  assert.equal(model('groq-gpt-oss-20b').access,'Hosted API');
  const apis=JSON.parse(readFileSync(new URL('../public/data/apis.json',import.meta.url),'utf8'));
  for (const route of apis.records.find(item=>item.id==='groq').models) {
    const record=model(route.catalogId);
    assert.equal(record.facts['Model ID'],route.id);
    assert.equal(record.hosting[0].apiId,'groq');
  }
  assert.equal(modelHref('gpt-oss-20b'),'#/models?model=gpt-oss-20b');
  const invalid={...data.records[0],contextTokens:-1};
  assert.equal(validCatalog({...data,records:[invalid]},'models'),false);
});

test('Models filters compose conservative scope, context and capabilities',()=>{
  assert.ok(matchesModel(model('groq-gpt-oss-20b'),{...filters,category:'Free API'}));
  assert.equal(matchesModel(model('gpt-oss-20b'),{...filters,category:'Free API'}),false);
  assert.equal(matchesModel(model('cloudflare-llama-33-70b-fp8'),{...filters,context:'128K+ tokens'}),false);
  assert.ok(matchesModel(model('gemma-3-4b-it'),{...filters,modality:'Image',calling:'Documented tool calling'}));
  assert.equal(modelScore(model('gpt-oss-20b'),'openai/gpt-oss-20b'),0);
});

test('Comparison export retains only compatible evaluator and method results',()=>{
  const gemmas=['gemma-3-4b-pt','gemma-3-12b-pt'].map(model);
  assert.deepEqual(modelComparisonExport(gemmas).comparableBenchmarks[0].results.map(row=>row.score),['59.6','74.5']);
  assert.deepEqual(modelComparisonExport([...gemmas,model('llama-32-1b-instruct')]).comparableBenchmarks,[]);
});
