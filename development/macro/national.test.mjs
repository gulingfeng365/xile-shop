import test from 'node:test';
import assert from 'node:assert/strict';
import { createNationalState, advanceNationalState, nationalSummary, validateNationalState, upgradeNationalState, WORLD_RATE } from './national.mjs';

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
  assert.equal(state.socialProtection.schema, 'xile-macro/social-protection/1');
  assert.equal(state.credit.schema, 'xile-macro/credit-1');
  assert.equal(state.fiscalRisk.schema, 'xile-macro/fiscal-risk-1');
  assert.equal(state.publicPolicy.schema, 'xile-public-policy/1');
  assert.equal(state.resilience.schema, 'xile-macro/resilience-1');
  assert.equal(state.latest.indicators.districtCount, 3);
  assert.ok(state.latest.indicators.dependencyRatio >= 0);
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
  assert.equal(result.state.socialProtection.periodKey, '2026-01');
  assert.equal(result.state.credit.periodKey, '2026-01');
  assert.equal(result.state.fiscalRisk.lastPeriodKey, '2026-01');
  assert.equal(result.state.publicPolicy.lastPeriodKey, '2026-01');
  assert.equal(result.state.resilience.periodKey, '2026-01');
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
  assert.equal(result.state.latest.indicators.districtCount, 3);
  assert.ok(result.state.latest.indicators.debtToGdp >= 0);
  assert.equal(nationalSummary(result.state).indicators.districtCount, 3);
});

test('financial, social, policy and resilience modules respond to causal shocks', () => {
  const state = createNationalState({ startPeriod: '2026-01', seed: 'risk-systems' });
  const result = advanceNationalState(state, endOf(2026, 4), {
    includeCurrent: true,
    periods: {
      '2026-02': {
        creditPolicy: { baseRateAnnual: 0.12, approvalRate: 0.25 },
        externalTradeShock: 0.75,
        importDiversification: 0.1,
        resilienceDisruptions: [{ sector: 'energy', severity: 0.8, cause: 'isolated test shock' }],
        governance: { corruptionShock: 0.35, publicLedgerCoverage: 0.4 },
        publicPolicy: { policyShock: 0.5, protestPressure: 0.45 },
        socialProtectionPolicy: { pensionReplacementRate: 0.55 }
      },
      '2026-03': {
        creditPolicy: { defaultRateAnnual: 0.2 },
        healthShock: { severity: 0.4, monthsRemaining: 1 },
        reserveReplenishment: 1000,
        publicPolicy: { agenda: [{ id: 'health-recovery', title: '公共卫生恢复', domain: 'health', stage: 'proposed', target: 0.8 }] }
      }
    }
  });
  assert.equal(result.periods.length, 4);
  assert.ok(result.state.credit.history.length >= 3);
  assert.ok(result.state.socialProtection.history.length >= 3);
  assert.ok(result.state.fiscalRisk.history.length >= 4);
  assert.ok(result.state.publicPolicy.history.length >= 4);
  assert.ok(result.state.resilience.history.length >= 3);
  assert.ok(result.state.latest.credit.financialStress >= 0);
  assert.ok(result.state.latest.socialProtection.healthBudgetPressure >= 0);
  assert.ok(result.state.latest.fiscalRisk.overallRisk >= 0);
  assert.ok(result.state.latest.publicPolicy.opinion.approval >= 0);
  assert.ok(result.state.latest.resilience.systemicRisk >= 0);
  assert.equal(validateNationalState(result.state), true);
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

test('upgrades an additive snapshot from an earlier macro revision', () => {
  const current = createNationalState({ startPeriod: '2026-01', seed: 'upgrade-test' });
  const legacy = structuredClone(current);
  for (const key of ['environment', 'publicSafety', 'food', 'households', 'housing', 'transport', 'governance', 'socialProtection', 'credit', 'fiscalRisk', 'publicPolicy', 'resilience']) delete legacy[key];
  legacy.latest = { ...legacy.latest };
  const upgraded = upgradeNationalState(legacy);
  assert.equal(validateNationalState(upgraded), true);
  assert.equal(upgraded.lastPeriodKey, current.lastPeriodKey);
  assert.equal(upgraded.latest.population.total, current.latest.population.total);
});
