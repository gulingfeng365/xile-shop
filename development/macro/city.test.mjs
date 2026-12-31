import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCityState,
  advanceCityPeriod,
  nationalSummary,
  regionSummary,
  microSnapshot,
  validateCityState
} from './city.mjs';

test('default city state has aggregate stocks and valid service capacities', () => {
  const state = createCityState({ worldMs: 1_700_000_000_000 });
  assert.equal(state.regions.length, 3);
  assert.equal(validateCityState(state), true);
  const summary = nationalSummary(state);
  assert(summary.population > 0);
  assert(summary.housingUnits >= summary.occupiedHousingUnits);
  assert(summary.schoolCapacity > summary.schoolEnrolled);
  assert(summary.infrastructureCondition > 0 && summary.infrastructureCondition <= 1);
});

test('period settlement is deterministic and idempotent', () => {
  const initial = createCityState({
    worldMs: 1_000,
    regions: [{ id: 'alpha', name: 'Alpha', population: 10_000, housingUnits: 3_800, jobs: 5_000, employed: 4_000,
      facilities: { schools: { capacity: 2_000 }, hospitals: { beds: 100 } },
      utilities: { waterCapacity: 12_000, energyCapacity: 20_000 },
      infrastructure: { roadKm: 25, transitCapacity: 4_000 } }]
  });
  const input = {
    periodKey: 'month:1', worldMs: 2_000, months: 1,
    regions: {
      alpha: {
        flows: { births: 9, deaths: 4, inMigration: 22, outMigration: 5 },
        economy: { gdpGrowthRate: 0.06, employmentRate: 0.72 },
        investment: { housing: 500_000, schools: 200_000, roads: 1_000_000, water: 400_000 }
      }
    }
  };
  const first = advanceCityPeriod(initial, input);
  assert.equal(first.applied, true);
  const second = advanceCityPeriod(first.state, input);
  assert.equal(second.applied, false);
  assert.deepEqual(second.state, first.state);
  assert.deepEqual(second.receipt, first.receipt);
  const row = regionSummary(first.state, 'alpha');
  assert.equal(row.population, 10_000 + 9 + 22 - 4 - 5);
  assert(row.housingUnits > 3_800);
  assert(row.jobs > 5_000);
  assert(first.state.history.length === 1);
});

test('housing, utilities and public-service investments change causal state', () => {
  const base = createCityState({ worldMs: 0, regions: [{ id: 'alpha', population: 5_000, housingUnits: 1_000, jobs: 2_000, employed: 1_800,
    facilities: { schools: { capacity: 200 }, hospitals: { beds: 20 } },
    utilities: { waterCapacity: 4_000, energyCapacity: 4_000 },
    infrastructure: { roadKm: 10, transitCapacity: 500 } }] });
  const noBuild = advanceCityPeriod(base, { periodKey: 'm1', worldMs: 1, regions: { alpha: { flows: { births: 0, deaths: 0, inMigration: 0, outMigration: 0 } } } }).state;
  const build = advanceCityPeriod(base, { periodKey: 'm1', worldMs: 1, regions: { alpha: {
    flows: { births: 0, deaths: 0, inMigration: 0, outMigration: 0 },
    investment: { housing: 2_000_000, schools: 1_000_000, hospitals: 1_000_000, water: 1_000_000, energy: 1_000_000, transit: 1_000_000 }
  } } }).state;
  const a = regionSummary(noBuild, 'alpha');
  const b = regionSummary(build, 'alpha');
  assert(b.housingUnits > a.housingUnits);
  assert(b.school.capacity > a.school.capacity);
  assert(b.hospital.beds > a.hospital.beds);
  assert(b.utilities.waterCapacity > a.utilities.waterCapacity);
  assert(b.infrastructure.transitCapacity > a.infrastructure.transitCapacity);
});

test('micro snapshot exposes only aggregate inputs required by nearby simulation', () => {
  const state = createCityState({ worldMs: 99, regions: [{ id: 'alpha', population: 1_000, housingUnits: 400, jobs: 300, employed: 250,
    facilities: { schools: { capacity: 100 }, hospitals: { beds: 10 } },
    utilities: { waterCapacity: 2_000, energyCapacity: 3_000 },
    infrastructure: { transitCapacity: 500, transitDemand: 300 } }] });
  const view = microSnapshot(state, 'alpha');
  assert.equal(view.schema, 'xile-city-micro-snapshot/1');
  assert.equal(view.worldMs, 99);
  assert.equal(view.regionId, 'alpha');
  assert.equal(typeof view.utilityReliability, 'number');
  assert.equal(microSnapshot(state, 'missing'), null);
});

test('world time and period keys cannot move backward', () => {
  const state = createCityState({ worldMs: 100 });
  assert.throws(() => advanceCityPeriod(state, { periodKey: 'm1', worldMs: 99 }), /monotone/);
  const next = advanceCityPeriod(state, { periodKey: 'm1', worldMs: 101 }).state;
  assert.throws(() => advanceCityPeriod(next, { periodKey: 'm2', worldMs: 100 }), /monotone/);
});
