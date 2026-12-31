import test from 'node:test';
import assert from 'node:assert/strict';
import {address, industries} from '../../site/city2d-jobs.js';
import {pilotSceneMap, pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {staffingInputScope as scope} from './world63-occupation-economy-planning.mjs';
import {publicSafetyPlan, safetyRole, safetyStation} from './world63-public-safety-planning.mjs';

const map = pilotSceneMap(), worldMs = Date.UTC(2026, 11, 25);
const options = {map, worldMs};
const sum = a => a.reduce((x, y) => x + y, 0);

test('63 police HQs and 63 rescue posts have their own street doors and ground-floor desks', () => {
  const plan = publicSafetyPlan(options);
  assert.deepEqual([plan.cities.length, plan.population, plan.police, plan.reserved, plan.fire, plan.security],
    [63, 25000000, 50159, 315, 10152, 0]);
  assert.equal(plan.cities.flatMap(c => c.districts).length, 296);
  assert.deepEqual([plan.newRosterRecords, plan.actualAttendance, plan.visibleEntities, plan.formal], [0, null, 0, false]);
  const plots = new Set();
  for (const c of plan.cities) {
    assert.deepEqual(c.reservedRoles.map(r => r.title), industries[1].jobs.map(r => r.title));
    for (const s of Object.values(c.stations)) {
      assert.equal(s.city, c.city);
      assert.ok(pilotScenePath(map, s.room, c.city, [420, 490], [420, 250])?.distance > 0);
      plots.add(s.plotId);
    }
    for (const d of c.districts) {
      const seats = sum(Object.values(d.seats));
      assert.ok(seats <= d.ceiling);
      assert.equal(d.seats.police, d.policeReference);
      assert.equal(sum(Object.values(d.candidateRoles)) + d.reserved, seats);
      for (const k of Object.keys(d.candidateRoles)) assert.ok(safetyRole(k)?.title);
      assert.equal(d.shifts.filter(v => v.onDuty).length, 1);
      assert.equal(sum(d.shifts.map(s => s.count)) + d.reserved, seats);
      assert.ok(d.shifts.every(s => !s.formalPresence && !s.dispatchEligible));
      assert.deepEqual(d.allocated, {});
    }
  }
  assert.equal(plots.size, 126);
  assert.equal(safetyStation({at: () => null}, 0, 'fire'), null);
  assert.equal(safetyStation(map, 63, 'police'), null);
});

const districtId = 'YD-XL-02-D01', city = 1, window = 19;
const evidence = {scope, window, verified: true};
function observation(kind = 'police') {
  const id = 'synthetic:' + kind;
  return {kind, city, districtId, employer: {id, city, districtId, plotId: safetyStation(map, city, kind).plotId,
    kind: 'public', sector: 1, window, capacity: 1000, staff: 5, wagePerShift: 12, open: true, hiring: true},
    finance: {...evidence, employerId: id, sourceRef: 'budget:' + id, kind: 'earmarked-wage-appropriation',
      currency: '联邦币', availableForWages: 2400, nextShiftCommitments: 120, unitApproved: true},
    service: {...evidence, employerId: id, catchmentPopulation: 280458, residentsPerPost: 500,
      served: 6000, waiting: 1000, casesPerPost: 10, minimumStaff: 5}};
}
const district = (...observations) => publicSafetyPlan({...options, observations}).cities[city].districts[0];

test('served+waiting demand, earmarked pay after commitments, and one budget line per district', () => {
  const o = observation(), d = district(o);
  assert.equal(d.policeReference, 561);
  assert.equal(d.seats.police, 700);
  assert.deepEqual(d.allocated.police, {fundedPlan: 190, unmetDemand: 510,
    source: 'budget:synthetic:police', reason: 'public-budget-shortfall'});
  o.finance.availableForWages = 20000;
  assert.equal(district(o).allocated.police.fundedPlan, 700);
  o.finance.window--;
  assert.deepEqual(district(o).allocated, {});
  const fire = observation('fire');
  fire.finance.sourceRef = o.finance.sourceRef;
  assert.throws(() => district(o, fire), /duplicate/);
  assert.throws(() => district({...o, city: 0}), /unscoped/);
  assert.throws(() => district({...o, employer: {...o.employer, plotId: 'district-2-1'}}), /station/);
  assert.throws(() => district({...o, service: {...o.service, catchmentPopulation: 1}}), /unscoped/);
  const capped = publicSafetyPlan({...options, per100k: 100000, firePer100k: 100000});
  assert.ok(capped.cities.every(c => c.districts.every(d => d.ceiling === d.seats.police && d.seats.fire === 0)));
});

test('guards require verified enterprise demand and mapped premises, use no police funds', () => {
  const shop = address(city, 6), id = 'synthetic:contract';
  const obs = {kind: 'security', city, districtId,
    employer: {id, city, districtId, kind: 'enterprise', sector: 1, i: shop.i, j: shop.j, plotId: shop.id,
      window, capacity: 4, staff: 0, wagePerShift: 12, open: true, hiring: true},
    finance: {...evidence, employerId: id, sourceRef: 'contract:1', kind: 'available-operating-payroll',
      currency: '联邦币', availableForWages: 36, nextShiftCommitments: 12},
    market: {...evidence, employerId: id, completeRecordedWindow: true, revenue: 60, wages: 20, otherCosts: 30,
      unitsSold: 3, unfulfilledDemand: 0, unitsPerPost: 1, unitPrice: 20, priceReference: 20}};
  const d = district(obs);
  assert.equal(d.candidateRoles['extra:security-guard'], 3);
  assert.equal(d.allocated.security.fundedPlan, 2);
  assert.equal(d.allocated.police, undefined);
  obs.employer.plotId = 'district-1-1';
  assert.throws(() => district(obs), /station/);
});

test('one existing unit cannot fund multiple district proposals under different budget references',()=>{
 const first=observation(),plan=publicSafetyPlan(options);
 const secondDistrict=plan.cities[city].districts[1];
 first.employer.capacity=12;
 const second=structuredClone(first);
 second.districtId=second.employer.districtId=secondDistrict.districtId;
 second.service.catchmentPopulation=secondDistrict.population;
 second.finance.sourceRef='independent-budget-line-same-unit';
 assert.throws(()=>publicSafetyPlan({...options,observations:[first,second]}),/duplicate/);
 const fire=observation('fire');
 fire.employer.id=fire.finance.employerId=fire.service.employerId=first.employer.id;
 assert.throws(()=>publicSafetyPlan({...options,observations:[first,fire]}),/duplicate/);
 const alias=structuredClone(second);alias.employer.id+=' ';alias.finance.employerId=alias.service.employerId=alias.employer.id;
 assert.throws(()=>publicSafetyPlan({...options,observations:[first,alias]}),/unscoped/);
 // An actually distinct district unit with its own exact ID and budget
 // remains a legal planning observation, never a hiring or pay grant.
 second.employer.id='synthetic:distinct-district-unit';
 second.finance.employerId=second.service.employerId=second.employer.id;
 const both=publicSafetyPlan({...options,observations:[first,second]});
 assert.equal(both.formal,false);
 assert.equal(both.newRosterRecords,0);
 assert.equal(both.actualAttendance,null);
 assert.equal(both.actualFormalRegistered,null);assert.equal(both.actualServiceThroughput,null);
 assert.equal(both.authorizesEmployment,false);assert.equal(both.authorizesPay,false);assert.equal(both.authorizesDispatch,false);assert.equal(both.writes,0);
 for(const d of both.cities[city].districts.slice(0,2))assert.ok(d.allocated.police?.fundedPlan<=d.seats.police);
});

