import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { accessLabel, offerShareHash, offerSummary, selectOffers } from '../public/js/offers.mjs';
import { claimDays, offerLifecycle, offerStatus, offerVerification } from '../public/js/offer-lifecycle.mjs';
import { lastOfferVerification, validSnapshot } from '../public/js/data.mjs';
import { readRoute } from '../public/js/routes.mjs';

const reviewed = 'Active (reviewed terms)';
const records = [
  {id: 'trial', title: 'Trial A', kind: 'Trial', provider: 'A', expiry: '2026-12-10', state: reviewed},
  {id: 'ended', title: 'Ended Premium', kind: 'Free premium', provider: 'A', expiry: '2026-12-01', state: 'Ended'},
  {id: 'free', title: 'Free Premium', kind: 'Free premium', provider: 'B', expiry: 'Unknown', state: reviewed}
];
const filters = {query: '', provider: 'All providers', category: 'All offers', lifecycle: 'All statuses', sort: 'Free premium first'};
const pick = selections => selectOffers(records, {...filters, ...selections}, new Set(['trial']), item => item.state,
  item => item.id === 'trial').map(item => item.id);

test('Offers composes lifecycle, saved, provider and search filters and puts unknown expiries last', () => {
  assert.deepEqual(pick({}), ['free', 'trial', 'ended']);
  assert.deepEqual(pick({sort: 'Soonest expiry'}), ['ended', 'trial', 'free']);
  assert.deepEqual(pick({lifecycle: 'Expired', category: 'Free premium', provider: 'A'}), ['ended']);
  assert.deepEqual(pick({lifecycle: 'Expiring soon', category: 'Saved', query: 'TRIAL'}), ['trial']);
  assert.deepEqual(pick({lifecycle: 'Active', category: 'Saved', provider: 'B'}), []);
});

test('Offer badges distinguish card requirements from price and preserve unknown terms', () => {
  assert.equal(accessLabel({kind: 'Trial', payment: 'Credit card required'}), 'Card-required trial');
  assert.equal(accessLabel({kind: 'Trial', payment: 'No credit card required'}), 'Trial');
  assert.equal(accessLabel({kind: 'Free premium', price: 'Free', payment: 'Unknown'}), 'Free premium');
  assert.equal(accessLabel({kind: 'Free premium', price: 'Free', payment: 'No credit card required'}), 'Free premium · No card required');
  assert.equal(accessLabel({kind: 'Student/partner', price: 'Free', payment: 'No payment required'}), 'Student / partner benefit');
});

test('Offer IDs are shareable inside the existing Offers route', () => {
  const hash = offerShareHash('reviewed-offer-1');
  assert.equal(hash, '#/offers?offer=reviewed-offer-1');
  assert.deepEqual(readRoute(hash), {page: 'offers', section: null});
  assert.deepEqual(readRoute('#/offers?view=history'), {page: 'offers', section: null});
});

test('published records satisfy the UI schema and filter by confirmed region', () => {
  const data = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url)));
  assert.ok(validSnapshot(data));
  const regions = selectOffers(data.offers, {...filters, region: 'Outside India'}, new Set(), item => item.status, () => false);
  assert.ok(regions.some(item => item.id === 'google-ai-pro-us-student-2026'));
  assert.ok(regions.every(item => item.india === 'Outside India'));
  assert.ok(data.offers.some(item => item.id === 'airtel-adobe-express-2026' && item.claimDeadline !== item.benefitExpiry));
});

