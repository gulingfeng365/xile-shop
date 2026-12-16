import test from 'node:test';
import assert from 'node:assert/strict';
import { createFiscalRiskState, advanceFiscalRiskPeriod, fiscalRiskSummary, validateFiscalRiskState, FISCAL_RISK_SCHEMA } from './fiscal-risk.mjs';

const baseInput = (overrides = {}) => ({
  periodKey: '2026-01', worldMs: 1000,
  fiscal: { revenue: 1000000, expenditure: 1100000, interest: 10000, debtPrincipal: 5000000, treasuryCash: 500000, taxRevenue: 900000, transfers: 150000, publicInvestment: 100000 },
  economy: { nominalGdp: 10000000, realGdp: 9800000, growthRate: 0.01, unemploymentRate: 0.07, population: 100000 },
  regions: [
    { id: 'central', population: 60000, revenue: 700000, expenditure: 720000, transferReceived: 0 },
    { id: 'ridge', population: 40000, revenue: 300000, expenditure: 380000, transferReceived: 50000 }
  ],
  ...overrides
});

test('creates a bounded diagnostic state without creating a financial ledger', () => {
  const state = createFiscalRiskState({ periodKey: '2026-01', worldMs: 0 });
  assert.equal(state.schema, FISCAL_RISK_SCHEMA);
  assert.equal(state.revision, 0);
  assert.equal(state.history.length, 0);
  assert.equal(validateFiscalRiskState(state), true);
});

test('computes debt, liquidity, transfer and automatic-stabilizer risks', () => {
  const result = advanceFiscalRiskPeriod(createFiscalRiskState({ periodKey: '2026-01' }), baseInput());
  assert.equal(result.replayed, false);
  assert.equal(result.state.revision, 1);
  assert.ok(result.state.national.debtToGdp > 0);
  assert.ok(result.state.national.cashRunwayMonths > 0);
  assert.ok(result.state.national.transferNeed > 0);
  assert.ok(result.state.national.automaticStabilizerNeed > 0);
  assert.ok(result.state.national.overallRisk >= 0 && result.state.national.overallRisk <= 1);
});

test('budget rules and crisis status respond to debt and liquidity shocks', () => {
  const state = createFiscalRiskState({ periodKey: '2026-01' });
  const result = advanceFiscalRiskPeriod(state, baseInput({
    fiscal: { revenue: 1000, expenditure: 1000000, interest: 500000, debtPrincipal: 20000000, treasuryCash: 0, taxRevenue: 500, transfers: 0, publicInvestment: 0 },
    economy: { nominalGdp: 1000000, realGdp: 700000, growthRate: -0.12, unemploymentRate: 0.3, population: 100000 }
  }));
  assert.equal(result.state.national.status, 'crisis');
  assert.equal(result.state.national.budgetRules.debtRuleBreached, true);
  assert.equal(result.state.national.budgetRules.interestRuleBreached, true);
  assert.equal(result.state.national.budgetRules.reserveRuleBreached, true);
});

test('automatic stabilizers can be disabled without changing formal fiscal state', () => {
  const disabled = advanceFiscalRiskPeriod(createFiscalRiskState({ policy: { autoStabilizers: false } }), baseInput());
  assert.equal(disabled.state.national.automaticStabilizerNeed, 0);
  assert.equal(disabled.state.national.debtPrincipal, 5000000);
  assert.equal(disabled.state.national.treasuryCash, 500000);
});

test('period replay is deterministic and conflicting input is rejected', () => {
  const state = createFiscalRiskState({ periodKey: '2026-01' });
  const first = advanceFiscalRiskPeriod(state, baseInput());
  const replay = advanceFiscalRiskPeriod(first.state, baseInput());
  assert.equal(replay.replayed, true);
  assert.deepEqual(fiscalRiskSummary(replay.state), fiscalRiskSummary(first.state));
  assert.throws(() => advanceFiscalRiskPeriod(first.state, baseInput({ economy: { nominalGdp: 999999, realGdp: 9800000, growthRate: 0.01, unemploymentRate: 0.07, population: 100000 } })), /conflict/);
});

test('regional transfer pressure and history remain bounded over multiple periods', () => {
  let state = createFiscalRiskState({ periodKey: '2026-01' });
  for (let month = 1; month <= 6; month += 1) {
    const key = `2026-${String(month).padStart(2, '0')}`;
    state = advanceFiscalRiskPeriod(state, baseInput({ periodKey: key, worldMs: month * 1000, regions: [{ id: 'r', population: 1000, revenue: 10, expenditure: 1000, transferReceived: 50 }] })).state;
  }
  assert.equal(state.history.length, 6);
  assert.ok(state.national.transferCoverage >= 0 && state.national.transferCoverage <= 1);
  assert.equal(validateFiscalRiskState(state), true);
});

test('binds diagnostics to the SHARK policy and formal currency without creating a ledger', () => {
  const policyVersion = 'shark-budget-v2';
  const input = baseInput({
    policyVersion,
    fiscal: { ...baseInput().fiscal, currency: '联邦币', policyVersion }
  });
  const state = createFiscalRiskState({ periodKey: '2026-01' });
  assert.equal(Object.hasOwn(state, 'ledger'), false);
  const result = advanceFiscalRiskPeriod(state, input);
  assert.equal(result.receipt.policyVersion, policyVersion);
  assert.equal(result.receipt.currency, '联邦币');
  assert.equal(fiscalRiskSummary(result.state).policyVersion, policyVersion);
});

test('rejects unknown currency and negative fiscal money inputs', () => {
  assert.throws(() => createFiscalRiskState({ currency: 'USD' }), /unsupported game currency/);
  const state = createFiscalRiskState({ periodKey: '2026-01' });
  assert.throws(() => advanceFiscalRiskPeriod(state, baseInput({ fiscal: { ...baseInput().fiscal, currency: 'USD' } })), /unsupported game currency/);
  assert.throws(() => advanceFiscalRiskPeriod(state, baseInput({ fiscal: { ...baseInput().fiscal, treasuryCash: -1 } })), /safe integer/);
});
