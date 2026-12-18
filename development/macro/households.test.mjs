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
