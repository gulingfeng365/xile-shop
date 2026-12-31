import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPROVED_TERRITORY_ROWS,
  TERRITORY_COUNTS,
  createDistrictRegions,
  aggregateTerritoryMetrics,
  territoryCounts,
  validateApprovedTerritoryRows,
  verifyApprovedTerritoryDigest
} from './registry.mjs';

function baseline() {
  return APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district').map((row, index) => ({
    id: row.id,
    population: 1000 + index,
    housingUnits: 400 + index,
    jobs: 600 + index,
    employed: 500 + index,
    medianRent: 500 + index
  }));
}

test('loads the owner-approved 1/12/63/296 territory hierarchy', async () => {
  assert.deepEqual(territoryCounts(), TERRITORY_COUNTS);
  assert.deepEqual(validateApprovedTerritoryRows().counts, TERRITORY_COUNTS);
  assert.equal(APPROVED_TERRITORY_ROWS[0].id, 'YD');
  assert.equal(APPROVED_TERRITORY_ROWS.at(-1).id, 'YD-XL2-05-D04');
  assert.equal(await verifyApprovedTerritoryDigest(), true);
});

test('requires an explicit baseline for every district', () => {
  assert.throws(() => createDistrictRegions(), /baseline is required/);
  assert.throws(() => createDistrictRegions({ baseline: baseline().slice(1) }), /missing district/);
  assert.throws(() => createDistrictRegions({ baseline: [...baseline(), { id: 'unknown', population: 1, housingUnits: 1, jobs: 1, employed: 1, medianRent: 1 }] }), /unknown district/);
});

test('creates independent district rows without changing territory identity', () => {
  const rows = createDistrictRegions({ baseline: baseline() });
  assert.equal(rows.length, 296);
  assert.equal(rows[0].id, 'YD-XL-XLC-YX');
  assert.equal(rows[0].name, '银杏区');
  assert.equal(rows[0].cityId, 'YD-XL-XLC');
  assert.equal(rows[0].stateId, 'YD-XL');
  assert.notEqual(rows[0], rows[1]);
});

test('aggregates district values once to city, state and federal rows', () => {
  const rows = createDistrictRegions({ baseline: baseline() });
  const totals = rows.reduce((sum, row) => sum + row.population, 0);
  const aggregates = aggregateTerritoryMetrics(rows, ['population', 'jobs']);
  assert.equal(aggregates.length, 76);
  assert.equal(aggregates.find(row => row.id === 'YD').population, totals);
  assert.equal(aggregates.filter(row => row.tier === 'city').length, 63);
  assert.equal(aggregates.filter(row => row.tier === 'state').length, 12);
});
