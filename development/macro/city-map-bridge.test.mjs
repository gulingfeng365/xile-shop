import test from 'node:test';
import assert from 'node:assert/strict';
import { createCityState } from './city.mjs';
import { APPROVED_TERRITORY_ROWS, createDistrictRegions } from './territories/registry.mjs';
import {
  APPROVED_TERRITORY_COUNTS,
  createCityMapSnapshot,
  districtMapPayload,
  validateCityMapSnapshot,
  validateTerritoryRows
} from './city-map-bridge.mjs';

const smallCounts = { federal: 1, state: 1, city: 1, district: 2, total: 5 };
const territoryRows = [
  { id: 'YD', tier: 'federal', parentId: null, name: '原耽国' },
  { id: 'S1', tier: 'state', parentId: 'YD', name: '喜乐州' },
  { id: 'C1', tier: 'city', parentId: 'S1', name: '喜乐城' },
  { id: 'D1', tier: 'district', parentId: 'C1', name: '银杏区' },
  { id: 'D2', tier: 'district', parentId: 'C1', name: '南湾区' }
];

function cityState() {
  return createCityState({
    worldMs: 100,
    regions: [
      { id: 'D1', name: '银杏区', population: 100, jobs: 60, employed: 50, housingUnits: 40, medianRent: 900, facilities: { schools: { capacity: 25 }, hospitals: { beds: 8 } }, infrastructure: { roadKm: 12, condition: 0.9 } },
      { id: 'D2', name: '南湾区', population: 200, jobs: 110, employed: 90, housingUnits: 80, medianRent: 700, facilities: { schools: { capacity: 45 }, hospitals: { beds: 14 } }, infrastructure: { roadKm: 20, condition: 0.8 } }
    ]
  });
}

test('approved territory count constant covers the requested national registry', () => {
  assert.deepEqual(APPROVED_TERRITORY_COUNTS, { federal: 1, state: 12, city: 63, district: 296, total: 372 });
});

test('territory validation enforces parent tiers and duplicate IDs', () => {
  assert.deepEqual(validateTerritoryRows(territoryRows, { expectedCounts: smallCounts }), smallCounts);
  assert.throws(() => validateTerritoryRows([...territoryRows, { ...territoryRows[4], id: 'D3' }], { expectedCounts: smallCounts }), /territory district count mismatch/);
  assert.throws(() => validateTerritoryRows(territoryRows.map(row => row.id === 'D1' ? { ...row, parentId: 'YD' } : row), { expectedCounts: smallCounts }), /invalid parent/);
});

test('city map snapshot joins only district IDs and reconciles upward', () => {
  const snapshot = createCityMapSnapshot({
    cityState: cityState(),
    territoryRows,
    expectedCounts: smallCounts,
    parcels: [{ id: 'P1', districtId: 'D1', x: 1, y: 2 }],
    buildings: [{ id: 'B1', districtId: 'D2', kind: 'residential' }],
    routes: [{ id: 'R1', fromDistrictId: 'D1', toDistrictId: 'D2', volume: 12, kind: 'commute' }]
  });
  assert.equal(snapshot.schema, 'xile-city-map-bridge/1');
  assert.equal(snapshot.districts.length, 2);
  assert.equal(snapshot.cities[0].metrics.population, 300);
  assert.equal(snapshot.states[0].metrics.population, 300);
  assert.equal(snapshot.federal.metrics.population, 300);
  assert.equal(snapshot.districts[0].metrics.housingAvailability, 3);
  assert.equal(snapshot.spatial.parcels[0].macro.population, 100);
  assert.equal(snapshot.spatial.buildings[0].macro.population, 200);
  assert.equal(snapshot.spatial.routes[0].volume, 12);
  assert.equal(validateCityMapSnapshot(snapshot), true);
  const payload = districtMapPayload(snapshot, 'D1');
  assert.equal(payload.district.name, '银杏区');
  assert.equal(payload.parcels.length, 1);
  assert.equal(payload.buildings.length, 0);
  assert.equal(payload.routes.length, 1);
});

test('bridge refuses missing districts and unknown spatial references', () => {
  assert.throws(() => createCityMapSnapshot({
    cityState: createCityState({ worldMs: 0, regions: [{ id: 'D1', population: 100 }] }),
    territoryRows,
    expectedCounts: smallCounts
  }), /every approved district/);
  assert.throws(() => createCityMapSnapshot({ cityState: cityState(), territoryRows, expectedCounts: smallCounts, buildings: [{ id: 'B1', districtId: 'UNKNOWN' }] }), /unknown district/);
  assert.throws(() => createCityMapSnapshot({ cityState: cityState(), territoryRows, expectedCounts: smallCounts, parcels: [{ id: 'P1', districtId: 'D1' }, { id: 'P1', districtId: 'D2' }] }), /duplicate parcel id/);
});

test('joins the complete owner-approved 296-district fixture without electoral fields', () => {
  const baseline = Object.fromEntries(APPROVED_TERRITORY_ROWS.filter(row => row.tier === 'district').map((row, index) => [row.id, {
    population: 500 + index,
    housingUnits: 200 + index,
    jobs: 260 + index,
    employed: 220 + index,
    medianRent: 500 + index
  }]));
  const regions = createDistrictRegions({ baseline });
  const snapshot = createCityMapSnapshot({
    cityState: createCityState({ worldMs: 200, regions }),
    territoryRows: APPROVED_TERRITORY_ROWS
  });
  assert.equal(snapshot.territory.counts.total, 372);
  assert.equal(snapshot.districts.length, 296);
  assert.equal(snapshot.cities.length, 63);
  assert.equal(snapshot.states.length, 12);
  assert.equal(snapshot.federal.metrics.population, regions.reduce((sum, row) => sum + row.population, 0));
  assert.equal(Object.hasOwn(snapshot, 'electoral'), false);
  assert.equal(validateCityMapSnapshot(snapshot), true);
});

