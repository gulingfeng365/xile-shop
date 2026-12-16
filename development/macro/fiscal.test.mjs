import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFiscalState, applyFiscalPeriod, summarizeFiscalState,
  validateFiscalState, FISCAL_CURRENCIES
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

const blankRegion = (regionId, overrides = {}) => ({
  regionId, population: 0, wageBase: 0, corporateProfit: 0, consumption: 0, propertyValue: 0,
  serviceSpending: { education: 0, health: 0, transport: 0, housing: 0, administration: 0 },
  ...overrides
});
const sharkReceipt = (overrides = {}) => ({
  version: 1, sourceRevision: 7, eventId: 'tax-payment-1', requestId: 'bank-request-1',
  worldMs: 100, regionId: 'north', category: 'tax:payroll', payer: 'employer-1', payee: 'treasury',
  amountMinor: 400, currency: '联邦币', status: 'settled', ...overrides
});

test('uses minor-unit SHARK receipts and closes regional budgets with construction investment', () => {
  const state = createFiscalState({ treasuryCash: 10_000, config: {
    taxRates: { payroll: 0, corporate: 0, sales: 0, property: 0 },
    perCapitaSpending: { education: 0, health: 0, transport: 0, housing: 0, administration: 0 },
    benefitRates: { unemployment: 0, pension: 0, disability: 0, hardship: 0 },
    policyVersion: 'shark-tax-budget-v3', treasuryPartyId: 'treasury'
  } });
  const input = {
    periodKey: '2027-06', startWorldMs: 0, worldMs: 30 * 86_400_000,
    policyVersion: 'shark-tax-budget-v3',
    regions: [
      blankRegion('north', { projects: [{ projectId: 'school-1', cost: 1_200 }] }),
      blankRegion('south', { projects: [{ projectId: 'bridge-1', cost: 300 }] })
    ],
    aggregateReceipts: [
      sharkReceipt(),
      sharkReceipt({ eventId: 'construction-payment-1', requestId: 'bank-request-2', regionId: 'north', category: 'expense:public-investment', payer: 'treasury', payee: 'builder', amountMinor: 1_000 }),
      sharkReceipt()
    ]
  };
  const result = applyFiscalPeriod(state, input);
  assert.equal(FISCAL_CURRENCIES.includes(result.receipt.currency), true);
  assert.equal(result.receipt.policyVersion, 'shark-tax-budget-v3');
  assert.equal(result.receipt.revenue, 400);
  assert.equal(result.receipt.expenditure, 2_500);
  assert.equal(result.receipt.balance, -2_100);
  assert.equal(result.receipt.deficit, 2_100);
  assert.equal(result.receipt.debtIssued, 2_100);
  assert.equal(result.receipt.publicInvestment, 2_500);
  assert.equal(result.receipt.aggregateReceiptCount, 2);
  assert.equal(result.receipt.regional.north.revenue, 400);
  assert.equal(result.receipt.regional.north.publicInvestment, 2_200);
  assert.equal(result.receipt.regional.north.debtIssued, 1_800);
  assert.equal(result.receipt.regional.south.publicInvestment, 300);
  assert.equal(result.receipt.regional.south.debtIssued, 300);
  assert.equal(result.receipt.regional.north.netAfterFinancing + result.receipt.regional.south.netAfterFinancing, 0);
  assert.equal(result.state.debtPrincipal, 2_100);
  assert.equal(result.state.regional.north.publicInvestment, 2_200);
  assert.equal(result.state.regional.south.publicInvestment, 300);
  assert.equal(summarizeFiscalState(result.state).regional.north.balance, -1_800);
  assert.equal(summarizeFiscalState(result.state).regional.north.debtPrincipalChange, 1_800);
  assert.equal(validateFiscalState(result.state), true);
});

