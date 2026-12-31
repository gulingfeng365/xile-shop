import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPROVED_TERRITORY_ROWS,
  TERRITORY_APPROVAL_DIGEST,
  TERRITORY_COUNTS,
  createDistrictRegions,
  territoryCounts,
  validateApprovedTerritoryRows,
  aggregateTerritoryMetrics
} from './territories/registry.mjs';
import { createNationalState, advanceNationalState, nationalSummary, validateNationalState } from './national.mjs';

const endOf = (year, month) => Date.UTC(year, month, 1) - 8 * 60 * 60 * 1000 - 1;

/**
 * This is an isolated test fixture. The approved directory contains names and
 * parent relationships only, so production code must receive a separately
 * reviewed baseline for every district. The fixture keeps the current macro
 * baseline total of 244,000 while assigning explicit, non-uniform rows.
 */
function explicitDistrictBaseline() {
  const districts = APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district');
  const weights = districts.map((_, index) => 17 + ((index * 31) % 97));
  const weightTotal = weights.reduce((sum, value) => sum + value, 0);
  let remaining = 244_000;
  return Object.fromEntries(districts.map((district, index) => {
    const population = index === districts.length - 1
      ? remaining
      : Math.max(1, Math.floor(244_000 * weights[index] / weightTotal));
    remaining -= population;
    return [district.id, {
      population,
      housingUnits: Math.max(1, Math.round(population / 2.7)),
      jobs: Math.max(1, Math.round(population * 0.5)),
      employed: Math.max(1, Math.round(population * 0.46)),
      medianRent: 420 + ((index * 17) % 480)
    }];
  }));
}

test('uses the owner-approved 372-node hierarchy without electoral activation', () => {
  assert.deepEqual(territoryCounts(), TERRITORY_COUNTS);
  assert.deepEqual(validateApprovedTerritoryRows(), { ok: true, counts: TERRITORY_COUNTS });
  assert.equal(TERRITORY_APPROVAL_DIGEST, 'ba04700f1aefa96583fc2cca9bd999bd586d1f98f3fb75adfdb7bbbe6e332210');
  assert.equal(APPROVED_TERRITORY_ROWS.length, 372);
  assert.equal(APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district').length, 296);
});

test('requires an explicit baseline for every district and rejects invented rows', () => {
  const baseline = explicitDistrictBaseline();
  assert.equal(Object.keys(baseline).length, 296);
  assert.throws(() => createDistrictRegions({ baseline: {} }), /missing district/);
  assert.throws(() => createDistrictRegions({ baseline: { ...baseline, invented: baseline[Object.keys(baseline)[0]] } }), /unknown district/);
  const regions = createDistrictRegions({ baseline });
  assert.equal(regions.length, 296);
  assert.equal(regions.reduce((sum, row) => sum + row.population, 0), 244_000);
  assert.ok(regions.every(row => row.parentId && row.cityId && row.stateId));
});

test('rolls district indicators to city, state and federal levels exactly once', () => {
  const regions = createDistrictRegions({ baseline: explicitDistrictBaseline() });
  const aggregate = aggregateTerritoryMetrics(regions.map((row, index) => ({
    ...row,
    gdp: row.population * (100 + (index % 13)),
    housingUnits: row.housingUnits,
    jobs: row.jobs,
    employed: row.employed
  })), ['population', 'housingUnits', 'jobs', 'employed', 'gdp']);
  assert.equal(aggregate.length, 76); // federal + 12 states + 63 cities
  const federal = aggregate.find(row => row.id === 'YD');
  assert.equal(federal.population, 244_000);
  assert.equal(federal.housingUnits, regions.reduce((sum, row) => sum + row.housingUnits, 0));
  assert.equal(federal.jobs, regions.reduce((sum, row) => sum + row.jobs, 0));
  assert.equal(federal.employed, regions.reduce((sum, row) => sum + row.employed, 0));
  assert.equal(federal.gdp, regions.reduce((sum, row, index) => sum + row.population * (100 + (index % 13)), 0));
  assert.equal(new Set(aggregate.map(row => row.id)).size, aggregate.length);
  assert.throws(() => aggregateTerritoryMetrics(regions.slice(1), ['population']), /missing district/);
  assert.throws(() => aggregateTerritoryMetrics([...regions, regions[0]], ['population']), /duplicate district/);
});

test('runs all 296 districts for twelve months and preserves population flow closure', () => {
  const regions = createDistrictRegions({ baseline: explicitDistrictBaseline() });
  const initial = createNationalState({ startPeriod: '2026-01', seed: 'district-scale-test', regions });
  assert.equal(initial.city.regions.length, 296);
  assert.equal(nationalSummary(initial).population, 244_000);
  const firstDistrict = regions[0].id;
  const secondDistrict = regions[1].id;
  const result = advanceNationalState(initial, endOf(2026, 12), {
    includeCurrent: true,
    maxPeriods: 12,
    periods: {
      // Net migration drivers deliberately balance across two districts. The
      // population kernel records each district independently and the report
      // must still close at the national total.
      '2026-02': { populationDrivers: {
        [firstDistrict]: { netMigration: 240 },
        [secondDistrict]: { netMigration: -240 }
      } }
    }
  });
  assert.equal(result.periods.length, 12);
  assert.equal(result.state.city.regions.length, 296);
  assert.equal(result.state.history.length, 12);
  assert.equal(validateNationalState(result.state), true);

  let previousPopulation = 244_000;
  for (const history of result.state.history) {
    const report = history.state;
    const regionalPopulation = report.population.regions.reduce((sum, row) => sum + row.population, 0);
    assert.equal(regionalPopulation, report.population.total);
    assert.equal(report.population.total,
      previousPopulation + report.population.births - report.population.deaths
      + report.population.inMigration - report.population.outMigration);
    previousPopulation = report.population.total;
  }
  assert.equal(nationalSummary(result.state).population, previousPopulation);

  const replay = advanceNationalState(result.state, endOf(2026, 12), { includeCurrent: true });
  assert.equal(replay.replayed, true);
  assert.deepEqual(nationalSummary(replay.state), nationalSummary(result.state));
});

test('keeps the 50x world clock unchanged at district scale', () => {
  const regions = createDistrictRegions({ baseline: explicitDistrictBaseline() });
  const state = createNationalState({ startPeriod: '2026-01', seed: 'district-clock-test', regions });
  const result = advanceNationalState(state, endOf(2026, 1), { includeCurrent: true });
  assert.equal(state.worldRate, 50);
  assert.equal(result.state.worldRate, 50);
  assert.equal(result.state.lastPeriodKey, '2026-01');
});
