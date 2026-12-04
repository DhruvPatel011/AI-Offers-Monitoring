import assert from 'node:assert/strict';
import test from 'node:test';
import { fmt, formatDate, freshestSnapshot, validSnapshot } from '../public/js/data.mjs';
import { settingsPreferenceKey, settingsPreferences } from '../public/js/preferences.mjs';
import { errorBreakdown, summarizeSources } from '../public/js/settings-monitoring.mjs';

const config = {repository: 'Owner/Project', branch: 'main'};
const sample = checked => ({schema: 1, checked, sources: [], offers: []});
const archive = '2026-10-10T08:00:00Z';
const newer = '2026-10-10T09:00:00Z';
const remote = url => url.startsWith('https://');
const ok = data => new Response(JSON.stringify(data));

test('valid fallback keeps the newest observed snapshot and reports failed remote reads', async t => {
  t.mock.method(globalThis, 'fetch', async url => remote(url) ? ok({schema: 2}) : ok(sample(archive)));
  const result = await freshestSnapshot('data.json', config, validSnapshot, sample(newer), true);
  assert.deepEqual(result, {data: sample(newer), origin: 'Last loaded snapshot', cached: true, error: 'Invalid snapshot schema'});
});

test('a newer bundled scan can supersede old remote data and invalid inputs stay unavailable', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async url => ok(sample(remote(url) ? archive : newer)));
  const result = await freshestSnapshot('data.json', config, validSnapshot, null, true);
  assert.equal(result.origin, 'Bundled snapshot');
  assert.equal(result.data.checked, newer);
  assert.match(fetch.mock.calls[0].arguments[0], /\?t=\d+$/);
  fetch.mock.mockImplementation(async () => ok({schema: 2}));
  await assert.rejects(freshestSnapshot('data.json', config, validSnapshot), /Invalid snapshot schema/);
});

test('a published scan rejects duplicate and noncanonical offer IDs', () => {
  const offer = {id: 'fixture-offer', provider: 'Fixture', title: 'Reviewed fixture', kind: 'Trial',
    eligibility: 'Fixture terms', price: 'Unknown', payment: 'Unknown', renewal: 'Unknown', start: 'Unknown',
    expiry: 'Unknown', india: 'Confirmed India', status: 'Upcoming', source: 'https://example.com/terms',
    claim: 'https://example.com/claim'};
  assert.equal(validSnapshot({...sample(archive), offers: [offer]}), true);
  assert.equal(validSnapshot({...sample(archive), offers: [offer, offer]}), false);
  assert.equal(validSnapshot({...sample(archive), offers: [{...offer, id: 'Fixture offer'}]}), false);
});

test('source analytics keep unchecked sources separate and count actual error categories', () => {
  const sources = [
    {provider:'First',last_success:archive}, {provider:'First',last_success:archive,error:'HTTP 403'},
    {provider:'Second'}, {provider:'Second',error:'HTTP 403'}, {provider:'Third',error:'Timeout'}
  ];
  const {totals, groups} = summarizeSources(sources);
  assert.deepEqual(totals, {total:5, Reached:1, Error:3, Unchecked:1});
  assert.deepEqual(groups.map(row => row.total), [2,2,1]);
  assert.deepEqual(errorBreakdown(sources), [['HTTP 403',2],['Timeout',1]]);
});

test('stored settings use safe defaults and can change the displayed time zone', () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const stored = JSON.stringify({locale:'bad',start:'settings',timeZone:'utc',density:'compact',reduceMotion:true});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem: key => key === settingsPreferenceKey ? stored : null}});
  try {
    assert.deepEqual(settingsPreferences(),
      {locale:'en-IN', timeZone:'utc', start:'dashboard', density:'compact', reduceMotion:true, reminders:true, followed:true});
    assert.match(fmt('2026-12-04T21:30:00Z'), /^04\/12\/2026, .+ UTC$/);
  } finally {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('dates use day-first padding and date-only values keep their calendar day', () => {
  assert.equal(formatDate('2026-01-02'), '02/01/2026');
  assert.equal(formatDate('2026-12-04T21:30:00Z'), '05/12/2026');
  assert.equal(fmt('2026-01-02'), '02/01/2026');
  assert.equal(formatDate(null), 'Not available');
});
