import test from 'node:test';
import assert from 'node:assert/strict';
import { createHouseholdState, advanceHouseholdMonth, householdSummary, validateHouseholdState } from './households.mjs';

const total = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0);

test('creates five coherent income and wealth cohorts', () => {
  const state = createHouseholdState({ periodKey: '2026-01', population: 100000, households: 36000, laborForce: 62000, employed: 58000, avgWage: 2200, medianRent: 760, transfers: 180000 });
  assert.equal(state.cohorts.length, 5);
  assert.equal(Math.round(state.totals.population), 100000);
  assert.equal(Math.round(state.totals.households), 36000);
  assert.equal(Math.round(total(state.cohorts, 'grossIncome')), Math.round(state.totals.grossIncome));
  assert.ok(state.indicators.incomeGini > 0);
  assert.ok(state.indicators.wealthGini > state.indicators.incomeGini);
  assert.ok(state.indicators.top20IncomeShare > state.indicators.bottom40IncomeShare);
  assert.equal(validateHouseholdState(state), true);
});

test('wage and employment growth raises disposable income while inflation raises housing burden', () => {
  const state = createHouseholdState({ periodKey: '2026-01', population: 10000, households: 3600, laborForce: 6200, employed: 5600, avgWage: 2000, medianRent: 700 });
  const result = advanceHouseholdMonth(state, {
    periodKey: '2026-02', population: 10020, households: 3610, laborForce: 6220, employed: 5700,
    avgWage: 2100, medianRent: 770, cpiIndex: 103, transfers: 10000
  });
  assert.ok(result.state.totals.disposableIncome > state.totals.disposableIncome);
  assert.ok(result.state.indicators.housingBurden > state.indicators.housingBurden);
  assert.equal(result.state.periodKey, '2026-02');
  assert.equal(result.replayed, false);
});

test('education and wage gains create upward mobility and a recession creates downward mobility', () => {
  const state = createHouseholdState({ periodKey: '2026-01', population: 20000, households: 7200, laborForce: 12400, employed: 11600, avgWage: 1800 });
  const growth = advanceHouseholdMonth(state, { periodKey: '2026-02', wageGrowth: 0.08, educationInvestment: 2, employed: 11800, avgWage: 1944 });
  assert.ok(growth.state.mobility.upward > 0);
  assert.ok(growth.state.mobility.flows.some(flow => flow.direction === 'upward'));
  const recession = advanceHouseholdMonth(growth.state, { periodKey: '2026-03', wageGrowth: -0.12, unemploymentShock: 0.2, employed: 10400, avgWage: 1710 });
  assert.ok(recession.state.mobility.downward > 0);
  assert.ok(recession.state.mobility.flows.some(flow => flow.direction === 'downward'));
  assert.ok(recession.state.totals.debt >= growth.state.totals.debt);
});

test('replaying a closed month is deterministic and conflicting inputs are rejected', () => {
  const state = createHouseholdState({ periodKey: '2026-01', population: 5000, households: 1800, employed: 2800, avgWage: 1600 });
  const input = { periodKey: '2026-02', avgWage: 1650, medianRent: 650 };
  const first = advanceHouseholdMonth(state, input);
  const replay = advanceHouseholdMonth(first.state, input);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.state, first.state);
  assert.throws(() => advanceHouseholdMonth(first.state, { ...input, avgWage: 1800 }), /conflict/);
});

test('summary exposes distribution measures without identity data', () => {
  const state = createHouseholdState({ periodKey: '2026-01', population: 1000, households: 360, employed: 560, avgWage: 1200 });
  const summary = householdSummary(state);
  assert.equal(summary.schema, 'xile-macro-households/1');
  assert.equal(summary.periodKey, '2026-01');
  assert.equal('userId' in summary, false);
  assert.equal('playerId' in summary, false);
  assert.ok(summary.povertyRate >= 0 && summary.povertyRate <= 1);
});

test('district household summaries preserve population, income, spending, savings and debt by district', () => {
  const districts = [
    { id: 'D-01', tier: 'district', population: 120, urban: 90, rural: 30, households: 48, laborForce: 75, employed: 60, avgWage: 1_100, medianRent: 450 },
    { id: 'D-02', tier: 'district', population: 80, urban: 20, rural: 60, households: 32, laborForce: 45, employed: 32, avgWage: 900, medianRent: 300 },
  ];
  const state = createHouseholdState({
    periodKey: '2026-01', population: 200, households: 80, laborForce: 120, employed: 92, avgWage: 1_030,
    regions: districts,
  });
  const result = advanceHouseholdMonth(state, {
    periodKey: '2026-02', population: 200, households: 80, laborForce: 120, employed: 92, avgWage: 1_030,
    regions: districts,
  });
  const summary = householdSummary(result.state);
  assert.deepEqual(summary.districts.map(row => row.districtId), ['D-01', 'D-02']);
  assert.equal(total(summary.districts, 'population'), 200);
  assert.equal(total(summary.districts, 'urban') + total(summary.districts, 'rural'), 200);
  for (const key of ['population', 'households', 'laborForce', 'employed', 'grossIncome', 'disposableIncome', 'consumption', 'housingCost', 'savings', 'wealth', 'debt']) {
    assert.ok(Math.abs(total(summary.districts, key) - result.state.totals[key]) < 0.01, `${key} must reconcile to the district rows`);
  }
  for (const row of summary.districts) {
    for (const key of ['population', 'urban', 'rural', 'households', 'grossIncome', 'disposableIncome', 'consumption', 'housingCost', 'savings', 'wealth', 'debt']) {
      assert.ok(row[key] >= 0, `${row.districtId}.${key} must be non-negative`);
    }
  }
  assert.equal(result.state.history.at(-1).snapshot.districts.length, 2);
});

