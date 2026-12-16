import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  auditRuralSources,
  planRuralCapacity,
  representativeRuralSamples,
  ruralCapacityMetadata,
} from './rural-capacity.mjs';

function demandFor(districtId, ruralHouseholds = 1543) {
  return {
    version: 'v1',
    sourceRevision: 'macro-candidate-test',
    eventId: 'rural-households-test',
    worldMs: 0,
    districtId,
    period: 'initial',
    residents: 84149,
    urban: 79493,
    rural: 4656,
    core: 72492,
    jobs: 44133,
    units: 37756,
    ruralHouseholds,
  };
}

test('candidate rural sources preserve national totals and link every rural outline', () => {
  const audit = auditRuralSources();
  assert.equal(audit.metadata.status, 'candidate');
  assert.equal(audit.metadata.areaKm2, 350000);
  assert.equal(audit.metadata.population, 25000000);
  assert.equal(audit.metadata.unitsPerKm, 24000);
  assert.equal(audit.metadata.clockRate, 50);
  assert.equal(audit.national.districtCount, 296);
  assert.equal(audit.national.populationStructureTotal, 25000000);
  assert.equal(audit.rural.villageCount, 12000);
  assert.equal(audit.rural.farmsteadOrOtherCount, 3458);
  assert.equal(audit.rural.dispersedGroupCount, 1117);
  assert.equal(audit.rural.settlementCount, 16575);
  assert.equal(audit.rural.sourceResidents, 5710871);
  assert.equal(audit.rural.sourceResidents, audit.rural.populationStructureResidents);
  assert.equal(audit.rural.outlineCount, audit.rural.settlementCount);
  assert.equal(audit.rural.linkedCount, audit.rural.settlementCount);
  assert.equal(audit.rural.nonRoadOnlyCount, 1);
});

test('sparse city village, farmstead and dispersed samples use source roads', () => {
  const samples = representativeRuralSamples('YD-QL-04');
  assert.deepEqual(samples.map(row => row.kind), ['village', 'hamlet', 'dispersed']);
  assert.match(samples[1].name, /农庄/);
  for (const sample of samples) {
    assert.ok(sample.outline.areaKm2 > 0);
    assert.equal(sample.outline.geometry.type, 'Polygon');
    assert.ok(sample.accessRoutes.length > 0);
    assert.ok(sample.accessRoutes.some(route => route.mode === '乡村道路'));
    assert.equal(sample.accessRoutes[0].pathKm.length >= 2, true);
    assert.equal(sample.accessRoutes[0].pathKm[0].length, 2);
  }
  assert.deepEqual(samples.map(row => row.accessRoutes[0].routeId), [
    'F/YD-QL-04/village/0001',
    'F/YD-QL-04/hamlet/0001',
    'F/YD-QL-04/dispersed/0001',
  ]);
});

test('macro rural household demand becomes capacity proposals, never live Place buildings', () => {
  const row = demandFor('YD-QL-04-D01');
  const plan = planRuralCapacity([row]);
  const districtSettlements = plan.settlements;
  assert.equal(plan.status, 'candidate');
  assert.equal(plan.sourceDemandField, 'Demand.ruralHouseholds');
  assert.equal(plan.demandTotals.residents, row.rural);
  assert.equal(plan.demandTotals.households, row.ruralHouseholds);
  assert.ok(districtSettlements.length > 0);
  assert.equal(districtSettlements.reduce((sum, q) => sum + q.sourceDemand.households, 0), row.ruralHouseholds);
  assert.equal(districtSettlements.reduce((sum, q) => sum + q.sourceDemand.residents, 0), row.rural);
  for (const q of districtSettlements) {
    assert.equal(q.status, 'candidate');
    assert.equal(q.sourceDemand.sourceField, 'Demand.ruralHouseholds');
    assert.ok(q.residentialCapacity.plannedHousingUnits >= q.residentialCapacity.requiredHousingUnits);
    assert.ok(q.residentialCapacity.householdSlots >= q.sourceDemand.households);
    assert.ok(Array.isArray(q.instantiatedBuildings));
    assert.equal(q.instantiatedBuildings.length, 0);
    assert.ok(q.accessRoutes.length > 0);
    assert.ok(q.outline.geometry.coordinates[0].length >= 4);
  }
  const sampleIds = new Set(['YD-QL-04/village/0001', 'YD-QL-04/hamlet/0001', 'YD-QL-04/dispersed/0001']);
  for (const id of sampleIds) assert.ok(districtSettlements.some(q => q.settlementId === id));
});

test('complete synthetic Demand fixture maps all 296 districts to rural capacity', () => {
  const regions = JSON.parse(readFileSync(new URL('../../design/world/regions.json', import.meta.url), 'utf8'));
  const rows = regions.filter(row => row.tier === 'district').map(row => ({
    version: 'v1',
    sourceRevision: 'synthetic-full-coverage-fixture',
    eventId: `rural-${row.id}`,
    worldMs: 0,
    districtId: row.id,
    period: 'initial-test',
    residents: row.population,
    urban: row.urban,
    rural: row.rural,
    core: row.main,
    jobs: row.jobs,
    units: row.housingUnits,
    // Test-only fixture: round one household per three rural residents.
    ruralHouseholds: Math.round(row.rural / 3),
  }));
  const plan = planRuralCapacity(rows);
  assert.equal(rows.length, 296);
  assert.equal(plan.settlements.length, 16575);
  assert.equal(plan.demandTotals.residents, 5710871);
  assert.equal(plan.demandTotals.households, rows.reduce((sum, row) => sum + row.ruralHouseholds, 0));
  assert.ok(plan.settlements.every(row => row.status === 'candidate' && row.instantiatedBuildings.length === 0));
});

test('demand rows reject inconsistent population, missing rural households and duplicates', () => {
  const invalidPopulation = demandFor('YD-QL-04-D01');
  invalidPopulation.rural--;
  assert.throws(() => planRuralCapacity([invalidPopulation]), /urban \+ rural/);

  const missingHouseholds = demandFor('YD-QL-04-D01');
  delete missingHouseholds.ruralHouseholds;
  assert.throws(() => planRuralCapacity([missingHouseholds]), /Demand\.ruralHouseholds/);

  const row = demandFor('YD-QL-04-D01');
  assert.throws(() => planRuralCapacity([row, {...row}]), /duplicate rural Demand/);
  assert.equal(ruralCapacityMetadata.status, 'candidate');
});
