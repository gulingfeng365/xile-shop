import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnvironmentState, advanceEnvironmentPeriod, summaryEnvironment, validateState, ENVIRONMENT_EVENT_RECEIPT_WINDOW } from './environment.mjs';

const month = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;

function baseline() {
  return createEnvironmentState({
    worldMs: Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000,
    startPeriod: '2026-01',
    energy: { renewableCapacity: 100, fossilCapacity: 200 },
    resources: { waterStock: 100_000, waterRenewal: 2_000, fuelStock: 10_000, mineralStock: 20_000 },
    environment: { airQualityIndex: 95, waterQualityIndex: 92, biodiversity: 0.8 }
  });
}

const geoInput = (overrides = {}) => ({
  schema: 'xile-geo-resource/1', version: 1, geoVersion: 'XL-GEO-1.0-rc1',
  sourceRevision: 'candidate-natural-resources-r1', eventId: 'geo-resources-2026-01', worldMs: Date.UTC(2026, 0, 1),
  status: 'candidate',
  units: { area: 'km2', waterStock: 'm3', fuelStock: 'tonne', mineralStock: 'tonne', energyCapacity: 'energy-unit/month' },
  districts: { ridge: { resource: '风能' }, valley: { resource: '镁矿' }, lake: { resource: '水能' } },
  quantities: { waterStockM3: 0, waterRenewalM3PerMonth: 0, fuelStockTonnes: 0, fuelRenewalTonnesPerMonth: 0, mineralStockTonnes: 0, mineralRenewalTonnesPerMonth: 0, landKm2: 10, protectedLandKm2: 2, renewableCapacityPerMonth: 0, fossilCapacityPerMonth: 200 },
  ...overrides
});

const lifeInput = (worldMs, capacityTonnesPerMonth = 5) => ({
  schema: 'xile-life-freight/1', version: 1, sourceRevision: 'candidate-life-freight-r1',
  eventId: `life-freight-${worldMs}`, worldMs, status: 'candidate',
  units: { capacity: 'tonne/month', distance: 'km', cost: 'index-points/100 per tonne-km' },
  regions: { ridge: { capacityTonnesPerMonth, routeKm: 20, logisticsCostIndex: 200 } }
});

test('creates a bounded fictional environment state', () => {
  const state = baseline();
  assert.equal(state.schema, 'xile-environment/1');
  assert.equal(state.energy.production, 0);
  assert.ok(state.environment.airQualityIndex <= 200);
  assert.equal(validateState(state), true);
});

test('energy demand, production mix and emissions respond to activity', () => {
  const result = advanceEnvironmentPeriod(baseline(), {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { population: 100_000, economicOutput: 500_000, industrialOutput: 200_000 }
  });
  assert.ok(result.state.energy.consumption > 0);
  assert.ok(result.state.energy.production > 0);
  assert.ok(result.state.energy.emissions > 0);
  assert.ok(result.state.energy.renewableShare >= 0 && result.state.energy.renewableShare <= 1);
});

test('renewable and grid investment changes capacity and reliability', () => {
  const result = advanceEnvironmentPeriod(baseline(), {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { population: 100_000, economicOutput: 500_000, policy: { renewableInvestment: 20_000, gridInvestment: 20_000 } }
  });
  assert.ok(result.state.energy.renewableCapacity > 100);
  assert.ok(result.state.energy.gridReliability > 0);
});

test('water, fuel and minerals close a resource stock-flow balance', () => {
  const before = baseline();
  const result = advanceEnvironmentPeriod(before, {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { population: 100_000, industrialOutput: 300_000 }
  });
  assert.ok(result.state.resources.waterStock < before.resources.waterStock + before.resources.waterRenewal);
  assert.ok(result.state.resources.fuelStock < before.resources.fuelStock);
  assert.ok(result.state.resources.mineralStock < before.resources.mineralStock + before.resources.mineralRenewal);
});

test('explicit disaster shock degrades services and is auditable', () => {
  const result = advanceEnvironmentPeriod(baseline(), {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { population: 100_000, economicOutput: 500_000, disasters: [{ type: 'drought', severity: 0.8 }] }
  });
  assert.equal(result.state.disasters.active[0].type, 'drought');
  assert.equal(result.receipt.disasters[0].severity, 0.8);
  assert.ok(result.state.environment.climateRisk > 0);
});

