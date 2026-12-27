import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const old=process.env.CITY_NATIONAL;
process.env.CITY_NATIONAL='1';
const {startMs,example,door}=await import('../../tools/world63-district-cycle.mjs');
const {createDistrictCycle,advanceDistrictCycle:advance,districtCycleReport:report,districtCycleScene:scene}
 =await import('./world63-district-cycle.mjs');
const {isolatedDistrictCycle:open}=await import('./world63-district-cycle-store.mjs');
const {shiftMs}=await import('../../site/city2d-jobs.js');
const {supplyRoadNetwork}=await import('../../site/city2d-supply-chain-scene.js');
const {projectDistrictCycle:project}=await import('../../site/city2d-district-cycle-scene.js');
if(old===undefined)delete process.env.CITY_NATIONAL;
else process.env.CITY_NATIONAL=old;

function fixture(t){
 const run=example();
 t.after(run.close);
 run.step=(s,ms,opening)=>advance(s,{nowMs:startMs+ms,opening},run.cross);
 run.full=(s,opening=run.opening(s.nowMs))=>advance(s,{nowMs:s.nowMs+shiftMs,opening},run.cross);
 return run;
}
const saved=s=>JSON.parse(JSON.stringify(s));
const district=(s,id)=>s.depots.flatMap(d=>d.states).find(r=>r.base.district===id);
const load=(s,id)=>district(s,id).last.request.demand;

test('one clock for the platform, full vehicle, next departure and cross-city corridor',t=>{
 const r=fixture(t),{cross,entry}=r;
 const first=r.step(r.initial,128468,r.opening(startMs));
 const bus=cross.at({},128468,entry.legs[0].key);
 const opts={cross,nowMs:first.nowMs,vehicles:[bus],visible:()=>true,clearFootway:()=>true};
 const view=project(scene(first),opts);
 assert.equal(view.people.length,1);
 assert.equal(view.queues[0].waitMs,128468);
 assert.equal(view.loads.find(v=>v.vehicleId===bus.vehicleId).full,true);
 assert.equal(view.people[0].formalPresence,false);
 assert.equal(project(scene(first),{...opts,busyCids:['B']}).people.length,0);
 assert.equal(project(scene(first),{...opts,nowMs:first.nowMs+1}).loads.length,0);
 const next=r.step(first,848468);
 assert.equal(report(next).waiting,0);
 assert.equal(report(next).completed,1);
 assert.equal(report(next).riding,1);
 const mid=r.step(next,1900000);
 const raw=scene(mid),traffic=raw.traffic[0];
 const road={...opts,nowMs:mid.nowMs,network:supplyRoadNetwork()};
 const unverified=project(raw,road);
 assert.equal(unverified.overview.length,1);
 assert.equal(unverified.vehicles.length,0);
 const lanePose=(v,xy)=>({...xy,tripId:v.id,vehicleId:v.vehicleId,routeId:v.routeId,
  nowMs:mid.nowMs,returning:v.returning});
 const verified={...road,lanePose,clearRoad:()=>true};
 assert.equal(project(raw,verified).vehicles[0].vehicleId,traffic.vehicleId);
 assert.equal(project(raw,{...verified,vehicles:[{vehicleId:traffic.vehicleId}]}).vehicles.length,0);
 assert.equal(project(raw,{...verified,clearRoad:()=>false}).vehicles.length,0);
 assert.equal(report(mid).completed,2);
 assert.equal(report(mid).shortage,4);
 assert.doesNotMatch(JSON.stringify(report(mid)),/cid|flat-|family-|assignmentId|truck|road-/i);
});

test('freight endpoint wear survives a whole shift jump, storefront shortages clear one delivery later',t=>{
 const r=fixture(t),opening=r.opening(startMs);
 const prior=saved(r.initial);
 const fast=r.full(r.initial,opening);
 let slow=r.initial;
 for(const ms of [0,128468,224468,300000,848468,944468,1900000,3604337,shiftMs])
  slow=r.step(saved(slow),ms,ms===0?opening:undefined);
 assert.deepEqual(saved(slow),saved(fast));
 assert.deepEqual(saved(r.initial),prior);
 assert.equal(report(fast).shortage,4);
 assert.equal(report(fast).lastShift.heavyEvents,2);
 assert.deepEqual([r.mill,r.west,r.east].map(k=>load(fast,k).heavyTrips),[1,1,0]);
 assert.deepEqual([r.mill,r.west,r.east].map(k=>load(fast,k).residents),[0,2,2]);
 const delivered=r.full(fast);
 assert.deepEqual([r.mill,r.west,r.east].map(k=>load(delivered,k).heavyTrips),[0,1,1]);
 assert.equal(report(delivered).shortage,0);
 assert.equal(report(delivered).fulfilled,4);
 assert.equal(delivered.freight.nodes[door].stock,2);
 const returned=r.full(delivered);
 assert.equal(report(returned).completed,4);
 assert.equal(report(returned).lastShift.heavyEvents,0);
 assert.equal(report(returned).requested,4);
});

