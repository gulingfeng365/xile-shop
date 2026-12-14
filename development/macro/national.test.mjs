import test from 'node:test';
import assert from 'node:assert/strict';
import { createNationalState, advanceNationalState, nationalSummary, validateNationalState, WORLD_RATE } from './national.mjs';

const endOf = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;

test('creates a coherent fictional national baseline with the fixed world rate', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'isolated-test' });
  assert.equal(state.worldRate, WORLD_RATE);
  assert.equal(state.latest.population.total, 244000);
  assert.equal(state.city.regions.length, 3);
  assert.equal(validateNationalState(state), true);
});

test('advances monthly population, enterprise, fiscal, services and city state', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'isolated-test' });
  const result = advanceNationalState(state, endOf(2026, 1), {
    includeCurrent: true,
    projectsByRegion: { central: [{ projectId: 'school-1', cost: 1000000 }] },
    transactions: [{ eventId: 'isolated-sale-1', kind: 'sale', amount: 250000, industry: 'services', region: 'central' }]
  });
  assert.equal(result.periods.length, 1);
  assert.equal(result.state.lastPeriodKey, '2026-01');
  assert.ok(result.state.population.history.length >= 1);
  assert.ok(result.state.economy.history.length >= 1);
  assert.ok(result.state.fiscal.ledger.length > 0);
  assert.ok(result.state.humanCapital.education.enrollment.primary >= 0);
  assert.ok(result.state.city.history.length >= 1);
  assert.ok(result.state.latest.stateHash === undefined);
  assert.equal(validateNationalState(result.state), true);
});

test('supports offline catch-up and idempotent same-period replay', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'catch-up' });
  const target = endOf(2026, 5);
  const first = advanceNationalState(state, target, { includeCurrent: true });
  assert.equal(first.periods.length, 5);
  const replay = advanceNationalState(first.state, target, { includeCurrent: true });
  assert.equal(replay.periods.length, 0);
  assert.equal(replay.replayed, true);
  assert.deepEqual(nationalSummary(replay.state), nationalSummary(first.state));
});