test('replaying a period is idempotent and conflicting input is rejected', () => {
  const first = advanceEnvironmentPeriod(baseline(), { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 100_000 } });
  const replay = advanceEnvironmentPeriod(first.state, { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 100_000 } });
  assert.equal(replay.replayed, true);
  assert.deepEqual(summaryEnvironment(replay.state), summaryEnvironment(first.state));
  assert.throws(() => advanceEnvironmentPeriod(first.state, { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 200_000 } }), /conflict/);
});

test('deterministic modelled disaster uses the period seed', () => {
  const input = { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 100_000, economicOutput: 500_000, environment: { climateRisk: 0.9 } } };
  const a = advanceEnvironmentPeriod(baseline(), input);
  const b = advanceEnvironmentPeriod(baseline(), input);
  assert.deepEqual(a.state.latest, b.state.latest);
  assert.deepEqual(a.receipt, b.receipt);
});

test('candidate GEO resource tags and explicit quantities seed the isolated environment', () => {
  const state = createEnvironmentState({
    worldMs: Date.UTC(2026, 0, 1), startPeriod: '2026-01', geoInput: geoInput()
  });
  assert.equal(state.resources.waterStock, 0);
  assert.equal(state.resources.fuelStock, 0);
  assert.equal(state.resources.mineralStock, 0);
  assert.equal(state.energy.fossilCapacity, 200);
  assert.deepEqual(state.geoResourceCounts, { '风能': 1, '镁矿': 1, '水能': 1 });
  assert.equal(state.inputSources.geo.status, 'candidate');
  assert.equal(state.units.waterStock, 'm3');
  assert.equal(state.units.routeCost, 'abstract-logistics-cost-unit');
});

test('LIFE outage caps resource deliveries and all energy, water, fuel and mineral flows close', () => {
  const start = createEnvironmentState({
    worldMs: Date.UTC(2026, 0, 1), startPeriod: '2026-01', geoInput: geoInput()
  });
  const worldMs = month(2026, 1);
  const input = {
    periodKey: '2026-02', worldMs, lifeTransport: lifeInput(worldMs),
    drivers: {
      population: 1000, industrialOutput: 1000, energyDemand: 1000, waterDemand: 100,
      resourceImports: { eventId: 'shipment-r1', fuelTonnes: 100, mineralTonnes: 50 },
      disasters: [{ type: 'drought', severity: 0.2, eventId: 'drought-r1' }]
    }
  };
  const first = advanceEnvironmentPeriod(start, input);
  const { state, receipt } = first;
  const flow = state.resources.lastFlows;
  assert.equal(state.resources.freight.capacityTonnesPerMonth, 5);
  assert.equal(state.resources.freight.movedTonnes, 5);
  assert.equal(state.resources.freight.routeCostUnits, 200);
  assert.ok(Math.abs(flow.fuelImports + flow.mineralImports - 5) < 1e-5);
  assert.ok(flow.fuelShortage >= 0);
  assert.ok(flow.mineralShortage > 0);
  assert.ok(flow.waterShortage > 0);
  assert.ok(Math.abs(flow.waterOpeningStock + flow.waterInflow - flow.waterWithdrawal - flow.waterClosingStock) < 1e-5);
  assert.ok(Math.abs(flow.fuelOpeningStock + flow.fuelInflow - flow.fuelUse - flow.fuelClosingStock) < 1e-5);
  assert.ok(Math.abs(flow.mineralOpeningStock + flow.mineralInflow - flow.mineralUse - flow.mineralClosingStock) < 1e-5);
  assert.ok(Math.abs(state.energy.supplied + state.energy.unmetDemand - state.energy.consumption) < 1e-5);
  assert.equal(receipt.disasters[0].eventId, 'drought-r1');

  const replay = advanceEnvironmentPeriod(state, input);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.state, state);
  const nextWorldMs = month(2026, 2);
  const next = advanceEnvironmentPeriod(state, {
    periodKey: '2026-03', worldMs: nextWorldMs, lifeTransport: lifeInput(nextWorldMs),
    drivers: { population: 1000, industrialOutput: 1000, energyDemand: 1000, resourceImports: { eventId: 'shipment-r1', fuelTonnes: 100, mineralTonnes: 50 }, disasters: [{ type: 'drought', severity: 0.2, eventId: 'drought-r1' }] }
  });
  assert.equal(next.state.resources.lastFlows.fuelImports, 0);
  assert.equal(next.state.resources.lastFlows.mineralImports, 0);
  assert.deepEqual(next.receipt.ignoredEventIds.sort(), ['drought-r1', 'shipment-r1']);
  assert.deepEqual(next.receipt.disasters, []);
});

