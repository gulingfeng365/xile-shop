import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPROVED_TERRITORY_ROWS } from './territories/registry.mjs';
import { createApprovedTerritoryNationalState } from './territories/national-adapter.mjs';
import { buildCandidateDemandFixture, buildCandidateDistrictPopulationInput, CANDIDATE_DEMAND_FIXTURE_SCHEMA } from './district-input.mjs';
import {
  advancePopulation,
  applyPopulationMigrationEvents,
  assertPopulationInvariant,
  createPopulationStateFromDistrictInput,
  POPULATION_MIGRATION_EVENT_VERSION,
  populationSummary
} from './population.mjs';

const candidate = buildCandidateDistrictPopulationInput();
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);

test('creates the complete candidate GEO district queue and conserves every population tier', () => {
  assert.equal(candidate.status, 'candidate');
  assert.equal(candidate.productionApproved, false);
  assert.equal(candidate.hierarchy.length, 372);
  assert.equal(candidate.districts.length, 296);
  assert.deepEqual(candidate.summary, {
    territories: 372,
    states: 12,
    cities: 63,
    districts: 296,
    population: 25_000_000,
    urban: 19_289_129,
    rural: 5_710_871,
    main: 14_384_674,
    satellite: 1_463_279,
    town: 3_441_176,
    village: 4_226_941,
    hamlet: 994_232,
    dispersed: 489_698,
    migration: { inMigration: 0, outMigration: 0, netMigration: 0 }
  });
  for (const row of candidate.hierarchy) {
    assert.equal(row.population, row.urban + row.rural, row.id);
    assert.equal(row.urban, row.main + row.satellite + row.town, row.id);
    assert.equal(row.rural, row.village + row.hamlet + row.dispersed, row.id);
  }
  for (const tier of ['federal', 'state', 'city']) {
    for (const parent of candidate.hierarchy.filter(row => row.tier === tier)) {
      const children = candidate.hierarchy.filter(row => row.parentId === parent.id);
      assert(children.length > 0, parent.id);
      for (const key of ['population', 'urban', 'rural', 'main', 'satellite', 'town', 'village', 'hamlet', 'dispersed']) {
        assert.equal(sum(children, key), parent[key], `${parent.id}.${key}`);
      }
    }
  }
  assert.deepEqual(candidate.districts.map(row => row.id), APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district').map(row => row.id));
  assert.equal(sum(candidate.districts, 'population'), 25_000_000);
  const capital = candidate.hierarchy.find(row => row.id === 'YD-XL-XLC');
  assert.equal(capital.population, 3_000_000); // administrative city total
  assert.equal(capital.urban, 2_700_000);
  assert.equal(capital.rural, 300_000);
  assert.equal(capital.main, 2_160_000);
});

test('emits the R2 candidate Demand fixture with explicit units and unknown rural household counts', () => {
  const fixture = buildCandidateDemandFixture();
  assert.equal(fixture.schema, CANDIDATE_DEMAND_FIXTURE_SCHEMA);
  assert.equal(fixture.version, 1);
  assert.equal(fixture.sourceRevision, 'XL-GEO-1.0-rc1');
  assert.equal(fixture.period, '2026-01');
  assert.equal(fixture.status, 'candidate');
  assert.equal(fixture.productionApproved, false);
  assert.equal(fixture.districts.length, 296);
  assert.deepEqual(fixture.fieldUnits, {
    residents: 'persons', urban: 'persons', rural: 'persons', core: 'persons',
    jobs: 'positions', units: 'dwelling-units', ruralHouseholds: 'households'
  });
  assert.equal(fixture.summary.residents, 25_000_000);
  assert.equal(fixture.summary.residents, fixture.summary.urban + fixture.summary.rural);
  assert.equal(fixture.summary.ruralHouseholds, null);
  assert.equal(fixture.summary.ruralHouseholdsStatus, 'unknown');
  assert.equal(fixture.sources.ruralHouseholds, null);
  const original = candidate.districts.find(row => row.id === 'YD-XL-XLC-YX');
  const demand = fixture.districts.find(row => row.districtId === original.id);
  assert.equal(demand.residents, original.population);
  assert.equal(demand.urban, original.urban);
  assert.equal(demand.rural, original.rural);
  assert.equal(demand.core, original.main);
  assert.equal(demand.units, original.housingUnits);
  assert.equal(demand.ruralHouseholds, null);
  assert.equal(demand.ruralHouseholdsStatus, 'unknown');
  assert.equal(demand.baselineStatus, 'candidate');
  assert.equal(Object.hasOwn(demand, 'voters'), false);
  for (const row of fixture.districts) {
    assert.equal(row.residents, row.urban + row.rural, row.districtId);
    assert.equal(row.ruralHouseholds, null, row.districtId);
  }

  const populationRows = JSON.parse(readFileSync(new URL('../../design/world/population.json', import.meta.url), 'utf8'));
  const voterProbe = populationRows.find(row => row.tier === 'district');
  voterProbe.voterCount = 1;
  const withVoterMetadata = buildCandidateDemandFixture({ population: populationRows });
  const voterProbeDemand = withVoterMetadata.districts.find(row => row.districtId === voterProbe.id);
  assert.equal(voterProbeDemand.residents, voterProbe.population);
  assert.equal(voterProbeDemand.ruralHouseholds, null);
});

test('rejects a malformed period for the candidate Demand fixture', () => {
  assert.throws(() => buildCandidateDemandFixture({}, { period: '2026-13' }), /YYYY-MM/);
});

test('rejects duplicate district source rows and duplicate district queue entries', () => {
  const populationRows = JSON.parse(readFileSync(new URL('../../design/world/population.json', import.meta.url), 'utf8'));
  const duplicate = structuredClone(populationRows);
  duplicate[duplicate.length - 1] = { ...duplicate[3] };
  assert.throws(() => buildCandidateDistrictPopulationInput({ population: duplicate }), /duplicate district/);

  const queue = structuredClone(candidate);
  queue.districts[1] = { ...queue.districts[0] };
  assert.throws(() => createPopulationStateFromDistrictInput(queue), /duplicate district/);
});

test('candidate district baseline initializes the national territory adapter for isolated simulation', () => {
  const state = createApprovedTerritoryNationalState({
    startPeriod: '2026-01',
    seed: 'isolated-geo-candidate',
    baseline: candidate.districts
  });
  assert.equal(state.city.regions.length, 296);
  assert.equal(sum(state.city.regions, 'population'), 25_000_000);
  assert(candidate.districts.every(row => row.baselineStatus === 'candidate'));
  assert.equal(state.territory.electoralUseActivated, false);
  assert.equal(state.territory.territoryActivation, null);
});

test('dynamic district stocks preserve urban and rural closure with zero static migration', () => {
  const state = createPopulationStateFromDistrictInput(candidate, { seed: 'isolated-geo-population' });
  assert.equal(state.regions.length, 296);
  assert.equal(state.baselineStatus, 'candidate');
  assert.equal(populationSummary(state).population, 25_000_000);
  assert.equal(populationSummary(state).urban, 19_289_129);
  assert.equal(populationSummary(state).rural, 5_710_871);

  const result = advancePopulation(state, 12);
  const summary = populationSummary(result.state);
  assert(result.state.lastFlows.totals.births > 0);
  assert(result.state.lastFlows.totals.deaths > 0);
  const cumulativeFlows = result.state.history.reduce((total, month) => ({
    births: total.births + month.totals.births,
    deaths: total.deaths + month.totals.deaths,
    inMigration: total.inMigration + month.totals.inMigration,
    outMigration: total.outMigration + month.totals.outMigration
  }), { births: 0, deaths: 0, inMigration: 0, outMigration: 0 });
  assert.equal(summary.population, 25_000_000 + cumulativeFlows.births - cumulativeFlows.deaths
    + cumulativeFlows.inMigration - cumulativeFlows.outMigration);
  const repeated = advancePopulation(createPopulationStateFromDistrictInput(candidate, { seed: 'isolated-geo-population' }), 12);
  assert.deepEqual(repeated.state.lastFlows, result.state.lastFlows);
  assert.deepEqual(repeated.state.regions, result.state.regions);
  assert.equal(summary.population, summary.urban + summary.rural);
  assert.equal(result.state.lastFlows.totals.inMigration, 0);
  assert.equal(result.state.lastFlows.totals.outMigration, 0);
  assert.equal(summary.netMigration, 0);
  assert.equal(result.state.lastFlows.totals.population, result.state.lastFlows.totals.urban + result.state.lastFlows.totals.rural);
  assert.equal(result.state.lastFlows.totals.births, result.state.lastFlows.totals.birthsUrban + result.state.lastFlows.totals.birthsRural);
  assert.equal(result.state.lastFlows.totals.deaths, result.state.lastFlows.totals.deathsUrban + result.state.lastFlows.totals.deathsRural);
  assert(result.state.regions.every(row => row.population === row.urban + row.rural));
  assertPopulationInvariant(result.state);
});

test('between-district migration balances national flows and rejects an event replay', () => {
  const state = createPopulationStateFromDistrictInput(candidate, { seed: 'isolated-geo-migration' });
  const from = state.regions.find(row => row.rural >= 1 && row.ageGroups['25-44'] >= 1);
  const to = state.regions.find(row => row.id !== from.id && row.urban >= 0);
  const event = {
    version: POPULATION_MIGRATION_EVENT_VERSION,
    sourceRevision: 'geo-population-v1',
    eventId: 'migration-test-1',
    worldMs: state.worldMs,
    fromRegionId: from.id,
    toRegionId: to.id,
    fromResidence: 'rural',
    toResidence: 'urban',
    ageGroups: { '25-44': 1 }
  };
  const result = applyPopulationMigrationEvents(state, [event]);
  const before = populationSummary(state);
  const after = populationSummary(result.state);
  assert.equal(result.receipt.inMigration, 1);
  assert.equal(result.receipt.outMigration, 1);
  assert.equal(result.receipt.netMigration, 0);
  assert.equal(after.population, before.population);
  assert.equal(after.urban, before.urban + 1);
  assert.equal(after.rural, before.rural - 1);
  assert.throws(() => applyPopulationMigrationEvents(result.state, [event]), /duplicate population event/);
  assert.throws(() => applyPopulationMigrationEvents(state, [event, event]), /duplicate population event/);
  assert.throws(() => applyPopulationMigrationEvents(state, [{ ...event, sourceRevision: '' }]), /source_revision/);
  assert.throws(() => applyPopulationMigrationEvents(state, [{ ...event, worldMs: state.worldMs + 1 }]), /stale or future/);
  assert.equal(result.state.migrationEventIds.length, 1);
  const advanced = advancePopulation(result.state, 1).state;
  assert.equal(advanced.migrationEventIds.length, 0);
  assert.throws(() => applyPopulationMigrationEvents(advanced, [event]), /stale or future/);
  assertPopulationInvariant(result.state);
});
