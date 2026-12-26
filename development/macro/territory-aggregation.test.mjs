import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTerritoryIndex,
  aggregateTerritoryMetrics,
  validateTerritoryAggregation
} from './territory-aggregation.mjs';

const counts = { federal: 1, state: 2, city: 3, district: 6 };
const rows = [
  { id: 'YD', tier: 'federal', parentId: null, name: '联邦' },
  { id: 'S1', tier: 'state', parentId: 'YD', name: '一州' },
  { id: 'S2', tier: 'state', parentId: 'YD', name: '二州' },
  { id: 'S1-C1', tier: 'city', parentId: 'S1', name: '一州一市' },
  { id: 'S1-C2', tier: 'city', parentId: 'S1', name: '一州二市' },
  { id: 'S2-C1', tier: 'city', parentId: 'S2', name: '二州一市' },
  { id: 'S1-C1-D1', tier: 'district', parentId: 'S1-C1', name: '一州一市一区' },
  { id: 'S1-C1-D2', tier: 'district', parentId: 'S1-C1', name: '一州一市二区' },
  { id: 'S1-C2-D1', tier: 'district', parentId: 'S1-C2', name: '一州二市一区' },
  { id: 'S1-C2-D2', tier: 'district', parentId: 'S1-C2', name: '一州二市二区' },
  { id: 'S2-C1-D1', tier: 'district', parentId: 'S2-C1', name: '二州一市一区' },
  { id: 'S2-C1-D2', tier: 'district', parentId: 'S2-C1', name: '二州一市二区' }
];
const directory = createTerritoryIndex(rows, { expectedCounts: counts });

test('validates the four-level directory and preserves lineage', () => {
  assert.deepEqual(directory.counts, counts);
  assert.deepEqual(directory.lineage.get('S1-C1-D2'), ['YD', 'S1', 'S1-C1', 'S1-C1-D2']);
  assert.deepEqual(directory.children.get('S1'), ['S1-C1', 'S1-C2']);
});

test('aggregates district stocks once and weights indices by population', () => {
  const districtMetrics = Object.fromEntries(directory.districtIds.map((id, index) => [id, {
    population: 100 + index * 100,
    gdp: 1_000 + index * 100,
    employment: 50 + index * 10,
    averageWage: 10 + index,
    priceIndex: 100 + index
  }]));
  const aggregate = aggregateTerritoryMetrics(directory, districtMetrics, { expectedCounts: counts });
  assert.equal(aggregate.byId.YD.metrics.population, 2100);
  assert.equal(aggregate.byId.S1.metrics.gdp, 1_000 + 1_100 + 1_200 + 1_300);
  assert.equal(aggregate.byId.S2.metrics.employment, 50 + 10 * 4 + 50 + 10 * 5);
  const expectedWage = (10 * 100 + 11 * 200 + 12 * 300 + 13 * 400 + 14 * 500 + 15 * 600) / 2100;
  assert.equal(aggregate.byId.YD.metrics.averageWage, expectedWage);
  assert.deepEqual(validateTerritoryAggregation(directory, aggregate, { expectedCounts: counts }), {
    ok: true, errors: [], counts, rootId: 'YD'
  });
});

test('rejects missing district metrics and invalid parent tiers', () => {
  assert.throws(() => aggregateTerritoryMetrics(directory, {}, { expectedCounts: counts }), /missing district metric/);
  assert.throws(() => createTerritoryIndex([
    ...rows.slice(0, -1),
    { id: 'S2-C1-D2', tier: 'district', parentId: 'YD', name: '错误区' }
  ], { expectedCounts: counts }), /invalid parent tier/);
});