test('deduplicates receipt events and appends cross-period reversals without changing history', () => {
  const state = createFiscalState({ treasuryCash: 10_000, config: {
    taxRates: { payroll: 0, corporate: 0, sales: 0, property: 0 },
    perCapitaSpending: { education: 0, health: 0, transport: 0, housing: 0, administration: 0 },
    benefitRates: { unemployment: 0, pension: 0, disability: 0, hardship: 0 },
    policyVersion: 'shark-budget-v1', treasuryPartyId: 'treasury'
  } });
  const first = applyFiscalPeriod(state, {
    periodKey: '2027-07', startWorldMs: 0, worldMs: 30 * 86_400_000, policyVersion: 'shark-budget-v1',
    regions: [blankRegion('north')],
    aggregateReceipts: [sharkReceipt({ regionId: 'north', category: 'expense:public-investment', payer: 'treasury', payee: 'builder', amountMinor: 800, eventId: 'build-paid-1' })]
  });
  const ledgerBefore = structuredClone(first.state.ledger);
  const reversal = sharkReceipt({
    eventId: 'build-reversal-1', requestId: 'bank-reversal-1', sourceRevision: 8,
    worldMs: 30 * 86_400_010, regionId: 'north', category: 'expense:public-investment',
    payer: 'builder', payee: 'treasury', amountMinor: 800, reversalOfEventId: 'build-paid-1'
  });
  const second = applyFiscalPeriod(first.state, {
    periodKey: '2027-08', startWorldMs: 30 * 86_400_000, worldMs: 60 * 86_400_000,
    policyVersion: 'shark-budget-v1', regions: [blankRegion('north')], aggregateReceipts: [reversal, reversal]
  });
  assert.equal(second.receipt.aggregateReceiptCount, 1);
  assert.equal(second.receipt.publicInvestment, -800);
  assert.equal(second.state.totals.publicInvestment, 0);
  assert.deepEqual(second.state.ledger.slice(0, ledgerBefore.length), ledgerBefore);
  assert.equal(second.state.ledger.filter(row => row.source === 'shark-receipt:build-paid-1').length, 1);
  assert.equal(second.state.ledger.filter(row => row.source === 'shark-receipt:build-reversal-1').length, 1);
  assert.equal(validateFiscalState(second.state), true);

  const repeated = applyFiscalPeriod(second.state, {
    periodKey: '2027-09', startWorldMs: 60 * 86_400_000, worldMs: 90 * 86_400_000,
    policyVersion: 'shark-budget-v1', regions: [blankRegion('north')], aggregateReceipts: [reversal]
  });
  assert.equal(repeated.receipt.aggregateReceiptCount, 0);
  assert.equal(repeated.state.ledger.filter(row => row.source === 'shark-receipt:build-reversal-1').length, 1);
});

test('rejects negative amounts, major-unit receipt fields, and unknown currencies', () => {
  assert.throws(() => createFiscalState({ currency: 'USD' }), /unsupported game currency/);
  const state = createFiscalState({ config: { policyVersion: 'shark-v1', treasuryPartyId: 'treasury' } });
  const base = { periodKey: '2027-10', startWorldMs: 0, worldMs: 30 * 86_400_000, policyVersion: 'shark-v1', regions: [blankRegion('north')] };
  assert.throws(() => applyFiscalPeriod(state, { ...base, aggregateReceipts: [sharkReceipt({ amountMinor: -1 })] }), /safe integer in range/);
  assert.throws(() => applyFiscalPeriod(state, { ...base, aggregateReceipts: [sharkReceipt({ amount: 1.25 })] }), /amountMinor/);
  assert.throws(() => applyFiscalPeriod(state, { ...base, aggregateReceipts: [sharkReceipt({ currency: 'USD' })] }), /unsupported game currency/);
  assert.throws(() => applyFiscalPeriod(state, { ...base, policyVersion: 'shark-v1', aggregateReceipts: [sharkReceipt({ status: 'failed' })] }), /not settled/);
});
