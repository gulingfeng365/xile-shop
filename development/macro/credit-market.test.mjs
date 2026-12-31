import test from 'node:test';
import assert from 'node:assert/strict';
import { createCreditMarket, advanceCreditMonth, creditSummary, validateCreditMarket, CREDIT_SCHEMA } from './credit-market.mjs';

function market(seed = 0) {
  return createCreditMarket({
    currency: '联邦币',
    regions: [{ id: 'central', name: '中央区', population: 100000, deposits: 10000000, loanPrincipal: 4000000, collateralValue: 12000000, income: 24000000, output: 50000000 }],
    policy: { baseRateAnnual: 0.04, lendingSpread: 0.03 }
  });
}

test('creates a coherent aggregate credit market in the formal currency', () => {
  const state = market();
  assert.equal(state.schema, CREDIT_SCHEMA);
  assert.equal(state.currency, '联邦币');
  assert.equal(state.national.deposits, 10000000);
  assert.equal(state.national.loanPrincipal, 4000000);
  assert.equal(validateCreditMarket(state), true);
  assert.equal(creditSummary(state).schema, CREDIT_SCHEMA);
});

test('credit demand, repayments and interest are derived from aggregate activity', () => {
  const result = advanceCreditMonth(market(), '2026-02', { regions: { central: {
    income: 28000000, output: 58000000, households: 36000, avgWage: 3200,
    employmentRate: 0.96, propertyValue: 14000000, savingRate: 0.15
  } } });
  assert.ok(result.state.national.creditDemand > 0);
  assert.ok(result.state.national.newLoans >= 0);
  assert.ok(result.state.national.repayments >= 0);
  assert.ok(result.state.national.interestIncome >= 0);
  assert.ok(result.state.national.debtServiceRatio >= 0);
  assert.equal(result.receipt.replayed, false);
  assert.equal(validateCreditMarket(result.state), true);
});

test('unemployment and stress increase defaults and financial stress', () => {
  const healthy = advanceCreditMonth(market(), '2026-02', { regions: { central: { employmentRate: 0.98, financialStress: 0 } } }).state;
  const stressed = advanceCreditMonth(market(), '2026-02', { regions: { central: { employmentRate: 0.55, financialStress: 0.9, defaultRateAnnual: 0.2 } } }).state;
  assert.ok(stressed.national.defaults > healthy.national.defaults);
  assert.ok(stressed.national.nonPerformingLoans >= healthy.national.nonPerformingLoans);
  assert.ok(stressed.national.financialStress >= healthy.national.financialStress);
});

test('reserve and collateral limits constrain new lending', () => {
  const lowCollateral = advanceCreditMonth(market(), '2026-02', { regions: { central: {
    creditDemand: 100000000, propertyValue: 1000000, newLoans: 100000000
  } } }).state;
  assert.ok(lowCollateral.national.newLoans <= 1000000 * lowCollateral.policy.maxLoanToValue);
  assert.ok(lowCollateral.national.creditGap > 0);
  assert.ok(lowCollateral.national.liquidityBuffer >= -lowCollateral.national.deposits * lowCollateral.policy.reserveRequirement - 1);
});

test('loan buckets remain consistent when repayments exceed performing loans', () => {
  const state = createCreditMarket({
    regions: [{ id: 'central', population: 1000, deposits: 100000, loanPrincipal: 100000, performingLoans: 10000, nonPerformingLoans: 90000, collateralValue: 200000 }]
  });
  const next = advanceCreditMonth(state, '2026-02', { regions: { central: { repayments: 50000, newLoans: 0, creditDemand: 0 } } }).state;
  assert.ok(next.regions.central.performingLoans + next.regions.central.nonPerformingLoans <= next.regions.central.loanPrincipal + 1e-6);
  assert.equal(validateCreditMarket(next), true);
});

test('large loan balances tolerate only floating-point rounding noise', () => {
  const loanPrincipal = 20_700_000_188.37;
  const nonPerformingLoans = 476_100_004.33251;
  const performingLoans = loanPrincipal - nonPerformingLoans;
  const state = createCreditMarket({
    regions: [{ id: 'large', population: 25_000_000, deposits: 200_000_000_000,
      loanPrincipal, performingLoans, nonPerformingLoans, collateralValue: 300_000_000_000 }]
  });
  assert.equal(validateCreditMarket(state), true);
  assert.throws(() => createCreditMarket({
    regions: [{ id: 'overstated', population: 25_000_000, deposits: 200_000_000_000,
      loanPrincipal, performingLoans: performingLoans + 0.01, nonPerformingLoans, collateralValue: 300_000_000_000 }]
  }), /credit loan buckets exceed principal/);
});

test('same period replay is idempotent and changed input is rejected', () => {
  const first = advanceCreditMonth(market(), '2026-02', { regions: { central: { output: 52000000 } } });
  const replay = advanceCreditMonth(first.state, '2026-02', { regions: { central: { output: 52000000 } } });
  assert.equal(replay.replayed, true);
  assert.deepEqual(creditSummary(replay.state), creditSummary(first.state));
  assert.throws(() => advanceCreditMonth(first.state, '2026-02', { regions: { central: { output: 53000000 } } }), /conflict/);
});

test('identical aggregate inputs produce identical financial states', () => {
  const input = { policy: { baseRateAnnual: 0.05 }, regions: { central: { output: 55000000, employmentRate: 0.9, savingRate: 0.11 } } };
  const a = advanceCreditMonth(market(), '2026-02', input).state;
  const b = advanceCreditMonth(market(), '2026-02', input).state;
  assert.deepEqual(a, b);
});

test('currency identity is preserved and no user identity is stored', () => {
  const state = advanceCreditMonth(market(), '2026-02', { regions: { central: { userId: 'player-1', accountId: 'acct-1' } } }).state;
  assert.equal(state.currency, '联邦币');
  assert.equal(Object.hasOwn(state.regions.central, 'userId'), false);
  assert.equal(Object.hasOwn(state.regions.central, 'accountId'), false);
});

test('deposit withdrawals are recorded as signed aggregate flows', () => {
  const state = createCreditMarket({
    regions: [{ id: 'central', population: 1000, deposits: 100000, loanPrincipal: 10000, collateralValue: 200000 }]
  });
  const next = advanceCreditMonth(state, '2026-02', { regions: { central: { withdrawals: 5000, savingRate: 0 } } }).state;
  assert.ok(next.regions.central.last.depositsInflow < 0);
  assert.ok(next.regions.central.deposits < state.regions.central.deposits);
  assert.equal(validateCreditMarket(next), true);
});
