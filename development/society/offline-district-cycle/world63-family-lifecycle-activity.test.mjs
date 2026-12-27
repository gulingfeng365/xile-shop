import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {isolatedFamilyLifecycle,familyLifecycleAuthority as owner} from './world63-family-lifecycle.mjs';
import {projectFamilyActivity as activity} from './world63-family-lifecycle-activity.mjs';
import {familyActivityFixture as fixture} from './world63-family-lifecycle-activity.fixture.mjs';

const worldMs=Date.UTC(2026,11,27,15,59);
const ref=cid=>({cid,generation:1});
function start(t,inputs=fixture(worldMs)) {
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const store=isolatedFamilyLifecycle(db,inputs.seed,owner);
  function event(type) {
    const s=store.read();
    return {type,synthetic:true,formal:false,verified:true,epochId:s.epochId,epochAt:s.epochAt,
      worldVersion:s.worldVersion+1,processedWorldMs:s.processedWorldMs,expectedRevision:s.revision,
      eventId:'e'+s.revision,sourceRef:'source'+s.revision};
  }
  function apply(e) {
    const result=store.apply(e,owner);
    assert.equal(result.ok,true,result.code);
    return store.read();
  }
  return {store,event,apply,bindings:inputs.bindings};
}

test('unique commuters, stable trip IDs, explicit outbound and next-day return without duplicate meals',t=>{
  const {store,event,apply,bindings}=start(t);
  const before=store.read(), endMs=bindings[0].inbound.atMs;
  const first=activity(before,{worldMs,endMs,bindings:[...bindings,bindings[0]]});
  assert.equal(first.population,4);
  assert.equal(first.mealDemand,4);
  assert.deepEqual(first.districts.D1,{population:2,households:1,mealDemand:2,commuters:1});
  assert.deepEqual(first.arrivals.map(r=>[r.cid,r.atMs,r.service]),[['A',worldMs,'work'],['B',worldMs,'work']]);
  const both=activity(before,{worldMs,endMs:endMs+1,bindings:[...bindings].reverse()});
  assert.equal(both.arrivals.length,4);
  assert.equal(both.districts.D1.commuters,1);
  assert.deepEqual(both.arrivals.slice(0,2),first.arrivals);
  assert.equal(both.mealDemand,4);
  assert.deepEqual(before,store.read());
  const after=apply({...event('advance'),processedWorldMs:endMs});
  const back=activity(after,{worldMs:endMs,bindings});
  assert.deepEqual(back.arrivals,both.arrivals.slice(2));
  assert.equal(back.mealDay,first.mealDay+1);
  assert.equal(back.arrivals[0].from,'job');
  assert.equal(back.arrivals[0].to,'home');
  assert.equal(back.arrivals[0].service,'home');
  assert.equal(activity(after,{worldMs:endMs,bindings:bindings.map(({inbound,...x})=>x)}).arrivals.length,0);
  assert.deepEqual(activity(after,{worldMs:endMs,bindings:bindings.map(({outbound,...x})=>x)}),back);
});

test('busy and private vehicle exclusions do not reduce district population or food demand',t=>{
  const {store,bindings}=start(t), s=store.read();
  const x=activity(s,{worldMs,bindings,privateCarCids:['A'],busyCids:['B','A']});
  assert.equal(x.arrivals.length,0);
  assert.equal(x.districts.D1.commuters,0);
  assert.equal(x.mealDemand,4);
  const y=activity(s,{worldMs,bindings,busyCids:['B']});
  assert.deepEqual(y.arrivals.map(r=>r.cid),['A']);
  const b=bindings[0];
  for(const change of [{cid:'child-A'},{generation:2},{assignmentId:'shift-B'},
    {homeId:'flat-B'},{district:'D2'},{cid:'absent'}]) {
    assert.equal(activity(s,{worldMs,bindings:[{...b,...change}]}).arrivals.length,0);
  }
  const modified=fixture(worldMs);
  modified.seed.members[0].sourceBirthMs=null;
  modified.seed.members[2].current.lifeState='incapacitated';
  const blocked=start(t,modified);
  assert.equal(activity(blocked.store.read(),{worldMs,bindings}).arrivals.length,0);
});

test('moving invalidates the former commute immediately, then retirement and birth reproject',t=>{
  const inputs=fixture(worldMs,['district-A','district-B']);
  inputs.seed.members[0].sourceBirthMs=Date.UTC(1950,0,1);
  const {event,apply,bindings}=start(t,inputs);
  const move=event('move'), members=['A','child-A'].map(ref);
  const after=apply({...move,householdId:'family-A',members,departureVerified:true,
    dependentTransferVerified:true,consents:[{...ref('A'),eventId:move.eventId,expectedRevision:0,
      worldMs,consented:true}],housing:{eventId:move.eventId,worldVersion:move.worldVersion,
      epochId:move.epochId,processedWorldMs:worldMs,actualHouseholdOccupancyVerified:true,
      actualHouseholdId:'family-A',members,actualHome:'flat-C',district:'district-B',actualBeds:2,
      currentTenure:'public-occupancy'}});
  const migrated=activity(after,{worldMs,bindings});
  assert.deepEqual(Object.keys(migrated.districts),['district-B']);
  assert.equal(migrated.districts['district-B'].mealDemand,4);
  assert.deepEqual(migrated.arrivals.map(r=>r.cid),['B']);
  bindings[0]={...bindings[0],district:'district-B',homeId:'flat-C'};
  assert.equal(activity(after,{worldMs,bindings}).arrivals.length,2);
  const retired=apply({...event('retire'),member:ref('A'),retirementConfirmed:true,releasedAssignmentId:'shift-A'});
  assert.deepEqual(activity(retired,{worldMs,bindings}).arrivals.map(r=>r.cid),['B']);
  const born=apply({...event('birth'),householdId:'family-B',birthRegistrationVerified:true,
    parents:[ref('B')],child:{...ref('newborn'),ordinal:5,sourceBirthMs:worldMs}});
  const last=activity(born,{worldMs,bindings});
  assert.equal(last.districts['district-B'].mealDemand,5);
  assert.equal(last.population,5);
  assert.equal(last.arrivals.length,1);
});

test('invalid clock, overlapping assignments, duplicate member and inconsistent totals fail closed',t=>{
  const {store,bindings}=start(t), s=store.read();
  for(const options of [{worldMs:worldMs-1},{worldMs,endMs:worldMs}])
    assert.throws(()=>activity(s,options),/clock/);
  assert.throws(()=>activity(s,{worldMs,bindings:[...bindings,
    {...bindings[0],outbound:{...bindings[0].outbound,service:'other'}}]}),/conflicting departure/);
  const cloned=structuredClone(s);
  cloned.households[1].members[0].cid='A';
  assert.throws(()=>activity(cloned,{worldMs}),/member/);
  const wrong=structuredClone(s);
  wrong.districts.D1.people=3;
  assert.throws(()=>activity(wrong,{worldMs}),/district totals/);
  assert.deepEqual(store.read(),s);
});
