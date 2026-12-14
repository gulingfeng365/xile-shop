import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSocialProtectionState,
  advanceSocialProtectionMonth,
  socialProtectionSummary,
  validateSocialProtectionState,
  SOCIAL_PROTECTION_SCHEMA
} from './social-protection.mjs';

test('creates a coherent aggregate social protection baseline', () => {
  const state = createSocialProtectionState({ periodKey: '2026-01', population: 244000, laborForce: 145000, employed: 136000, retirees: 30000 });
  assert.equal(state.schema, SOCIAL_PROTECTION_SCHEMA);
  assert.equal(state.national.population, 244000);
  assert.equal(state.national.unemployed, 9000);
  assert.equal(validateSocialProtectionState(state), true);
});

test('settles pension, unemployment, disability and hardship benefits from formal flows', () => {
  const state = createSocialProtectionState({ periodKey: '2026-01', population: 100000, laborForce: 60000, employed: 54000, retirees: 12000 });
  const result = advanceSocialProtectionMonth(state, '2026-02', {
    population: 100000, laborForce: 60000, employed: 54000, unemployed: 6000, retirees: 12000,
    disabled: 2400, hardshipHouseholds: 900, averageWage: 2400,
    healthSpending: 3_000_000, publicSpending: 20_000_000, fiscalTransfer: 8_000_000
  });
  const { national } = result.state;
  assert.ok(national.pensionRecipients > 0);
  assert.ok(national.unemploymentRecipients > 0);
  assert.ok(national.disabilityRecipients > 0);
  assert.ok(national.hardshipRecipients > 0);
  assert.ok(national.benefitPayments > 0);
  assert.equal(national.expenditure, national.benefitPayments + national.administrativeCost + national.healthExpenditure);
  assert.equal(result.receipt.flows.expenditure, national.expenditure);
  assert.equal(validateSocialProtectionState(result.state), true);
});

test('higher unemployment and ageing increase dependency and funding pressure', () => {
  const state = createSocialProtectionState({ periodKey: '2026-01', population: 200000, laborForce: 120000, employed: 114000, retirees: 24000 });
  const normal = advanceSocialProtectionMonth(state, '2026-02', {
    population: 200000, laborForce: 120000, employed: 114000, unemployed: 6000, retirees: 24000,
    averageWage: 2200, publicSpending: 30_000_000, fiscalTransfer: 10_000_000
  }).state;
  const stressed = advanceSocialProtectionMonth(state, '2026-02', {
    population: 200000, laborForce: 120000, employed: 90000, unemployed: 30000, retirees: 40000,
    averageWage: 2200, publicSpending: 30_000_000, fiscalTransfer: 1_000_000
  }).state;
  assert.ok(stressed.national.dependencyRatio > normal.national.dependencyRatio);
  assert.ok(stressed.national.fundingGap > normal.national.fundingGap);
  assert.ok(stressed.national.unemploymentRecipients > normal.national.unemploymentRecipients);
});

test('health spending and access affect pressure and life expectancy gradually', () => {
  const state = createSocialProtectionState({ periodKey: '2026-01', population: 100000, laborForce: 60000, employed: 56000, retirees: 11000 });
  const low = advanceSocialProtectionMonth(state, '2026-02', {
    population: 100000, laborForce: 60000, employed: 56000, unemployed: 4000, retirees: 11000,
    averageWage: 2000, healthSpending: 1_000_000, publicSpending: 20_000_000, healthIndex: 0.55, healthcareAccess: 0.5, lifeExpectancy: 74
  }).state;
  const high = advanceSocialProtectionMonth(state, '2026-02', {
    population: 100000, laborForce: 60000, employed: 56000, unemployed: 4000, retirees: 11000,
    averageWage: 2000, healthSpending: 6_000_000, publicSpending: 20_000_000, healthIndex: 0.9, healthcareAccess: 0.95, lifeExpectancy: 82
  }).state;
  assert.ok(high.national.healthExpenditurePerCapita > low.national.healthExpenditurePerCapita);
  assert.ok(high.national.healthBudgetPressure > low.national.healthBudgetPressure);
  assert.ok(high.national.lifeExpectancy > low.national.lifeExpectancy);
});

test('period replay is idempotent and conflicting inputs are rejected', () => {
  const state = createSocialProtectionState({ periodKey: '2026-01', population: 10000, laborForce: 6000, employed: 5700, retirees: 1200 });
  const input = { population: 10000, laborForce: 6000, employed: 5700, unemployed: 300, retirees: 1200, averageWage: 1800, publicSpending: 2_000_000 };
  const first = advanceSocialProtectionMonth(state, '2026-02', input);
  const replay = advanceSocialProtectionMonth(first.state, '2026-02', input);
  assert.equal(replay.replayed, true);
  assert.deepEqual(socialProtectionSummary(replay.state), socialProtectionSummary(first.state));
  assert.throws(() => advanceSocialProtectionMonth(first.state, '2026-02', { ...input, averageWage: 1801 }), /conflict/);
});
