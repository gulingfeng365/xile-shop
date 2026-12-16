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

const geoInput = (overrides = {}) => ({
  schema: 'xile-geo-resource/1', version: 1, geoVersion: 'XL-GEO-1.0-rc1',
  sourceRevision: 'candidate-geo-snapshot-r1', eventId: 'geo-static-2026-01', worldMs: 0,
  status: 'candidate', units: { area: 'km2', stock: 'tonne', yield: 'tonne/ha/year' },
  districts: { central: { resource: '风能', crop: '稻米', agricultureAreaKm2: 12, yieldTonnesPerHaYear: 3.5 } },
  ...overrides
});

const lifeInput = (capacityTonnesPerMonth) => ({
  schema: 'xile-life-freight/1', version: 1, sourceRevision: 'life-capacity-candidate-r1',
  eventId: `life-freight-${capacityTonnesPerMonth}`, worldMs: 1, status: 'candidate',
  units: { capacity: 'tonne/month', distance: 'km', cost: 'index-points/100 per tonne-km' },
  regions: { central: { capacityTonnesPerMonth, routeKm: 10, logisticsCostIndex: 200 } }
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

test('candidate GEO agriculture fields set hectares, yield, crop and resource metadata', () => {
  const state = createFoodSystem({
    periodKey: '2026-01', geoInput: geoInput(),
    regions: [{ id: 'central', population: 1000, storageCapacity: 100, inventory: 0, importCapacity: 100 }]
  });
  assert.equal(state.regions.central.arableLand, 1200);
  assert.equal(state.regions.central.cultivatedLand, 840);
  assert.equal(state.regions.central.yieldPerHectare, 3.5);
  assert.equal(state.regions.central.crop, '稻米');
  assert.equal(state.regions.central.resource, '风能');
  assert.equal(state.units.stock, 'tonne');
  assert.equal(state.inputSources.geo.status, 'candidate');
});

test('LIFE monthly freight capacity caps imports and records abstract route cost', () => {
  const state = createFoodSystem({
    periodKey: '2026-01', regions: [{ id: 'central', population: 1000, arableLand: 0, cultivatedLand: 0, yieldPerHectare: 0, storageCapacity: 100, inventory: 0, importCapacity: 100 }]
  });
  const outageInput = { policy: { autoImport: false }, regions: { central: { weatherIndex: 0, imports: 100 } }, lifeTransport: lifeInput(0) };
  const outage = advanceFoodMonth(state, '2026-02', outageInput);
  const row = outage.state.regions.central;
  assert.equal(row.last.imports, 0);
  assert.ok(row.last.shortage > 0);
  assert.equal(row.last.endingInventory, 0);
  assert.equal(outage.state.national.routeCostUnits, 0);
  const replay = advanceFoodMonth(outage.state, '2026-02', outageInput);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.state, outage.state);

  const constrained = advanceFoodMonth(state, '2026-02', {
    policy: { autoImport: false }, regions: { central: { weatherIndex: 0, imports: 100 } }, lifeTransport: lifeInput(5)
  });
  assert.equal(constrained.state.regions.central.last.imports, 5);
  assert.equal(constrained.state.regions.central.last.shortage, 15);
  assert.equal(constrained.state.national.transportedTonnes, 5);
  assert.equal(constrained.state.national.routeCostUnits, 100);
  assert.equal(constrained.state.units.routeCost, 'abstract-logistics-cost-unit');
  const flow = constrained.state.regions.central.last;
  assert.ok(Math.abs(flow.inventoryBefore + flow.production + flow.imports - flow.exports - flow.spoilage - flow.servedDemand - flow.waste - flow.endingInventory) < 1e-5);
});

test('food input rejects invalid candidate versions, units, regions and negative flows', () => {
  assert.throws(() => createFoodSystem({
    geoInput: geoInput({ geoVersion: 'XL-GEO-9.0' }), regions: [{ id: 'central', population: 1 }]
  }), /candidate XL-GEO version/);
  assert.throws(() => createFoodSystem({
    geoInput: geoInput({ units: { area: 'hectare', stock: 'tonne', yield: 'tonne/ha/year' } }), regions: [{ id: 'central', population: 1 }]
  }), /units.area/);
  const state = base();
  assert.throws(() => advanceFoodMonth(state, '2026-02', { regions: { central: { imports: -1 } } }), /valid range/);
  assert.throws(() => advanceFoodMonth(state, '2026-02', { lifeTransport: lifeInput(-1) }), /valid range/);
  assert.throws(() => advanceFoodMonth(state, '2026-02', { lifeTransport: { ...lifeInput(10), regions: { unknown: { capacityTonnesPerMonth: 10, routeKm: 1, logisticsCostIndex: 100 } } } }), /unknown region/);
});