test('verified household move and birth affect the receiving district, not a second daily basket',t=>{
 const r=fixture(t), a=r.full(r.initial),at=a.nowMs;
 const members=['A','child-A'].map(cid=>({cid,generation:1}));
 r.change('move',at,{householdId:'family-A',members,departureVerified:true,
  dependentTransferVerified:true,consents:[{...members[0],eventId:'demo.0',expectedRevision:0,
   worldMs:at,consented:true}],housing:{eventId:'demo.0',worldVersion:2,
   epochId:'synthetic.activity',processedWorldMs:at,actualHouseholdOccupancyVerified:true,
   actualHouseholdId:'family-A',members,actualHome:'flat-C',district:r.east,actualBeds:2,
   currentTenure:'public-occupancy'}});
 r.change('birth',at,{householdId:'family-B',birthRegistrationVerified:true,
  parents:[{cid:'B',generation:1}],child:{cid:'E',generation:1,ordinal:5,sourceBirthMs:at}});
 const b=r.full(a);
 assert.equal(report(b).population,5);
 assert.equal(report(b).lastShift.newMeals,1);
 assert.equal(report(b).requested,5);
 assert.equal(b.freight.nodes[door].stock,1);
 assert.equal(load(b,r.west).residents,0);
 assert.equal(load(b,r.east).residents,5);
 // District building intensities differ. Compare the same district at
 // the same hour against its unchanged household roster.
 const control=fixture(t);
 const unchanged=control.full(control.full(control.initial));
 assert.ok(load(b,r.east).waterL>load(unchanged,r.east).waterL);
 assert.ok(load(b,r.west).waterL<load(unchanged,r.west).waterL);
 const c=r.full(b);
 assert.equal(report(c).lastShift.planned,1);
 assert.equal(report(c).completed,3);
 const d=r.full(c),e=r.full(d),f=r.full(e);
 assert.equal(report(d).requested,5);
 assert.equal(report(e).requested,10);
 assert.equal(report(f).requested,10);
 assert.equal(report(f).fulfilled+report(f).shortage,10);
});

test('one car user, a busy passenger and a limited municipal crew cannot be reused',t=>{
 const r=fixture(t),opening=r.opening(startMs);
 opening.privateCarCids=['A'];opening.busyCids=['B'];
 opening.alarmCounters={[r.west]:2};
 const a=r.full(r.initial,opening);
 assert.equal(report(a).entered,0);
 assert.equal(report(a).requested,4);
 assert.equal(report(a).lastShift.alarms,1);
 assert.equal(a.depots[0].last.used.waterL,
  a.depots[0].states.reduce((n,s)=>n+s.last.waterL.served,3000));
 const b=r.full(a);
 assert.equal(report(b).lastShift.alarms,0);
 assert.equal(district(b,r.west).last.called,0);
 assert.equal(district(b,r.west).last.response.served,1);
});

test('no phantom coverage, skipped snapshots, regressed clocks or invalid mid-shift plans',t=>{
 const r=fixture(t),s=r.initial,o=r.opening(startMs);
 assert.throws(()=>createDistrictCycle({...s,locations:{...s.locations,19:r.east}}),/endpoint/);
 assert.throws(()=>createDistrictCycle({...s,depots:[...s.depots,s.depots[0]]}),/repeated/);
 assert.throws(()=>createDistrictCycle({...s,coverage:{...s.coverage,[r.west]:{roadM2:0}}}),/survey/);
 assert.throws(()=>r.step(s,2*shiftMs,o),/intermediate/);
 assert.throws(()=>r.step(s,1),/opening/);
 assert.throws(()=>r.step(s,1,{...o,cities:{0:{received:{waterL:1}}}}));
 assert.throws(()=>r.step(s,1,{...o,alarmCounters:{bad:0}}));
 const bad=saved(o);
 bad.bindings[0].outbound.atMs+=300;
 bad.bindings[0].outbound.to='missing';
 assert.throws(()=>r.step(s,1,bad),/unserved/);
 const a=r.step(s,10,o);
 assert.throws(()=>r.step(a,1),/regressed/);
 assert.throws(()=>r.step(a,20,o),/opening/);
 const b=r.step(a,shiftMs);
 assert.throws(()=>r.full(b,o),/clock/);
 const current=r.opening(b.nowMs);
 assert.throws(()=>r.full(b,{...current,family:{...current.family,epochId:'synthetic.other'}}),/stale/);
 assert.throws(()=>r.full(b,{...current,family:{...current.family,revision:0}}),/stale/);
 assert.equal(report(s).requested,0);
});

