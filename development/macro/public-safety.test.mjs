import test from 'node:test';
import assert from 'node:assert/strict';
import { createPublicSafetyState, advancePublicSafety, publicSafetySummary, validatePublicSafetyState } from './public-safety.mjs';

const base = { periodKey: '2026-02', worldMs: 1000, months: 1, population: 240000, unemploymentRate: 0.06,
  inequalityIndex: 0.34, serviceQuality: 0.78, infrastructureCondition: 0.82, climateRisk: 0.22,
  policeSpending: 1200000, emergencySpending: 900000, policeCapacity: 480, emergencyCapacity: 260 };

test('creates a bounded deterministic baseline', () => {
  const state = createPublicSafetyState({ population: 240000 });
  validatePublicSafetyState(state);
  assert.equal(state.schema, 'xile-macro/public-safety-1');
  assert.equal(publicSafetySummary(state).safetyIndex > 0, true);
});

test('unemployment and inequality raise crime pressure while capacity improves response', () => {
  const state = createPublicSafetyState({ population: 240000 });
  const stressed = advancePublicSafety(state, { ...base, unemploymentRate: 0.2, inequalityIndex: 0.8, policeSpending: 200000 }).state;
  const supported = advancePublicSafety(state, { ...base, policeSpending: 4000000, emergencySpending: 4000000, policeCapacity: 900, emergencyCapacity: 700 }).state;
  assert.ok(stressed.crimeRate > supported.crimeRate);
  assert.ok(supported.responseTimeMinutes < stressed.responseTimeMinutes);
  assert.ok(supported.publicTrust > stressed.publicTrust);
});

test('disaster shock increases incidents and lowers resilience', () => {
  const state = createPublicSafetyState({ population: 240000 });
  const calm = advancePublicSafety(state, { ...base, disasterShock: 0 }).state;
  const shock = advancePublicSafety(state, { ...base, disasterShock: 1, infrastructureCondition: 0.35 }).state;
  assert.ok(shock.disasterIncidents > calm.disasterIncidents);
  assert.ok(shock.resilience < calm.resilience);
  assert.ok(shock.safetyIndex < calm.safetyIndex);
});

test('period replay is idempotent and rejects changed inputs', () => {
  const state = createPublicSafetyState({ population: 240000 });
  const first = advancePublicSafety(state, base);
  const replay = advancePublicSafety(first.state, base);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.state, first.state);
  assert.throws(() => advancePublicSafety(first.state, { ...base, policeSpending: base.policeSpending + 1 }), /conflict/);
});
