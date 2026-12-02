import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { calendarEntries, validCalendar, validMonitoring } from '../public/js/monitoring.mjs';

test('bundled monitoring snapshots pass their public contracts', () => {
  for (const key of ['monitoring', 'delivery']) {
    const snapshot = JSON.parse(readFileSync(new URL(`../public/data/${key}.json`, import.meta.url)));
    assert.equal(validMonitoring(snapshot, key), true);
  }
  const record = {id: 'a'.repeat(64), offer: 'example', checked: '2026-12-02T00:00:00Z', outcome: 'accepted', httpStatus: 204};
  const valid = item => validMonitoring({schema: 1, checked: record.checked, records: [item]}, 'delivery');
  assert.equal(valid(record), true);
  assert.equal(valid({...record, outcome: 'failed'}), false);
  assert.equal(valid({...record, httpStatus: null}), false);
  assert.equal(valid({...record, outcome: 'failed', httpStatus: null}), true);
  const calendar = JSON.parse(readFileSync(new URL('../public/data/calendar.json', import.meta.url)));
  assert.equal(validCalendar(calendar), true);
  calendar.records[0].end = '2026-12-01';
  assert.equal(validCalendar(calendar), false);
});

test('calendar rejects missing, invalid and unverified dates', () => {
  const start = '2026-12-02', expiry = '2026-12-31';
  const offer = {title: 'Verified', status: 'Upcoming', source: 'https://example.com/terms', start, expiry};
  const model = {title: 'Dated model', source: 'https://example.com/model', facts: {Release: '2024-09-25'}};
  const rows = calendarEntries([
    offer, {...offer, start: '2026-02-30', expiry: 'Unknown'}, {...offer, status: 'Needs recheck'}
  ], [model, {...model, facts: {Release: 'Unknown'}}], start);
  assert.deepEqual(rows.map(item => [item.date, item.event]), [
    ['2024-09-25', 'Model release'], [start, 'Offer starts'], [expiry, 'Offer expires']
  ]);
});
