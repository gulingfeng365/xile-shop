import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCity } from './engine.mjs';
import {
  authorizeConstruction, createPropertyRegistry, endLease, estimateMonthlyRent,
  estimatePropertyValue, leaseProperty, purchaseLand, restorePropertyRegistry,
  serializePropertyRegistry, settlePropertyRegistry, validatePropertyRegistry
} from './property.mjs';

const day = days => days * 86_400_000;

test('creates stable property records from city plots', () => {
  const city = generateCity({ seed: 'property-test' });
  const registry = createPropertyRegistry(city);
  const second = createPropertyRegistry(city);
  assert.deepEqual(registry, second);
  assert.equal(registry.properties.length, city.plots.length);
  assert.equal(validatePropertyRegistry(registry).ok, true);
  assert.match(registry.properties[0].assetRef, /^property:\/\//);
});

test('purchase is idempotent and does not create a balance ledger', () => {
  const city = generateCity({ seed: 'purchase-test' });
  let registry = createPropertyRegistry(city);
  const plot = registry.properties.find(property => property.status === 'available' && property.landUse !== 'park');
  const first = purchaseLand(registry, { requestId: 'purchase-1', plotId: plot.plotId, buyerId: 'player-1', budget: plot.askingPrice, worldMs: 0 });
  registry = first.state;
  const replay = purchaseLand(registry, { requestId: 'purchase-1', plotId: plot.plotId, buyerId: 'other', budget: 1, worldMs: 0 });
  assert.equal(first.accepted, true);
  assert.equal(replay.replayed, true);
  assert.equal(replay.property.ownerId, 'player-1');
  assert.equal(Object.hasOwn(registry, 'ledger'), false);
  assert.equal(Object.hasOwn(registry, 'balances'), false);
});

test('lease and lease end preserve ownership and use explicit rent consideration', () => {
  const city = generateCity({ seed: 'lease-test' });
  let registry = createPropertyRegistry(city);
  const property = registry.properties.find(item => item.status === 'available' && item.landUse !== 'park');
  const leased = leaseProperty(registry, { requestId: 'lease-1', plotId: property.plotId, tenantId: 'tenant-1', budget: property.monthlyRent, durationWorldDays: 90, worldMs: 0 });
  registry = leased.state;
  assert.equal(leased.accepted, true);
  assert.equal(leased.property.status, 'leased');
  const ended = endLease(registry, { requestId: 'lease-end-1', plotId: property.plotId, tenantId: 'tenant-1', worldMs: day(30) });
  assert.equal(ended.accepted, true);
  assert.equal(ended.property.status, 'available');
  assert.equal(estimateMonthlyRent(property.assessedValue, property.landUse) > 0, true);
});

test('construction authorization requires property rights and returns a macro-engine proposal', () => {
  const city = generateCity({ seed: 'build-test' });
  let registry = createPropertyRegistry(city);
  const property = registry.properties.find(item => item.plotId === 'plot-ginkgo-010');
  const denied = authorizeConstruction(registry, city, { requestId: 'build-denied', plotId: property.plotId, developerId: 'player-1', use: 'residential', floors: 6, budget: 10_000_000, worldMs: 0 });
  assert.equal(denied.accepted, false);
  const purchased = purchaseLand(registry, { requestId: 'purchase-build', plotId: property.plotId, buyerId: 'player-1', budget: property.askingPrice, worldMs: 0 });
  registry = purchased.state;
  const allowed = authorizeConstruction(registry, city, { requestId: 'build-1', plotId: property.plotId, developerId: 'player-1', use: 'residential', floors: 6, budget: 10_000_000, worldMs: 0 });
  assert.equal(allowed.accepted, true);
  assert.equal(allowed.proposal.handoff, 'macro-city-engine');
  assert.equal(allowed.state.properties.find(item => item.plotId === property.plotId).status, 'reserved');
  const replay = authorizeConstruction(allowed.state, city, { requestId: 'build-1', plotId: property.plotId, developerId: 'other', use: 'residential', floors: 1, budget: 1, worldMs: 0 });
  assert.equal(replay.replayed, true);
  assert.equal(replay.proposal.proposalId, allowed.proposal.proposalId);
});

test('valuation settlement follows city land value without inventing account data', () => {
  const city = generateCity({ seed: 'valuation-test' });
  let registry = createPropertyRegistry(city);
  const before = registry.properties.find(item => item.plotId === 'plot-ginkgo-010').assessedValue;
  const laterCity = structuredClone(city);
  laterCity.metrics.housingDemand = .95;
  laterCity.plots.find(item => item.plotId === 'plot-ginkgo-010').landValue += 200;
  registry = settlePropertyRegistry(registry, laterCity, day(365)).state;
  const after = registry.properties.find(item => item.plotId === 'plot-ginkgo-010').assessedValue;
  assert.ok(after > before);
  assert.equal(validatePropertyRegistry(registry).ok, true);
  assert.deepEqual(restorePropertyRegistry(serializePropertyRegistry(registry)), registry);
  assert.equal(estimatePropertyValue(laterCity.plots.find(item => item.plotId === 'plot-ginkgo-010'), laterCity), after);
});
