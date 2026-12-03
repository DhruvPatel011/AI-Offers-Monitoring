import test from 'node:test';
import assert from 'node:assert/strict';
import { accessLabel, offerShareHash, selectOffers } from '../public/js/offers.mjs';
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
