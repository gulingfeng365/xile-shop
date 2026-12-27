import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  effectivePublicFacilityCapacity, publicCapacityAuthority, publicServiceDistrictReport
} from './world63-g07-public-capacity.mjs';
import {
  allocatePublicServiceAreaDemand, projectPublicServiceDemand
} from './world63-g07-public-demand.mjs';
import {readNationalPublicServicePlan} from '../../tools/world63-g07-public-plan.mjs';

const district = {
  id: 'district-sample', cityId: 'city-sample', population: 100_000, areaKm2: 150,
  urban: 80_000, rural: 20_000,
  ageEvidence: {
    admitted: 1000, worldVersion: 100,
    age: {age0to5: 90, age6to11: 80, age12to14: 40, age15to17: 30,
      age18to22: 60, age23to64: 550, age65plus: 140, unknown: 10}
  },
  incomeGroups: [20_000, 20_000, 20_000, 20_000, 15_000, 5_000],
  transport: {residentsModeled: 100_000, residentsOverEightKm: 15_000, meanRoadKm: 6.4}
};

test('population, age, all income groups, density and feeder distance change service demand', () => {
  const plan = projectPublicServiceDemand(district);
  assert.equal(plan.needs['primary-school'].capacity, 8000);
  assert.equal(plan.needs['primary-school'].jobs.teacher, 286);
  assert.ok(plan.needs['eldercare-home'].resources.beds > 0);
  const poorer = projectPublicServiceDemand({...district, incomeGroups: [100_000, 0, 0, 0, 0, 0]});
  assert.ok(poorer.needs.hospital.capacity > plan.needs.hospital.capacity);
  assert.ok(poorer.needs['social-welfare'].jobs.socialWorker > plan.needs['social-welfare'].jobs.socialWorker);
  const dense = projectPublicServiceDemand({...district, areaKm2: 8});
  assert.ok(dense.needs.hospital.capacity > plan.needs.hospital.capacity);
  const remote = projectPublicServiceDemand({
    ...district, urban: 1000, rural: 99_000, areaKm2: 2500,
    transport: {residentsModeled: 100_000, residentsOverEightKm: 85_000, meanRoadKm: 28}
  });
  assert.ok(remote.needs['fire-station'].jobs.firefighter > plan.needs['fire-station'].jobs.firefighter);
  assert.ok(remote.needs['primary-school'].buildings > plan.needs['primary-school'].buildings);
  assert.equal(plan.evidence.income.formalIncome, null);
  assert.equal(remote.evidence.transport.verifiedTransitAccess, null);
  assert.throws(() => projectPublicServiceDemand({...district, population: 99_000}), /人口未守恒/);
});

test('unavailable age, income or traffic evidence leaves specific estimates unknown', () => {
  const plan = projectPublicServiceDemand({...district, ageEvidence: null, incomeGroups: null, transport: null});
  assert.equal(plan.needs['primary-school'].capacity, null);
  assert.equal(plan.needs['social-welfare'].capacity, null);
  assert.equal(plan.needs.hospital.resources.beds, null);
  assert.ok(plan.needs.hospital.capacity > 0);
  assert.equal(plan.needs.hospital.effectiveCurrentCapacity, null);
});

test('urban and rural demand uses separate access evidence and preserves each district total', () => {
  const plan = projectPublicServiceDemand(district);
  const areas = {
    urban: {population: 80_000, builtKm2: 20, incomeGroups: [0, 0, 80_000, 0, 0, 0],
      transport: {residentsModeled: 80_000, residentsOverEightKm: 0, meanRoadKm: 1}},
    rural: {population: 20_000, builtKm2: 25, incomeGroups: [20_000, 0, 0, 0, 0, 0],
      transport: {residentsModeled: 20_000, residentsOverEightKm: 15_000, meanRoadKm: 27}}
  };
  const sides = allocatePublicServiceAreaDemand(plan, areas, district.ageEvidence);
  assert.equal(sides.urban.densityOnBuiltLand, 4000);
  assert.equal(sides.rural.densityOnBuiltLand, 800);
  assert.equal(sides.rural.transport.remoteShare, 0.75);
  assert.equal(sides.urban.transport.remoteShare, 0);
  assert.equal(sides.urban.demand['social-welfare'], 0);
  assert.equal(sides.rural.demand['social-welfare'], plan.needs['social-welfare'].capacity);
  for (const [kind, service] of Object.entries(plan.needs)) {
    assert.equal(sides.urban.demand[kind] + sides.rural.demand[kind], service.capacity);
  }
  assert.throws(() => allocatePublicServiceAreaDemand(plan, {...areas, urban: null}), /人口或建成区/);
});

