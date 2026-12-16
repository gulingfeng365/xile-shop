import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGE_BANDS,
  advancePopulation,
  assertPopulationInvariant,
  createPopulationState,
  populationSummary
} from '../population.mjs';

const seed = {
  seed: 'isolated-population-test',
  worldMs: 1_800_000_000_000,
  regions: [
    {
      id: 'north',
      name: '北区',
      ageGroups: { '0-4': 120, '5-14': 260, '15-24': 420, '25-44': 820, '45-64': 510, '65-79': 190, '80+': 40 },
      rates: { annualBirthsPerWoman: 0.12, annualMigrationRate: 0.01, annualOutMigrationRate: 0.002 },
      education: { attainment: 0.61, annualProgress: 0.012 },
      labour: { participation: 0.68, employment: 0.91 }
    },
    {
      id: 'south',
      name: '南区',
      ageGroups: { '0-4': 80, '5-14': 180, '15-24': 280, '25-44': 500, '45-64': 420, '65-79': 220, '80+': 70 },
      rates: { annualBirthsPerWoman: 0.09, annualMigrationRate: -0.004, annualOutMigrationRate: 0.006 },
      education: { attainment: 0.54, annualProgress: 0.008 },
      labour: { participation: 0.62, employment: 0.88 }
    }
  ]
};

test('creates cohort state with a closed population total', () => {
  const state = createPopulationState(seed);
  assert.equal(state.regions.length, 2);
  assert.equal(state.regions[0].population, 2360);
  assert.equal(populationSummary(state).population, 4110);
  assert.equal(Object.keys(state.regions[0].ageGroups).length, AGE_BANDS.length);
  assertPopulationInvariant(state);
});

test('advances multiple months with causal births, deaths, migration and labour flows', () => {
  const state = createPopulationState(seed);
  const result = advancePopulation(state, 24, {
    north: { netMigration: 120, employmentDelta: 0.03 },
    south: { netMigration: -60, employmentDelta: -0.02 }
  });
  assert.equal(result.periods.length, 24);
  assert.equal(result.state.monthIndex, 24);
  assert.equal(result.state.history.length, 24);
  const last = result.state.lastFlows.totals;
  assert(last.births > 0);
  assert(last.deaths >= 0);
  assert(last.inMigration >= 0 && last.outMigration >= 0);
  assert.equal(last.population, result.state.regions.reduce((sum, region) => sum + region.population, 0));
  assert(result.state.regions[0].education.attainment > seed.regions[0].education.attainment);
  assertPopulationInvariant(result.state);
});

test('is deterministic for the same seed and aggregate drivers', () => {
  const a = advancePopulation(createPopulationState(seed), 36, { north: { netMigration: 10 } }).state;
  const b = advancePopulation(createPopulationState(seed), 36, { north: { netMigration: 10 } }).state;
  assert.deepEqual(a.regions, b.regions);
  assert.deepEqual(a.lastFlows, b.lastFlows);
});

test('rejects age groups whose sum disagrees with population', () => {
  assert.throws(() => createPopulationState({ regions: [{ id: 'bad', population: 2, ageGroups: { '0-4': 1 } }] }), /population_age_total_mismatch/);
});