test('zero income and zero households remain valid without negative household expenses', () => {
  const empty = createHouseholdState({ periodKey: '2026-01', population: 0, households: 0, laborForce: 0, employed: 0, avgWage: 0, medianRent: 0 });
  assert.equal(empty.totals.population, 0);
  assert.equal(empty.totals.households, 0);
  assert.equal(empty.totals.consumption, 0);

  const zeroIncome = createHouseholdState({ periodKey: '2026-01', population: 100, households: 40, laborForce: 60, employed: 0, avgWage: 0, medianRent: 700 });
  const result = advanceHouseholdMonth(zeroIncome, {
    periodKey: '2026-02', population: 100, households: 40, laborForce: 60, employed: 0, avgWage: 0, medianRent: 700,
  });
  for (const key of ['grossIncome', 'disposableIncome', 'consumption', 'housingCost', 'wealth', 'debt']) {
    assert.ok(result.state.totals[key] >= 0, `${key} must be non-negative`);
  }
  assert.equal(result.state.totals.consumption, 0);
  assert.equal(result.state.totals.debt, 0);
  assert.ok(Number.isFinite(result.state.totals.housingBurden));
});

test('a household transfer event is applied once across periods and replays unchanged', () => {
  const regions = [{ id: 'D-01', tier: 'district', population: 100, urban: 70, rural: 30, households: 40, laborForce: 60, employed: 40, avgWage: 1_000 }];
  const state = createHouseholdState({ periodKey: '2026-01', population: 100, households: 40, laborForce: 60, employed: 40, avgWage: 1_000 });
  const input = {
    periodKey: '2026-02', population: 100, households: 40, laborForce: 60, employed: 40, avgWage: 1_000,
    regions, events: [{ version: '1', sourceRevision: 'fictional-macro-fixture-1', eventId: 'fiscal-transfer-1',
      periodKey: '2026-02', worldMs: 1_767_000_000_000, kind: 'transfer', districtId: 'D-01', syntheticFixture: true,
      currency: 'fixture-unit', amount: 500 }],
  };
  const first = advanceHouseholdMonth(state, input);
  const replay = advanceHouseholdMonth(first.state, input);
  assert.equal(first.state.totals.transfers, 500);
  assert.equal(first.receipt.appliedEventIds[0], 'fiscal-transfer-1');
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.state, first.state);
  const next = advanceHouseholdMonth(first.state, {
    ...input,
    periodKey: '2026-03',
  });
  assert.equal(next.state.totals.transfers, 0);
  assert.deepEqual(next.receipt.appliedEventIds, []);
});

test('administrative city rows are rejected as household districts', () => {
  assert.throws(() => createHouseholdState({ regions: [{ id: 'CITY-1', tier: 'city', population: 1_000 }] }), /district rows/);
});

test('real household transfer receipts require the configured currency and successful status', () => {
  const state = createHouseholdState({ periodKey: '2026-01', currency: '联邦币', population: 100, households: 40, laborForce: 60, employed: 40, avgWage: 1_000 });
  const base = { version: '1', sourceRevision: 'receipt-fixture', eventId: 'receipt-1', periodKey: '2026-02', worldMs: 1,
    kind: 'transfer', amountMinor: 100, currency: 'other', status: 'success' };
  assert.throws(() => advanceHouseholdMonth(state, { periodKey: '2026-02', events: [base] }), /configured currency/);
  assert.throws(() => advanceHouseholdMonth(state, { periodKey: '2026-02', events: [{ ...base, currency: '联邦币', status: 'pending' }] }), /successful receipt/);
  assert.throws(() => advanceHouseholdMonth(state, { periodKey: '2026-02', events: [{ ...base, currency: '联邦币' }] }), /currency unit is not configured/);
  const configured = createHouseholdState({ periodKey: '2026-01', currency: '联邦币', currencyUnit: 'minor', population: 100, households: 40, laborForce: 60, employed: 40, avgWage: 1_000 });
  const accepted = advanceHouseholdMonth(configured, { periodKey: '2026-02', events: [{ ...base, currency: '联邦币' }] });
  assert.equal(accepted.state.totals.transfers, 100);
});
