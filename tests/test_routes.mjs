import test from 'node:test';
import assert from 'node:assert/strict';
import { readRoute, recordHref, routeHref, routeQuery, searchHref, settingsSections } from '../public/js/routes.mjs';

test('original dashboard, offers and settings links still work', () => {
  assert.deepEqual(readRoute('#dashboard'), {page: 'dashboard', section: null});
  assert.deepEqual(readRoute('#offers'), {page: 'offers', section: null});
  assert.deepEqual(readRoute('#settings'), {page: 'settings', section: 'general'});
});

test('legacy monitoring routes open the matching Settings section', () => {
  for (const section of ['sources', 'analytics', 'appearance', 'about']) {
    assert.deepEqual(readRoute(`#${section}`), {page: 'settings', section});
    assert.equal(routeHref(section), `#/settings/${section}`);
  }
  for (const hash of ['#alerts', '#/settings/alerts']) {
    assert.deepEqual(readRoute(hash), {page: 'settings', section: 'alert-delivery'});
  }
  for (const hash of ['#/my-hub/data', '#/my-hub/settings', '#/settings/privacy-data']) {
    assert.deepEqual(readRoute(hash), {page: 'settings', section: 'privacy'});
  }
  assert.equal(routeHref('my-hub', 'data'), '#/settings/privacy');
  for (const section of Object.keys(settingsSections)) {
    assert.deepEqual(readRoute(routeHref('settings', section)), {page: 'settings', section});
  }
});

test('invalid and prototype-like hashes fall back safely', () => {
  assert.deepEqual(readRoute('#/constructor'), {page: 'dashboard', section: null});
  assert.deepEqual(readRoute('#/settings/__proto__'), {page: 'settings', section: 'general'});
});

test('catalog search links preserve titles with punctuation and Unicode', () => {
  const title = 'AI & code / हिंदी #2?';
  const href = searchHref('tools', title);
  assert.equal(routeQuery(href), title);
  assert.deepEqual(readRoute(href), {page: 'tools', section: null});
  assert.equal(routeQuery('#/tools'), '');
});

test('record links use each module’s canonical parameter and preserve IDs', () => {
  for (const [group, field] of Object.entries({offers:'offer', tools:'tool', apis:'api', models:'model', news:'article', developer:'resource'})) {
    const href = recordHref(group, 'same-id');
    assert.deepEqual(readRoute(href), {page: group, section: null});
    assert.equal(new URLSearchParams(href.split('?')[1]).get(field), 'same-id');
  }
});
