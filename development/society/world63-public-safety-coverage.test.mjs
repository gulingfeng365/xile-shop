// CITY_NATIONAL=1 node development/society/world63-public-safety-coverage.test.mjs
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {employmentTick} from '../../site/city2d-employment.js';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {staffingInputScope as scope} from './world63-occupation-economy-planning.mjs';
import {createSafetyCityReader,safetyRoleKind} from './world63-public-safety-coverage.mjs';
import {sqliteD1} from '../../tools/xl32-g07-store.mjs';

const map = pilotSceneMap(), uid = 'isolated-ordinary-operator';
const q = {uid,city:1,version:7,processedMs:Date.UTC(2026,11,25,0,0)};
const changes = async db => (await db.prepare('SELECT total_changes() AS n').first()).n;
async function fixture(t, adjust = () => {}) {
  const db = sqliteD1(':memory:');
  t.after(()=>db.close());
  for (const name of ['schema','migrations/youdan-bank','migrations/city2d-society'])
    db.exec(readFileSync(new URL('../../database/'+name+'.sql',import.meta.url),'utf8'));
  const s = create(q.processedMs);
  act(s,uid,{type:'shop',firm:6,price:18});
  for (let i=0;i<24;i++) {
    for (const f of s.firms) f.stock=24;
    s.tick++;
    employmentTick(s);
  }
  adjust(s);
  await db.prepare('INSERT INTO society_world VALUES(1,1,?)').bind(JSON.stringify({format:2,now:s.now})).run();
  await db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','national-initial-world.formal.v2',
    'initial-national-world',0,2,s.now-1).run();
  await db.batch(writeState(db,s,q.version));
  const queries = [];
  const reader = options => createSafetyCityReader({map,db:{prepare(sql) {
    queries.push(sql);
    assert.match(sql,/^\s*(SELECT|WITH)\b/i);
    assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|REPLACE|bank_accounts|sessions|users)\b/i);
    return db.prepare(sql);
  }},inspectUnit:true,...options});
  return {db,s,queries,reader};
}

test('all saved city flows, protected positions, and mapped emergency institutions stay distinct from dispatch', async t => {
  const {db,reader,s,queries} = await fixture(t);
  const run = reader(), before = await changes(db);
  const totals = {population:0,districts:0,stations:0,protected:0,stored:0,civil:0,police:0,fire:0,qualified:0};
  for (let city=0;city<63;city++) {
    const r = await run({...q,city});
    assert.ok(r.ok,r.reason);
    assert.equal(r.dispatchEligible,false);
    assert.equal(r.actualAttendance,null);
    assert.ok(r.stations.police && r.stations.fire && r.stations.police !== r.stations.fire);
    assert.equal(r.headquarters.retained,5);
    assert.equal(r.headquarters.storedRecords,5);
    assert.equal(r.headquarters.completeCivilFields,0);
    assert.equal(r.headquarters.districtId,null);
    assert.equal(r.headquarters.verifiedEmployment,null);
    assert.equal(r.headquarters.playerAppointments,0);
    assert.equal(r.headquarters.registeredPositionCeiling,null);
    totals.stations += 2;
    totals.protected += r.headquarters.retained;
    totals.stored += r.headquarters.storedRecords;
    totals.civil += r.headquarters.completeCivilFields;
    for (const d of r.districts) {
      totals.population += d.population;
      totals.districts++;
      totals.police += d.police.reference;
      totals.fire += d.fire.reference;
      assert.ok(d.sectorJobs >= d.sectorWorkers);
      assert.ok(d.sectorWorkers >= d.police.modelTarget + d.fire.modelTarget);
      assert.ok(d.employmentDelta < 0 && s.seeking[d.districtId] > 0);
      for (const kind of ['police','fire']) {
        totals.qualified += d[kind].qualifiedOpenings;
        assert.equal(d[kind].actualAttendance,null);
        assert.equal(d[kind].approvedCapacity,null);
        assert.equal(d[kind].fundedPlan,null);
      }
    }
    assert.doesNotMatch(JSON.stringify(r),/isolated-ordinary|bookCash|cid|generation|sourceRef|registry|uid|firm:/);
  }
  assert.deepEqual(totals,{population:25000000,districts:296,stations:126,protected:315,stored:315,civil:0,
    police:50159,fire:10152,qualified:0});
  assert.equal(await changes(db),before);
  assert.ok(queries.length<63*25);
  console.log(JSON.stringify({source:'isolated society create + 24 employmentTick + writeState',...totals,
    queries:queries.length,writes:0}));
});