test('lifecycle does not promise active access from missing or stale terms', () => {
  const checked = '2026-12-03T15:00:00+00:00';
  const today = checked.slice(0, 10);
  const now = Date.parse(checked);
  const offer = {status: reviewed, expiry: 'Unknown', start: 'Unknown', verifiedAt: checked};
  assert.equal(offerStatus(offer, today, now), 'Unknown');
  assert.equal(offerStatus({...offer, claimDeadline: '2026-12-03'}, today, now), reviewed);
  assert.equal(claimDays({...offer, claimDeadline: '2026-12-03'}, today, now), 0);
  assert.equal(offerStatus({...offer, claimDeadline: '2026-12-03'}, '2026-12-04', now), 'Ended');
  assert.equal(offerStatus({...offer, claimDeadline: '2026-12-31'}, today, now + 4 * 3600000), 'Needs recheck');
  const benefit = {...offer, status: 'Ongoing benefit', availability: 'benefit', benefitExpiry: '2026-12-04T00:00:00+00:00'};
  assert.equal(offerStatus(benefit, today, Date.parse(benefit.benefitExpiry)), 'Ended');
});

test('exact cutoffs use the IST day, while verification remains independent of expiry', () => {
  const checked = '2026-12-04T18:00:00Z';
  const cutoff = '2026-12-04T19:15:00Z';
  const now = Date.parse(cutoff);
  const offer = {availability: 'public', claimDeadline: cutoff, verifiedAt: checked, verification: 'needs-recheck'};
  assert.equal(claimDays(offer, '2026-12-05'), 0);
  assert.equal(offerLifecycle(offer, '2026-12-05', now - 1), reviewed);
  assert.equal(offerStatus(offer, '2026-12-05', now - 1), 'Needs recheck');
  assert.equal(offerStatus(offer, '2026-12-05', now), 'Ended');
  assert.equal(offerVerification(offer, now), 'Needs recheck');
  assert.equal(offerStatus({...offer, verification: 'unverified'}, '2026-12-05', now), 'Unverified');
});

test('Discover, rechecks, History and Saved share the same composable filters', () => {
  const retained = {...records[0], id: 'retained', state: 'Needs recheck'};
  const catalog = [...records, retained];
  const saved = new Set(['ended', 'retained']);
  const select = (view, extra = {}) => selectOffers(catalog, {...filters, view, lifecycle: null, ...extra}, saved,
    item => item.state, item => item.state === reviewed && item.id === 'trial').map(item => item.id);
  assert.deepEqual(select('discover'), ['free', 'trial']);
  assert.deepEqual(select('recheck'), ['retained']);
  assert.deepEqual(select('history'), ['ended']);
  assert.deepEqual(select('discover', {savedOnly: true, provider: 'A'}), ['ended', 'retained']);
  assert.deepEqual(select('recheck', {lifecycle: 'All statuses', query: 'ended premium'}), ['ended']);
  assert.deepEqual(select('discover', {lifecycle: 'Expiring soon', category: 'Trial'}), ['trial']);
});

test('partial and unavailable data distinguish known counts from uncertainty', () => {
  const status = item => item.state;
  const expiring = item => item.state === reviewed && item.id === 'trial';
  const retained = {...records[0], state: 'Needs recheck'};
  assert.equal(offerSummary(records, 'Upcoming', status, expiring, true), 0);
  assert.equal(offerSummary([], 'Active', status, expiring, false), null);
  assert.equal(offerSummary([retained], 'Active', status, expiring, true), null);
  assert.equal(offerSummary([retained, records[0]], 'Active', status, expiring, true), 1);
  assert.equal(offerSummary([retained, records[0]], 'Expiring soon', status, expiring, true), 1);
  assert.equal(offerSummary([retained, records[1]], 'Expired', status, expiring, true), 1);
});

test('publication and offer verification timestamps have independent meanings', () => {
  const data = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url)));
  const latest = '2026-12-04T10:00:00Z';
  assert.equal(lastOfferVerification({offers: [
    {verifiedAt: '2026-12-04T09:00:00Z', verification: 'needs-recheck'},
    {verifiedAt: latest, verification: 'verified'}
  ]}), latest);
  assert.equal(lastOfferVerification({...data, offers: []}), null);
  assert.ok(validSnapshot({...data, publishedAt: data.checked}));
  assert.ok(!validSnapshot({...data, publishedAt: '2026-11-01T00:00:00Z'}));
});
