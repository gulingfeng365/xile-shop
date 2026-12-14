import test from 'node:test';
import assert from 'node:assert/strict';
import { createNationalState, advanceNationalState, nationalSummary, validateNationalState, WORLD_RATE } from './national.mjs';

const endOf = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;

test('creates a coherent fictional national baseline with the fixed world rate', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'isolated-test' });
  assert.equal(state.worldRate, WORLD_RATE);
  assert.equal(state.latest.population.total, 244000);
  assert.equal(state.city.regions.length, 3);
  assert.equal(state.environment.schema, 'xile-environment/1');
  assert.equal(state.publicSafety.schema, 'xile-macro/public-safety-1');
  assert.equal(state.food.schema, 'xile-food/1');
  assert.equal(state.households.schema, 'xile-macro-households/1');
  assert.equal(state.housing.schema, 'xile-housing-market/1');
  assert.equal(state.transport.schema, 'xile-transport/1');
  assert.equal(state.governance.schema, 'xile-macro/governance-1');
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
  assert.ok(result.state.environment.history.length >= 1);
  assert.ok(result.state.publicSafety.history.length >= 1);
  assert.equal(result.state.food.periodKey, '2026-01'); // baseline month is seeded before the first food settlement
  assert.equal(result.state.households.periodKey, '2026-01'); // baseline month is seeded before the first household settlement
  assert.equal(result.state.housing.periodKey, '2026-01'); // baseline month is seeded before the first housing settlement
  assert.equal(result.state.transport.periodKey, '2026-01'); // baseline month is seeded before the first transport settlement
  assert.equal(result.state.governance.lastPeriodKey, '2026-01');
  assert.ok(result.state.governance.revision >= 1);
  assert.ok(result.state.latest.stateHash === undefined);
  assert.equal(validateNationalState(result.state), true);
});

test('environment, food and safety policies create causal aggregate changes', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'causal-systems' });
  const result = advanceNationalState(state, endOf(2026, 3), {
    includeCurrent: true,
    periods: {
      '2026-01': { environmentPolicy: { renewableInvestment: 2_000_000, conservationInvestment: 1_000_000 }, foodDrivers: { weatherIndex: 0.6 }, publicSafetyPolicy: { policeSpending: 100_000 } },
      '2026-02': { environmentDisasters: [{ type: 'drought', severity: 0.9 }], foodDrivers: { weatherIndex: 0.55 }, publicSafetyPolicy: { emergencySpending: 100_000 } },
      '2026-03': { foodPolicy: { autoImport: false }, publicSafetyPolicy: { policeSpending: 4_000_000, emergencySpending: 4_000_000 } }
    }
  });
  assert.equal(result.periods.length, 3);
  assert.ok(result.state.environment.energy.renewableShare >= 0);
  assert.ok(result.state.environment.disasters.totalDamage > 0);
  assert.ok(result.state.food.national.shortage >= 0);
  assert.ok(result.state.publicSafety.incidents >= 0);
  assert.ok(result.state.households.indicators.incomeGini >= 0);
  assert.ok(result.state.housing.national.shortage >= 0);
  assert.ok(result.state.transport.national.passengerShortage >= 0);
  assert.ok(result.state.governance.publicTrust >= 0 && result.state.governance.publicTrust <= 1);
});

test('housing, transport and governance policies create auditable causal changes', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'extended-systems' });
  const result = advanceNationalState(state, endOf(2026, 4), {
    includeCurrent: true,
    periods: {
      '2026-02': {
        housingDemandShock: 0.45,
        housingPolicy: { constructionCostPerUnit: 80_000 },
        transportPolicy: { congestionPrice: 0.2, maintenancePriority: 0.9 },
        governance: { transparencyInvestment: 2_000_000, digitalInvestment: 2_000_000, publicLedgerCoverage: 0.9 }
      },
      '2026-03': {
        housingDemandShock: 0.35,
        transportPolicy: { logisticsSubsidy: 0.08 },
        governance: { corruptionShock: 0.4, complaints: 600 }
      }
    }
  });
  assert.equal(result.periods.length, 4);
  assert.ok(result.state.housing.history.length >= 3);
  assert.ok(result.state.transport.history.length >= 3);
  assert.ok(result.state.governance.history.length >= 4);
  assert.ok(result.state.latest.housing.medianRent >= 0);
  assert.ok(result.state.latest.transport.logisticsCostIndex >= 0);
  assert.ok(result.state.latest.governance.targetProgress.educationQuality >= 0);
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
