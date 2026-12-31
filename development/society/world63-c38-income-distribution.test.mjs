import assert from 'node:assert/strict';
import test from 'node:test';
import {
  actualIncomeReadAuthority, affordableRent, calibrateIncomeRanks,
  equivalenceScale, groupOf, initialIncomeForScore, observedHouseholdIncome,
  pickIncomeProjection, summarizeIncomeRows
} from './world63-c38-income-distribution.mjs';

test('household size, income bands and rent use the model scale', () => {
  assert.equal(equivalenceScale(1, 0), 1);
  assert.equal(equivalenceScale(2, 2), 2.1);
  assert.equal(equivalenceScale(0, 2), 1.3);
  assert.equal(groupOf(59, 100), 0);
  assert.equal(groupOf(250, 100), 5);
  assert.equal(affordableRent(528, 2), 316);
});

test('calibrated income is an estimate, never a verified receipt', () => {
  const histogram = new Map(Array.from({length: 1000}, (_, i) => [i, 25000]));
  const {measured, incomes} = calibrateIncomeRanks(histogram);
  assert.equal(measured.people, 25000000);
  assert.ok(Math.abs(measured.gini - .249) < .00001);
  assert.ok(Math.abs(measured.s80s20 - 3.63) < .001);
  const estimate = initialIncomeForScore(10, incomes);
  assert.equal(estimate.writes, 0);
  assert.equal(estimate.actualVerifiedIncome, null);
  assert.equal(estimate.model, true);
  assert.equal(estimate.monthlyEquivalentIncome, incomes.get(10));
  assert.equal(initialIncomeForScore(1000, incomes), null);
});

test('actual income requires authority, a full period and distinct committed receipts', () => {
  const period = {size: 1, scale: 1, periodComplete: true};
  const wage = {id: '1', kind: 'payroll', amount: 12, verified: true, committed: true};
  const tax = {...wage, id: '2', kind: 'income-tax', amount: -2};
  const read = receipts => observedHouseholdIncome({...period, receipts}, actualIncomeReadAuthority);
  assert.equal(observedHouseholdIncome(period, null), null);
  assert.equal(observedHouseholdIncome({size: 1, scale: 1}, actualIncomeReadAuthority), null);
  assert.equal(read([wage, wage]), null);
  assert.equal(read([wage, {...tax, amount: 2}]), null);
  assert.equal(read([{...wage, committed: false}]), null);
  assert.equal(read([{...wage, verified: false}]), null);
  const actual = read([wage, tax]);
  assert.equal(actual.disposableIncome, 10);
  assert.equal(actual.model, false);
  assert.equal(actual.writes, 0);
});

test('aggregate projections reject mismatched counts and incomplete districts', () => {
  const row = {
    households: 2, people: 3, singleHouseholds: 1, multiHouseholds: 1,
    equivalentTotal: 450, householdTotal: 300, rentBudgetTotal: 90,
    groups: Array.from({length: 6}, (_, i) => ({
      households: i === 0 ? 2 : 0, people: i === 0 ? 3 : 0,
      householdTotal: i === 0 ? 300 : 0, rentBudgetTotal: i === 0 ? 90 : 0,
      singleHouseholds: i === 0 ? 1 : 0, multiHouseholds: i === 0 ? 1 : 0
    }))
  };
  assert.equal(summarizeIncomeRows(row).meanPerCapita, 100);
  assert.equal(summarizeIncomeRows(row).meanAffordableRent, 45);
  assert.equal(summarizeIncomeRows({...row, households: 3}), null);
  assert.equal(pickIncomeProjection({
    population: 25000000, households: 13227834, districts: Array(296).fill({}), calibration: {}
  }), null);
});