test('two connections, closing at an open vehicle door, exact retries, rollback and restart',t=>{
 const r=fixture(t),dir=mkdtempSync(join(tmpdir(),'district-cycle-')),file=join(dir,'test.db');
 const db=new DatabaseSync(file),other=new DatabaseSync(file);
 t.after(()=>{if(db.isOpen)db.close();other.close();rmSync(dir,{recursive:true,force:true})});
 const a=open(db,r.initial,r.cross),b=open(other,r.initial,r.cross);
 const first={expectedRevision:0,nowMs:startMs+128468,opening:r.opening(startMs)};
 const done=a.apply(first);
 assert.equal(done.report.waiting,1);
 const retry=saved(first);
 retry.opening=Object.fromEntries(Object.entries(retry.opening).reverse());
 assert.equal(b.apply(retry).replay,true);
 assert.throws(()=>b.apply({...first,nowMs:first.nowMs+1}),/conflicting/);
 assert.throws(()=>b.apply({...first,expectedRevision:1}),/opening/);
 db.close();
 const restored=open(other,r.initial,r.cross);
 assert.equal(restored.read().revision,1);
 const end={expectedRevision:1,nowMs:startMs+shiftMs};
 other.exec("CREATE TEMP TRIGGER fail BEFORE UPDATE ON main.district_cycle BEGIN SELECT RAISE(ABORT,'disk'); END;");
 assert.throws(()=>restored.apply(end),/disk/);
 assert.equal(restored.read().revision,1);
 assert.equal(report(restored.read().state).waiting,1);
 other.exec('DROP TRIGGER temp.fail');
 assert.equal(restored.apply(end).revision,2);
 assert.deepEqual(saved(restored.read().state),saved(r.full(r.initial,first.opening)));
 assert.equal(restored.apply(end).replay,true);
 assert.throws(()=>restored.apply(first),/conflicting/);
 const changed=saved(r.initial);
 changed.coverage[r.east].buildings++;
 assert.throws(()=>open(other,changed,r.cross),/scenario/);
});

test('reject unrelated databases before creating tables',t=>{
 const r=fixture(t),db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec('CREATE TABLE unrelated(v INTEGER)');
 assert.throws(()=>open(db,r.initial,r.cross),/dedicated/);
 assert.deepEqual(db.prepare('SELECT name FROM sqlite_schema').all().map(x=>x.name),['unrelated']);
});

test('a shared shop allocates actual stock in rotation and cannot fulfill two districts with the same meal',t=>{
 const r=fixture(t);
 const s=saved(r.initial);
 s.freight.nodes[door].stock=1;
 s.freight.initial.meals=1;
 const early=r.step(s,0,r.opening(startMs));
 const rows=report(early).foodByDistrict;
 assert.deepEqual(rows.map(x=>x.shortage),[1,2]);
 assert.equal(report(early).fulfilled,1);
 let next=r.step(early,shiftMs);
 next=r.full(next);
 assert.deepEqual(report(next).foodByDistrict.map(x=>x.shortage),[0,0]);
 for(let i=0;i<3;i++)next=r.full(next);
 assert.deepEqual(report(next).foodByDistrict.map(x=>x.shortage),[0,1]);
 assert.equal(report(next).fulfilled,7);
 assert.equal(report(next).shortage,1);
 assert.equal(report(next).requested,8);
});

test('seven days, 42 shifts and 210 reloads agree at every boundary even after stock runs out',t=>{
 const r=fixture(t);
 let fast=r.initial,slow=saved(r.initial);
 for(let i=0;i<42;i++){
  const at=startMs+i*shiftMs,opening=r.opening(at);
  for(const item of opening.bindings){
   item.outbound.atMs=startMs+Math.floor(i/6)*86400000;
   item.inbound.atMs=item.outbound.atMs+10*3600000;
  }
  fast=r.full(fast,opening);
  for(let k=1;k<=5;k++)
   slow=saved(advance(slow,{opening:k===1?opening:undefined,nowMs:at+k*shiftMs/5},r.cross));
  assert.deepEqual(slow,saved(fast));
 }
 const end=report(slow);
 assert.deepEqual([end.entered,end.completed,end.waiting,end.riding],[28,28,0,0]);
 // Starting at 08:00 crosses seven local midnights, so there are eight
 // daily requests including the opening basket. Only five batches exist.
 assert.deepEqual([end.requested,end.fulfilled,end.shortage],[32,30,2]);
 assert.deepEqual(end.foodByDistrict.map(row=>row.shortage),[1,1]);
 assert.equal(slow.freight.nodes[19].stock,0);
});
