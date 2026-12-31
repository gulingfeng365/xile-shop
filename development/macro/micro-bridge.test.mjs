import test from 'node:test';
import assert from 'node:assert/strict';
import { createNationalState, advanceNationalState } from './national.mjs';
import { buildMicroBridgeSnapshot, buildMicroBridgeSnapshots, validateMicroBridgeSnapshot, cloneMicroBridgeSnapshot, MICRO_BRIDGE_SCHEMA } from './micro-bridge.mjs';

const endOf = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;

test('builds a deterministic aggregate payload for a city region', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'bridge-test' });
  const view = buildMicroBridgeSnapshot(state, 'central');
  assert.equal(view.schema, MICRO_BRIDGE_SCHEMA);
  assert.equal(view.version, 1);
  assert.equal(view.regionId, 'central');
  assert.equal(view.worldMs, state.lastWorldMs);
  assert.equal(view.periodKey, '2026-01');
  assert(view.population.total > 0);
  assert(view.jobs.total >= view.jobs.filled);
  assert(view.housing.units >= view.housing.occupiedUnits);
  assert(view.education.capacity >= view.education.enrolled);
  assert(view.healthcare.beds >= view.healthcare.occupiedBeds);
  assert(view.traffic.transitCapacity >= 0);
  assert(view.environment.energy.production >= 0);
  assert(view.food.security >= 0 && view.food.security <= 1);
  assert(view.households.incomeGini >= 0 && view.households.incomeGini <= 1);
  assert(view.publicSafety.safetyIndex >= 0 && view.publicSafety.safetyIndex <= 1);
  assert(view.housing.market.shortage >= 0);
  assert(view.logistics.logisticsCostIndex >= 0);
  assert(view.governance.publicTrust >= 0 && view.governance.publicTrust <= 1);
  assert(view.socialProtection.fundingGap >= 0);
  assert(view.credit.financialStress >= 0 && view.credit.financialStress <= 1);
  assert(view.fiscalRisk.overallRisk >= 0 && view.fiscalRisk.overallRisk <= 1);
  assert(view.publicPolicy.approval >= 0 && view.publicPolicy.approval <= 1);
  assert(view.resilience.resilienceIndex >= 0 && view.resilience.resilienceIndex <= 1.4);
  assert(view.occupations.byIndustry.length > 0);
  assert.equal(validateMicroBridgeSnapshot(view), true);
});

test('reflects macro period changes and keeps identity data out of payload', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'bridge-period' });
  const next = advanceNationalState(state, endOf(2026, 1), { includeCurrent: true }).state;
  const before = buildMicroBridgeSnapshot(state, 'central');
  const after = buildMicroBridgeSnapshot(next, 'central');
  assert.equal(after.periodKey, '2026-01');
  assert.equal(after.sourceRevision, next.revision);
  assert.notDeepEqual(after, before);
  assert.equal(Object.hasOwn(after, 'playerId'), false);
  assert.equal(Object.hasOwn(after, 'enterpriseId'), false);
  assert.equal(Object.hasOwn(after, 'accountId'), false);
});

test('returns all regions in stable source order and supports immutable cloning', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'bridge-all' });
  const views = buildMicroBridgeSnapshots(state);
  assert.deepEqual(views.map(view => view.regionId), ['central', 'harbor', 'ridge']);
  const copy = cloneMicroBridgeSnapshot(views[0]);
  copy.jobs.total += 1;
  assert.notEqual(copy.jobs.total, views[0].jobs.total);
  assert.equal(views[0].generatedAtWorldMs, state.lastWorldMs);
});

test('returns null for an unknown region', () => {
  const state = createNationalState({ startPeriod: '2026-01' });
  assert.equal(buildMicroBridgeSnapshot(state, 'unknown'), null);
});