test('environment rejects malformed GEO/LIFE envelopes, units, negative flows and event conflicts', () => {
  assert.throws(() => createEnvironmentState({ geoInput: geoInput({ geoVersion: 'XL-GEO-8.0' }) }), /candidate XL-GEO version/);
  assert.throws(() => createEnvironmentState({ geoInput: geoInput({ quantities: { waterStockM3: -1 } }) }), /valid range/);
  assert.throws(() => createEnvironmentState({ geoInput: geoInput({ units: { area: 'ha' } }) }), /units.area/);
  const before = baseline();
  assert.throws(() => advanceEnvironmentPeriod(before, { periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: -1 } }), /valid range/);
  assert.throws(() => advanceEnvironmentPeriod(before, { periodKey: '2026-02', worldMs: month(2026, 1), lifeTransport: lifeInput(month(2026, 1), -1) }), /valid range/);
  assert.throws(() => advanceEnvironmentPeriod(before, { periodKey: '2026-02', worldMs: month(2026, 1), lifeTransport: { ...lifeInput(month(2026, 1)), worldMs: 0 } }), /worldMs must match/);
  const first = advanceEnvironmentPeriod(before, {
    periodKey: '2026-02', worldMs: month(2026, 1),
    drivers: { resourceImports: { eventId: 'shipment-conflict', fuelTonnes: 10 } }
  });
  assert.throws(() => advanceEnvironmentPeriod(first.state, {
    periodKey: '2026-03', worldMs: month(2026, 2),
    drivers: { resourceImports: { eventId: 'shipment-conflict', fuelTonnes: 11 } }
  }), /conflicts with its receipt/);
});

test('additively upgrades legacy PR17 environment snapshots before continuing', () => {
  const legacy = structuredClone(baseline());
  delete legacy.units;
  delete legacy.inputSources;
  delete legacy.geoResourceCounts;
  delete legacy.eventReceipts;
  delete legacy.eventReceiptWindow;
  delete legacy.energy.routeCostUnits;
  delete legacy.energy.fossilAvailableCapacity;
  delete legacy.resources.lastWaterShortage;
  delete legacy.resources.freight;
  delete legacy.resources.lastFlows;
  assert.equal(validateState(legacy), true);
  assert.equal(summaryEnvironment(legacy).units.waterStock, 'm3');
  const result = advanceEnvironmentPeriod(legacy, {
    periodKey: '2026-02', worldMs: month(2026, 1), drivers: { population: 1000 }
  });
  assert.equal(result.state.eventReceiptWindow, ENVIRONMENT_EVENT_RECEIPT_WINDOW);
  assert.equal(result.state.inputSources.geo, null);
  assert.equal(Object.hasOwn(legacy, 'units'), false);
  assert.equal(validateState(result.state), true);
});

test('event receipts retain a bounded 240-period idempotency window', () => {
  let state = createEnvironmentState({
    worldMs: Date.UTC(2026, 0, 1) - 8 * 60 * 60 * 1000, startPeriod: '2026-01',
    resources: { waterStock: 0, waterRenewal: 0, fuelStock: 0, fuelRenewal: 0, mineralStock: 0, mineralRenewal: 0, landStock: 1, protectedLand: 0 }
  });
  const firstWorldMs = month(2026, 1);
  state = advanceEnvironmentPeriod(state, {
    periodKey: '2026-02', worldMs: firstWorldMs,
    drivers: { resourceImports: { eventId: 'window-event', fuelTonnes: 1 } }
  }).state;
  for (let index = 2; index <= 241; index += 1) {
    const year = 2026 + Math.floor(index / 12);
    const monthIndex = index % 12;
    const periodKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const worldMs = Date.UTC(year, monthIndex, 1) - 8 * 60 * 60 * 1000 - 1;
    state = advanceEnvironmentPeriod(state, { periodKey, worldMs, drivers: {} }).state;
  }
  assert.equal(state.lastPeriodKey, '2046-02');
  assert.equal(Object.hasOwn(state.eventReceipts, 'window-event'), false);
  const nextWorldMs = Date.UTC(2046, 2, 1) - 8 * 60 * 60 * 1000 - 1;
  const next = advanceEnvironmentPeriod(state, {
    periodKey: '2046-03', worldMs: nextWorldMs,
    drivers: { resourceImports: { eventId: 'window-event', fuelTonnes: 1 } }
  });
  assert.equal(next.state.resources.lastFlows.fuelImports, 1);
  assert.equal(next.state.eventReceiptWindow, ENVIRONMENT_EVENT_RECEIPT_WINDOW);
});
