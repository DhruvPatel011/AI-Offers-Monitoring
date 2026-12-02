import test from 'node:test';
import assert from 'node:assert/strict';
import { blankHub, calendarText, loadHub, nextRenewal, parseCalendar, storeHub, toggleBookmark, validateHub } from '../public/js/hub-state.mjs';

test('monthly and yearly renewals retain the original calendar day', () => {
  assert.equal(nextRenewal({date: '2026-01-31', cycle: 'Monthly'}, '2026-02-01'), '2026-02-28');
  assert.equal(nextRenewal({date: '2026-01-31', cycle: 'Monthly'}, '2026-03-01'), '2026-03-31');
  assert.equal(nextRenewal({date: '2024-02-29', cycle: 'Yearly'}, '2027-03-01'), '2028-02-29');
  assert.equal(nextRenewal({date: '2026-11-29', cycle: 'Weekly'}, '2026-12-02'), '2026-12-06');
  assert.equal(nextRenewal({date: '2026-11-29', cycle: 'One-time'}, '2026-12-02'), null);
});

test('backups reject invalid dates and exclude fields outside the private schema', () => {
  const draft = blankHub();
  draft.subscriptions = [{id:'p', name:'Plan', cycle:'Monthly', currency:'INR', amount:49, date:'2026-02-30'}];
  assert.equal(validateHub(draft), null);
  draft.subscriptions[0].date = '2026-12-05';
  draft.subscriptions[0].extra = 'not part of the backup schema';
  assert.equal(Object.hasOwn(validateHub(draft).subscriptions[0], 'extra'), false);
  draft.subscriptions.push(draft.subscriptions[0]);
  assert.equal(validateHub(draft), null);
});

test('all-day export and import handle escaped values and folded UTF-8', () => {
  const name = 'योजना, नवीनीकरण; पथ \\ परीक्षण';
  const text = calendarText([{id:'test', name, date:'2026-12-05'}], new Date('2026-12-02T00:00:00Z'));
  assert.match(text, /DTSTART;VALUE=DATE:20261205/);
  assert.ok(text.split('\r\n').every(line => Buffer.byteLength(line, 'utf8') <= 75));
  assert.deepEqual(parseCalendar(text), [{name, date:'2026-12-05'}]);
  assert.equal(parseCalendar('invalid'), null);
});

test('the hub retains legacy saved IDs and clears them after a successful replacement', () => {
  const values = new Map([['aow-saved-offers', '["trial-one"]']]);
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  }});
  assert.deepEqual(loadHub().saved.offers, ['trial-one']);
  assert.equal(toggleBookmark('tools', 'tool-one'), true);
  assert.deepEqual(loadHub().saved.offers, ['trial-one']);
  assert.equal(values.has('aow-saved-offers'), false);
  assert.equal(storeHub(blankHub()), true);
  assert.deepEqual(loadHub().saved.tools, []);
});
