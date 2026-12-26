import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFiscalState, applyFiscalPeriod, summarizeFiscalState,
  validateFiscalState
} from './fiscal.mjs';

const regions = [{
  regionId: 'north', population: 1000, wageBase: 100_000,
  corporateProfit: 40_000, consumption: 80_000, propertyValue: 1_000_000,
  unemployed: 10, pension: 20, disability: 3, hardship: 2,
  projects: [{ projectId: 'school-1', cost: 20_000 }]
}, {
  regionId: 'south', population: 500, wageBase: 40_000,
  corporateProfit: 10_000, consumption: 30_000, propertyValue: 400_000,
  unemployed: 8, pension: 8, disability: 1, hardship: 4,
  transferPayment: 2_000
}];

test('closes a period from economic and population observations', () => {
  let state = createFiscalState({ treasuryCash: 100_000, debtPrincipal: 50_000 });
  const result = applyFiscalPeriod(state, { periodKey: '2027-01', startWorldMs: 0, worldMs: 30 * 86_400_000, regions });
  state = result.state;
  assert.equal(result.replayed, false);
  assert.ok(result.receipt.revenue > 0);
  assert.ok(result.receipt.expenditure > 0);
  assert.equal(state.revision, 1);
  assert.equal(state.receipts['2027-01'].periodKey, '2027-01');
  assert.equal(validateFiscalState(state), true);
});

test('replaying the same period is idempotent and does not duplicate ledger entries', () => {
  const state = createFiscalState({ treasuryCash: 100_000 });
  const input = { periodKey: '2027-02', worldMs: 60 * 86_400_000, regions };
  const first = applyFiscalPeriod(state, input);
  const count = first.state.ledger.length;
  const replay = applyFiscalPeriod(first.state, input);
  assert.equal(replay.replayed, true);
  assert.equal(replay.state, first.state);
  assert.equal(replay.state.ledger.length, count);
  assert.equal(replay.receipt.treasuryCash, first.receipt.treasuryCash);
});

test('rejects a changed payload under an already committed period key', () => {
  const state = createFiscalState({ treasuryCash: 100_000 });
  const first = applyFiscalPeriod(state, { periodKey: '2027-03', worldMs: 90 * 86_400_000, regions });
  assert.throws(() => applyFiscalPeriod(first.state, {
    periodKey: '2027-03', worldMs: 90 * 86_400_000,
    regions: [{ ...regions[0], wageBase: 999_999 }, regions[1]]
  }), /different input/);
});

test('issues debt for a real deficit and later repays from a surplus', () => {
  let state = createFiscalState({ treasuryCash: 0, debtPrincipal: 0 });
  const deficit = applyFiscalPeriod(state, {
    periodKey: '2027-Q1', worldMs: 90 * 86_400_000,
    regions: [{ regionId: 'r', population: 10_000, wageBase: 0, corporateProfit: 0, consumption: 0, propertyValue: 0,
      serviceSpending: { education: 100_000, health: 100_000, transport: 0, housing: 0, administration: 0 } }]
  });
  assert.ok(deficit.state.debtPrincipal > 0);
  const surplus = applyFiscalPeriod(deficit.state, {
    periodKey: '2027-Q2', worldMs: 180 * 86_400_000,
    regions: [{ regionId: 'r', population: 1, wageBase: 1_000_000, corporateProfit: 0, consumption: 0, propertyValue: 0,
      serviceSpending: { education: 0, health: 0, transport: 0, housing: 0, administration: 0 } }]
  });
  assert.ok(surplus.receipt.debtRepaid > 0);
  assert.ok(surplus.state.debtPrincipal < deficit.state.debtPrincipal);
  validateFiscalState(surplus.state);
});

test('summaries preserve regional ledgers and period count', () => {
  const state = applyFiscalPeriod(createFiscalState({ treasuryCash: 1_000 }), {
    periodKey: '2027-04', worldMs: 120 * 86_400_000, regions
  }).state;
  const summary = summarizeFiscalState(state);
  assert.equal(summary.processedPeriods, 1);
  assert.equal(summary.regional.north.population, 1000);
  assert.equal(summary.currency, '联邦币');
});

test('records a zero-activity period as an auditable no-op receipt', () => {
  const state = createFiscalState();
  const result = applyFiscalPeriod(state, {
    periodKey: '2027-05', worldMs: 150 * 86_400_000,
    regions: [{ regionId: 'quiet', population: 0, wageBase: 0, corporateProfit: 0, consumption: 0, propertyValue: 0,
      serviceSpending: { education: 0, health: 0, transport: 0, housing: 0, administration: 0 } }]
  });
  assert.equal(result.receipt.revenue, 0);
  assert.equal(result.state.ledger.length, 4);
  assert.equal(validateFiscalState(result.state), true);
});