const clinic = {id: 'clinic-1', kind: 'hospital', planningDistrict: district.id, cityId: district.cityId};
const at = 67_000;
const proof = {
  scope: 'world63-public-service-capacity-v1', id: clinic.id, kind: clinic.kind,
  observedAt: at, verified: true, open: true, serviceDayComplete: true, verifiedServiceMinutes: 240,
  staffing: {doctor: 3, nurse: 2}, resources: {
    beds: 26, equippedBeds: 24, consultationRooms: 6, examKits: 1, treatmentStock: 10
  },
  waitPeriod: 'last-game-day', waitCount: 3, waitTotalMinutes: 54, unservedRequests: 5
};

test('effective capacity uses verified staff, equipment, storage, beds and range', () => {
  const measure = value => effectivePublicFacilityCapacity(clinic, value, at, publicCapacityAuthority);
  assert.deepEqual(measure(proof), {capacity: 10, concurrent: 1, beds: 20});
  assert.deepEqual(measure({...proof, serviceDayComplete: false}), {capacity: null, concurrent: 1, beds: 20});
  assert.deepEqual(measure({...proof, observedAt: at - 1}), {capacity: null, concurrent: null, beds: null});
  assert.equal(measure({...proof, staffing: {...proof.staffing, doctor: 0}}).concurrent, 0);
  const school = {id: 'school-1', kind: 'primary-school'};
  const schoolProof = {...proof, ...school, staffing: {teacher: 1}, resources: {classrooms: 3, seats: 55}};
  assert.equal(effectivePublicFacilityCapacity(school, schoolProof, at, publicCapacityAuthority).capacity, 28);
  assert.equal(effectivePublicFacilityCapacity(school, {...schoolProof, resources: {classrooms: 0}}, at,
    publicCapacityAuthority).capacity, 0);
});

test('fiscal report distinguishes missing evidence, measured subsets, shortfalls, waits and route coverage', () => {
  const plan = projectPublicServiceDemand(district);
  const travel = {scope: 'world63-transport-owner-service-coverage-v1', districtId: district.id,
    population: district.population, observedAt: at, verified: true, reachable: 90_000, byKind: {hospital: 70_000}};
  const options = {at, capacityEvidence: [proof], travel};
  const raw = publicServiceDistrictReport(plan, [clinic], options);
  assert.equal(raw.services.hospital.mappedBuildings, 1);
  assert.equal(raw.services.hospital.effectiveCurrentCapacity, null);
  assert.equal(raw.services.hospital.observedUnservedRequests, null);
  assert.equal(raw.verifiedCoverage, null);
  const partial = publicServiceDistrictReport(plan, [clinic], options, publicCapacityAuthority);
  assert.equal(partial.services.hospital.partialMeasuredCapacity, 10);
  assert.equal(partial.services.hospital.effectiveCurrentCapacity, null);
  assert.deepEqual(partial.services.hospital.wait, {observations: 3, meanGameMinutes: 18});
  const complete = publicServiceDistrictReport(plan, [clinic], {...options, completeDistrictKinds: ['hospital']},
    publicCapacityAuthority);
  const hospital = complete.services.hospital;
  assert.equal(hospital.effectiveCurrentCapacity, 10);
  assert.equal(hospital.capacityShortfallAgainstPlan, plan.needs.hospital.capacity - 10);
  assert.equal(hospital.beds.shortfallAgainstPlan, plan.needs.hospital.resources.beds - 20);
  assert.equal(hospital.observedUnservedRequests, 5);
  assert.equal(hospital.verifiedCoverage.share, 0.7);
  assert.equal(complete.verifiedCoverage.share, 0.9);
  assert.throws(() => publicServiceDistrictReport(plan, [clinic, clinic]), /门牌重复/);
  const repeated = publicServiceDistrictReport(plan, [clinic], {...options, capacityEvidence: [proof, proof]},
    publicCapacityAuthority);
  assert.equal(repeated.services.hospital.partialMeasuredCapacity, null);
  assert.equal(repeated.services.hospital.wait.observations, null);
});

test('national report consumes all 296 source districts without writing or expanding identity', async () => {
  const out = await readNationalPublicServicePlan();
  assert.equal(out.districts.length, 296);
  assert.equal(out.mappedFacilities, 1387);
  assert.equal(out.mappedFloors, 4035);
  assert.equal(out.districts.reduce((a, row) => a + row.population, 0), 25_000_000);
  assert.equal(out.districts.reduce((a, row) => a + row.evidence.age.admitted, 0), out.archivedAgeSample);
  assert.equal(out.districts.reduce((a, row) => a + row.evidence.income.modelPopulation, 0), 25_000_000);
  assert.ok(out.districts.every(row => row.evidence.transport.modeledResidents === row.population));
  assert.equal(out.districts.reduce((a, row) => a + row.settlementServices.urban.population, 0), 19_289_129);
  assert.equal(out.districts.reduce((a, row) => a + row.settlementServices.rural.population, 0), 5_710_871);
  assert.ok(out.districts.every(row => row.verifiedCoverage === null &&
    Object.values(row.services).every(service => service.effectiveCurrentCapacity === null)));
});
