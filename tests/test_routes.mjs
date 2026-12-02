import test from 'node:test';
import assert from 'node:assert/strict';
import { readRoute, routeHref, settingsSections } from '../public/js/routes.mjs';

test('original dashboard, offers and settings links still work', () => {
  assert.deepEqual(readRoute('#dashboard'), {page: 'dashboard', section: null});
  assert.deepEqual(readRoute('#offers'), {page: 'offers', section: null});
  assert.deepEqual(readRoute('#settings'), {page: 'settings', section: 'appearance'});
});

test('legacy monitoring routes open the matching Settings section', () => {
  for (const section of ['sources', 'analytics', 'alerts']) {
    assert.deepEqual(readRoute(`#${section}`), {page: 'settings', section});
    assert.equal(routeHref(section), `#/settings/${section}`);
  }
  for (const section of Object.keys(settingsSections)) {
    assert.deepEqual(readRoute(routeHref('settings', section)), {page: 'settings', section});
  }
});

test('invalid and prototype-like hashes fall back safely', () => {
  assert.deepEqual(readRoute('#/constructor'), {page: 'dashboard', section: null});
  assert.deepEqual(readRoute('#/settings/__proto__'), {page: 'settings', section: 'appearance'});
});