const district = 'YD-XL-02-D01';
function allocation(head, kind) {
  const police = kind === 'police', employerId = police ? 'firm:13' : 'approved-fire-unit';
  const districtId = district, window = head.window;
  const proof = {scope,window,verified:true,employerId,districtId};
  return {...head,kind,districtId,approved:true,employer:{id:employerId,existing:true,
    plotId:police?'district-1-1':'post-1-2',city:1,districtId,branch:police?0:2,sector:1,revision:7,kind:'public',
    stationCapacity:police?15:6,capacity:police?15:6,staff:police?7:1,wagePerShift:12,open:true,hiring:true,window},
    service:{...proof,catchmentPopulation:280458,served:police?6600:10,waiting:police?400:2,
      casesPerPost:10,residentsPerPost:police?500:2500,minimumStaff:police?5:0},
    finance:{...proof,sourceRef:'unit-funds-'+kind,kind:'earmarked-wage-appropriation',currency:'联邦币',
      unitApproved:true,availableForWages:police?132:84,nextShiftCommitments:12},
    roles:[{key:police?'extra:traffic-officer':'extra:fire-inspector',approved:true,wagePerShift:12,
      capacity:police?10:6,filled:police?2:1,qualified:police?6:2,poolRef:'applicants-'+kind,qualificationVerified:true}]};
}
test('one municipal payroll allocation, saved unit ceiling, reserve, qualifications and fiscal shortfall',async t=>{
  const {reader,db} = await fixture(t,s=>{s.firms[13].positions=15;});
  let mutate = () => {};
  const run = reader({readApprovedAllocations:head => {
    assert.equal(head.uid,undefined);
    const rows = ['police','fire'].map(k=>allocation(head,k));
    mutate(...rows);
    return rows;
  }});
  const before = await changes(db);
  const r = await run(q);
  assert.ok(r.ok,r.reason);
  const {police,fire} = r.districts[0];
  assert.deepEqual([police.reference,police.demand,police.reservedFixed,police.approvedCapacity,
    police.fundedPlan,police.filledExpansion,police.qualifiedOpenings],[561,700,5,15,10,2,3]);
  assert.equal(police.roles[0].role,'交通警察');
  assert.equal(police.reason,'public-budget-shortfall');
  assert.equal(fire.roles[0].role,'消防巡检员');
  assert.deepEqual([fire.demand,fire.reservedFixed,fire.approvedCapacity,fire.fundedPlan,
    fire.filledExpansion,fire.qualifiedOpenings],[113,0,6,6,1,2]);
  assert.equal(fire.dispatchEligible,false);
  assert.ok(r.districts.slice(1).every(d=>d.police.approvedCapacity===null && d.police.qualifiedOpenings===0));
  for (const edit of [p=>p.finance.unitApproved=false,p=>p.finance.window--,p=>p.finance.availableForWages=12,
    p=>p.employer.hiring=false,p=>p.employer.open=false,p=>delete p.roles[0].qualified]) {
    mutate = edit;
    const z = await run(q);
    assert.ok(z.ok,z.reason);
    assert.equal(z.districts[0].police.qualifiedOpenings,0);
  }
  for (const edit of [p=>p.employer.stationCapacity++,p=>p.roles[0].key='base:4',p=>p.employer.revision++,
    p=>p.roles[0].capacity++,p=>p.worldVersion++,p=>p.service.catchmentPopulation++,p=>p.service.districtId='xx',
    p=>p.roles[0].qualified=1000000000,p=>p.roles[0].qualificationVerified=false,
    (p,f)=>f.finance.sourceRef=p.finance.sourceRef,(p,f)=>f.roles[0].poolRef=p.roles[0].poolRef,
    (p,f)=>f.employer.branch=0,(p,f)=>f.roles[0].key='extra:traffic-officer']) {
    mutate = edit;
    assert.equal((await run(q)).ok,false);
  }
  assert.equal(await changes(db),before);
  assert.equal(safetyRoleKind('extra:security-guard'),'security');
  assert.equal(safetyRoleKind('extra:doctor'),null);
});

test('unauthorized, legacy missing field, malformed staff, closed office and version races',async t=>{
  const {reader,db} = await fixture(t,s=>{
    s.firms[13].staff=['nobody'];
    s.firms[13].open=false;
    s.npcs[65].cid='private-civil-id';
    s.npcs[65].generation=1;
    s.npcs[65].districtId=district;
    delete s.npcs[68];
  });
  const run=reader();
  for (const overrides of [{city:63},{uid:'not-in-world'},{version:6},{processedMs:q.processedMs+1}])
    assert.equal((await run({...q,...overrides})).ok,false);
  const r = await run(q);
  assert.ok(r.ok);
  assert.deepEqual([r.headquarters.retained,r.headquarters.storedRecords,r.headquarters.completeCivilFields,
    r.headquarters.playerAppointments,r.headquarters.open],[5,4,1,null,false]);
  assert.doesNotMatch(JSON.stringify(r),/private-civil-id|nobody/);
  const z = await reader({inspectUnit:false})(q);
  assert.ok(z.ok && z.headquarters.open===null && z.headquarters.storedRecords===4);
  const race = reader({readApprovedAllocations:async () => {
    db.exec('UPDATE society_world SET version=version+1');
    return [];
  }});
  assert.equal((await race(q)).ok,false);
});
