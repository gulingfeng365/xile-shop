import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRuralServiceAccess, ruralServiceMetadata} from './rural-services.mjs';

const regions = JSON.parse(readFileSync(new URL('../../design/world/regions.json', import.meta.url), 'utf8'));
const districts = regions.filter(row => row.tier === 'district');

function demandFor(row, period = 'geo-reference-test') {
  return {
    version: 'v1',
    sourceRevision: 'geo-reference-only',
    eventId: `rural-service-${row.id}`,
    worldMs: 0,
    districtId: row.id,
    period,
    residents: row.population,
    urban: row.urban,
    rural: row.rural,
    core: row.main,
    jobs: row.jobs,
    units: row.housingUnits,
    // Deliberately omits ruralHouseholds: this adapter consumes rural residents only.
  };
}

test('rural school, clinic and bus access uses candidate road distances and preserves Demand totals', () => {
  const source = districts.find(row => row.id === 'YD-QL-04-D01');
  const result = planRuralServiceAccess([demandFor(source)]);
  const district = result.districts[0];
  assert.equal(result.status, 'candidate');
  assert.equal(result.metadata.status, 'candidate');
  assert.equal(result.metadata.capacityKnown, false);
  assert.equal(result.metadata.placeInstancesCreated, false);
  assert.equal(result.demandTotals.ruralResidents, source.rural);
  assert.equal(district.settlements.reduce((sum, row) => sum + row.demandResidents, 0), source.rural);
  assert.equal(district.services.school.reachableResidents + district.services.school.residentsWithoutRoadPath, source.rural);
  assert.equal(district.services.clinic.reachableResidents + district.services.clinic.residentsWithoutRoadPath, source.rural);
  assert.equal(district.services.busStop.reachableResidents + district.services.busStop.residentsWithoutRoadPath, source.rural);
  assert.equal(district.services.school.noRoadPathSettlementCount, 0);
  assert.ok(district.services.school.maxSettlementDistanceKm > 0);
  const sample = district.settlements.find(row => row.settlementId === 'YD-QL-04/village/0001');
  assert.equal(sample.services.school.providerSettlementId, 'YD-QL-04/town/0002');
  assert.equal(sample.services.school.roadDistanceKm, 11.927075);
  assert.equal(sample.serviceCapacityKnown, false);
  assert.equal(sample.placeCreated, false);
  assert.equal(ruralServiceMetadata.sourceDemandField, 'Demand.rural');
});

test('national candidate rural service audit exposes disconnected road components without calling them built failures', () => {
  const result = planRuralServiceAccess(districts.map(row => demandFor(row, 'national-reference-test')));
  assert.equal(districts.length, 296);
  assert.equal(result.demandTotals.districts, 296);
  assert.equal(result.demandTotals.ruralSettlements, 16575);
  assert.equal(result.demandTotals.ruralResidents, 5710871);
  const byKind = Object.fromEntries(['school', 'clinic', 'busStop'].map(kind => [kind,
    result.districts.reduce((sum, row) => sum + row.services[kind].noRoadPathSettlementCount, 0)]));
  assert.deepEqual(byKind, {school: 468, clinic: 1, busStop: 1});
  for (const district of result.districts) {
    assert.equal(district.status, 'candidate');
    assert.ok(['school', 'clinic', 'busStop'].every(kind =>
      district.services[kind].reachableResidents + district.services[kind].residentsWithoutRoadPath === district.demandResidents));
    assert.ok(district.settlements.every(row => row.placeCreated === false && row.serviceCapacityKnown === false));
  }
});

test('rural service Demand rejects inconsistent, duplicate, and unknown districts', () => {
  const row = demandFor(districts.find(item => item.id === 'YD-QL-04-D01'));
  assert.throws(() => planRuralServiceAccess([{...row, rural: row.rural - 1}]), /urban \+ rural/);
  assert.throws(() => planRuralServiceAccess([row, {...row}]), /duplicate rural Demand/);
  assert.throws(() => planRuralServiceAccess([{...row, districtId: 'YD-UNKNOWN-D01'}]), /unknown Demand district/);
  const second = demandFor(districts.find(item => item.id === 'YD-QL-04-D02'));
  assert.throws(() => planRuralServiceAccess([row, {...second, sourceRevision: 'mixed-revision'}]), /share sourceRevision/);
});
