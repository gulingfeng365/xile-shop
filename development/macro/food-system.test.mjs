import test from 'node:test';
import assert from 'node:assert/strict';
import { createFoodSystem, advanceFoodMonth, foodSummary, validateFoodSystem } from './food-system.mjs';

const base = () => createFoodSystem({
  periodKey: '2026-01',
  regions: [{
    id: 'central', population: 10000, arableLand: 1000, cultivatedLand: 700,
    yieldPerHectare: 4, storageCapacity: 500, inventory: 200, importCapacity: 100,
  }]
});

test('creates a bounded food system with an auditable national summary', () => {
  const state = base();
  assert.equal(state.schema, 'xile-food/1');
  assert.equal(state.national.demand, 0);
  assert.equal(validateFoodSystem(state), true);
});

test('monthly production, storage and demand close the food mass balance', () => {
  const result = advanceFoodMonth(base(), '2026-02', { regions: { central: { weatherIndex: 1 } } });
  const row = result.state.regions.central;
  assert.ok(row.last.production > 0);
  assert.ok(row.last.demand > 0);
  assert.equal(result.state.national.shortage, 0);
  assert.equal(result.state.national.foodSecurity, 1);
  validateFoodSystem(result.state);
});

test('drought reduces production and causes a measurable price and security response', () => {
  const normal = advanceFoodMonth(base(), '2026-02', { regions: { central: { weatherIndex: 1 } } }).state;
  const drought = advanceFoodMonth(base(), '2026-02', { policy: { autoImport: false }, regions: { central: { weatherIndex: 0.15, irrigationIndex: 0.4, fertilizerIndex: 0.8 } } }).state;
  assert.ok(drought.national.production < normal.national.production);
  assert.ok(drought.national.endingInventory < normal.national.endingInventory);
  assert.ok(drought.national.priceIndex > normal.national.priceIndex);
  const secondDrought = advanceFoodMonth(drought, '2026-03', { policy: { autoImport: false }, regions: { central: { weatherIndex: 0.15, irrigationIndex: 0.4, fertilizerIndex: 0.8 } } }).state;
  assert.ok(secondDrought.national.shortage > 0);
  assert.ok(secondDrought.national.foodSecurity < 1);
});

test('imports reduce shortage while exposing import dependency', () => {
  const noTrade = advanceFoodMonth(base(), '2026-02', { policy: { autoImport: false }, regions: { central: { weatherIndex: 0, irrigationIndex: 0 } } }).state;
  const withTrade = advanceFoodMonth(base(), '2026-02', { policy: { autoImport: false }, regions: { central: { weatherIndex: 0, irrigationIndex: 0, imports: 100 } } }).state;
  assert.ok(withTrade.national.shortage < noTrade.national.shortage);
  assert.ok(withTrade.national.importDependency > 0);
});

test('farm investment has a lagged productivity and cultivated-land effect', () => {
  const first = advanceFoodMonth(base(), '2026-02', { regions: { central: { farmInvestment: 2_000_000 } } }).state;
  const second = advanceFoodMonth(first, '2026-03', {}).state;
  assert.equal(first.regions.central.cultivatedLand, 700);
  assert.ok(second.regions.central.cultivatedLand > first.regions.central.cultivatedLand);
  assert.ok(second.regions.central.yieldPerHectare > first.regions.central.yieldPerHectare);
});

test('same period and same input replay without duplicating stock flows', () => {
  const input = { regions: { central: { weatherIndex: 0.8 } } };
  const first = advanceFoodMonth(base(), '2026-02', input);
  const retry = advanceFoodMonth(first.state, '2026-02', input);
  assert.equal(retry.replayed, true);
  assert.deepEqual(retry.state, first.state);
  assert.throws(() => advanceFoodMonth(first.state, '2026-02', { regions: { central: { weatherIndex: 0.7 } } }), /conflicts/);
});

test('summary is a stable aggregate interface', () => {
  const state = advanceFoodMonth(base(), '2026-02', {}).state;
  const summary = foodSummary(state);
  assert.equal(summary.periodKey, '2026-02');
  assert.equal(summary.foodSecurity, 1);
  assert.equal(typeof summary.importDependency, 'number');
});

