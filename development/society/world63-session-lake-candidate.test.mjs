import assert from 'node:assert/strict';
import test from 'node:test';
import {create,act} from './model.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
import {stageWorld63SessionLakeExposure} from './world63-session-lake-candidate.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {lakeFooting} from '../../site/city2d-geometry.js';

const base=1700000000000,at=base+5*60_000,revision=17;
const epochId='national-initial-world.formal.v2';
const world=expand(region(simulate(12)),12,()=>{});
const lakeX=(coreI+1)*width,lakeY=streetTop(coreJ+1);
const middle=[lakeX+420,lakeY+343],west=[lakeX+316,lakeY+343],onLand=[lakeX+420,lakeY+250];
const id='fixture-session-lake-proof';
const api='/api/world/world63/society',origin='https://world63-session-lake.invalid';

async function fixture(){
 const env=sandbox(),app=world63OwnerEntry({});
 const clock={worldMs:at,rate:50,paused:false,revision};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const {db,XILE_DB}=env;
 const current=await guest(db,2200),neighbor=await guest(db,3300),legacy=await guest(db,4400);
 const state=create(at);
 for(const u of [current,neighbor,legacy])act(state,u.id,{type:'stride',run:false});
 Object.assign(state.people[current.id],{cid:'registered-virtual-character-1',generation:4,health:9,fitness:40,
  vitals:{natural:0,protection:{key:'fixture-coat',max:12,durability:12}}});
 Object.assign(state.people[neighbor.id],{cid:'registered-virtual-character-2',generation:2});
 const receipt=(command,requestId,version,at)=>XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('',requestId,command,0,version,at);
 await XILE_DB.batch(writeState(XILE_DB,state,1));
 await XILE_DB.batch([receipt('initial-national-world',epochId,2,base),
  ...writeState(XILE_DB,state,2,(await readState(XILE_DB)).previous)]);
 const req=(u,path='',body)=>new Request(origin+api+path+'?uid='+neighbor.id+'&cid=client-hint&generation=99',{
  method:body?'POST':'GET',headers:{Origin:origin,Cookie:u?'__Host-xile_session='+u.token:'',
   'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
  ...(body?{body:JSON.stringify(body)}:{})});
 const stage=(u,engine,ref=id)=>stageWorld63SessionLakeExposure(req(u),env,ref,engine);
 const send=(...params)=>app.fetch(req(...params),env);
 const receipts=()=>db.prepare('SELECT * FROM society_receipts ORDER BY version').all();
 const persist=(proposal,prior)=>XILE_DB.batch([
  receipt(proposal.receipt.command,proposal.receipt.requestId,proposal.expectedVersion+1,proposal.at),
  ...writeState(XILE_DB,proposal.state,proposal.expectedVersion+1,prior.previous)]);
 return {db,env,current,neighbor,legacy,clock,stage,send,receipts,persist,head:()=>readState(XILE_DB)};
}

// Test engine supplies independent fixed-time segments produced from its own
// scene. In particular, it does not synthesize them from UI presence, account
// identity lookup or fields the candidate provides to the lookup.
function testEngine(principal,head,{hook,overrides={},motionOverrides={}}={}){
 const record=Object.freeze({
  eventId:id,op:'lake-exposure',expectedVersion:head.version,clockRevision:revision,
  epoch:Object.freeze({id:epochId,at:base}),actor:Object.freeze({...principal}),...overrides,
  motion:Object.freeze({
   kind:'continuous-foot-immersion',room:'street',from:base,at:head.state.now,sequence:1,
   segments:Object.freeze([
    {from:base,to:base+60_000,start:west,end:middle,motion:'linear'},
    {from:base+60_000,to:head.state.now,start:middle,end:middle,motion:'held'}
   ]),
   ...motionOverrides
  })
 });
 let lookups=0;
 return {officialWorld:world,get lookups(){return lookups},async lookup(ref){
  lookups++;
  assert.ok(Object.isFrozen(ref)&&Object.isFrozen(ref.actor)&&Object.isFrozen(ref.epoch));
  assert.deepEqual(Object.keys(ref).sort(),['actor','clockRevision','epoch','eventId','expectedVersion','op']);
  if(hook)await hook();
  return ref.eventId===id?structuredClone(record):null
 }};
}
const principal=(h,u)=>({uid:u.id,cid:h.state.people[u.id].cid,generation:h.state.people[u.id].generation});

test('existing formal session + independent continuous proof stages once; actual 63-city read shows its nonlethal result after fixture commit',async()=>{
 const f=await fixture();
 try{
  const before=await f.head(),subject=principal(before,f.current);
  const engine=testEngine(subject,before);
  assert.equal(lakeFooting(world.at(...middle),...middle).kind,'deep');
  const result=await f.stage(f.current,engine);
  assert.equal(result.applied,true);
  assert.deepEqual(result.fence,{actor:subject,epoch:{id:epochId,at:base},clockRevision:revision});
  assert.equal(result.expectedVersion,before.version);
  assert.equal(result.receipt.delta,0);
  const audit={eventId:id,op:'lake-exposure',actor:subject,epoch:{id:epochId,at:base},
   clockRevision:revision,expectedVersion:before.version};
  assert.deepEqual(JSON.parse(result.receipt.command),audit);
  assert.ok(world63LifeUnchanged(world63LifeSnapshot(before.state),result.state));
  assert.deepEqual(await f.head(),before,'staging itself has no writes');
  assert.equal(f.receipts().length,1);
  await f.persist(result,before);
  const after=await f.head();
  assert.equal(after.version,before.version+1);
  const view=await (await f.send(f.current)).json();
  assert.equal(view.me.sceneCondition.health.value,1);
  assert.deepEqual(view.me.sceneCondition.protection,{value:12,max:12});
  assert.equal(view.me.sceneHazard,undefined);
  assert.equal(view.account.deposit,2200);
  assert.deepEqual(after.state.people[f.neighbor.id],before.state.people[f.neighbor.id]);
  assert.deepEqual(after.state.people[f.legacy.id],before.state.people[f.legacy.id]);
  assert.equal(after.state.people[f.current.id].cid,subject.cid);
  assert.equal(after.state.people[f.current.id].generation,subject.generation);
  assert.equal(engine.lookups,1);
  const already=testEngine(subject,after);
  assert.equal((await f.stage(f.current,already)).reason,'stale-or-replayed');
  assert.equal(f.receipts().length,2);
  const logged=f.receipts().find(r=>r.request_id===result.receipt.requestId);
  assert.deepEqual(JSON.parse(logged.command),audit,'stored compact proof metadata is independently comparable');
  assert.equal(logged.version,audit.expectedVersion+1);
  assert.equal(logged.actor,'','internal event is not a participant-facing transaction');
 }finally{f.db.close()}
});

test('proof for an earlier generation, earlier CID, another own-session character, or another initialization cannot touch the current life',async()=>{
 const f=await fixture();
 try{
  const snap=await f.head(),a=principal(snap,f.current),b=principal(snap,f.neighbor);
  const cases=[
   [f.current,{...a,generation:a.generation-1}], // valid-looking world/clock with obsolete generation
   [f.current,{...a,cid:'prior-persisted-cid'}],
   [f.neighbor,a], // session in request intentionally claims another identity
   [f.current,b],
   [f.current,a,{epoch:{id:epochId,at:base-1}}],
   [f.current,a,{epoch:{id:'national-initial-world.formal.v1',at:base}}]
  ];
  for(const [requestActor,recordActor,overrides] of cases){
   const result=await f.stage(requestActor,testEngine(recordActor,snap,{overrides}));
   assert.deepEqual(result,{applied:false,reason:'proof-not-for-current-life'});
  }
  const extendsPastEpoch=testEngine(a,snap,{motionOverrides:{
   from:base-1,segments:[{from:base-1,to:at,start:middle,end:middle,motion:'held'}]
  }});
  assert.equal((await f.stage(f.current,extendsPastEpoch)).reason,'proof-precedes-world-epoch');
  assert.deepEqual(await f.head(),snap);
  assert.equal(f.receipts().length,1);
 }finally{f.db.close()}
});

test('boarding and parking receipts cannot enter the water pipeline even if their identity and trace happen to match',async()=>{
 const f=await fixture();
 try{
  const initial=await f.head(),a=principal(initial,f.current);
  for(const overrides of [
   {op:'park'},{op:'depart'},{op:'board'},{eventId:'a-second-private-event'},
   {expectedVersion:initial.version-1},{clockRevision:revision+1}
  ]){
   const engine=testEngine(a,initial,{overrides});
   assert.equal((await f.stage(f.current,engine)).reason,'mismatched-scene-receipt');
   assert.equal(engine.lookups,1);
  }
  assert.deepEqual(await f.head(),initial);
  assert.equal(f.receipts().length,1);
 }finally{f.db.close()}
});

test('presence, exact identity, or a land pose never substitutes for the independently verified path; legacy life is not created',async()=>{
 const f=await fixture();
 try{
  const initial=await f.head(),subject=principal(initial,f.current),engine=testEngine(subject,initial);
  const sourcePose={room:'street',x:middle[0],y:middle[1]};
  assert.equal((await f.send(f.current,'/presence',sourcePose)).status,200);
  assert.equal((await f.stage(f.current)).reason,'no-trusted-path');
  assert.equal((await f.stage(f.current,engine,'unknown-test-exposure')).reason,'unverified-or-stale-path');
  assert.equal((await f.stage(f.legacy,engine)).reason,'character-unbound');
  assert.equal((await f.stage(null,engine)).reason,'sign-in-required');
  const crossesLand=testEngine(subject,initial,{motionOverrides:{
   segments:[{from:base,to:at,start:onLand,end:middle,motion:'linear'}]
  }});
  assert.equal((await f.stage(f.current,crossesLand)).reason,'not-continuously-in-real-deep-water');
  assert.equal((await f.send(f.current,'/lake-exposure',{type:'lakeExposure',request:id})).status,404);
  assert.equal((await f.send(f.current,'',{type:'lakeExposure',request:id})).status,409);
  assert.equal(engine.lookups,1);
  assert.deepEqual(await f.head(),initial);
  assert.equal(f.receipts().length,1);
 }finally{f.db.close()}
});

test('the same evidence is held on pause or clock revision change and rejected if world version moves while waiting',async()=>{
 const f=await fixture();
 try{
  const initial=await f.head(),subject=principal(initial,f.current);
  const paused=testEngine(subject,initial,{hook:()=>Object.assign(f.clock,{rate:0,paused:true})});
  assert.equal((await f.stage(f.current,paused)).reason,'world-paused');
  assert.equal((await f.stage(f.current,paused)).reason,'world-paused');
  assert.equal(paused.lookups,1);
  Object.assign(f.clock,{rate:50,paused:false});
  const changedClock=testEngine(subject,initial,{hook:()=>f.clock.revision++});
  assert.equal((await f.stage(f.current,changedClock)).reason,'scene-authority-changed');
  assert.equal(f.receipts().length,1);
  f.clock.revision=revision;
  f.clock.worldMs++;
  const aheadOfHead=testEngine(subject,initial);
  assert.equal((await f.stage(f.current,aheadOfHead)).reason,'world-head-unsynced');
  assert.equal(aheadOfHead.lookups,0);
  f.clock.worldMs=at;
  const changedHead=testEngine(subject,initial,{hook:async()=>{
   const response=await f.send(f.neighbor,'',{type:'stride',run:false,request:'fixture-head-moved'});
   assert.equal(response.status,200);
  }});
  assert.equal((await f.stage(f.current,changedHead)).reason,'scene-authority-changed');
  const after=await f.head();
  assert.equal(after.version,initial.version+1);
  assert.deepEqual(after.state.people[f.current.id],initial.state.people[f.current.id]);
  assert.equal(f.receipts().length,2,'only initialization and the unrelated existing action');
 }finally{f.db.close()}
});

test('an unrelated committed formal action after staging makes the real receipt CAS roll back the staged effect',async()=>{
 const f=await fixture();
 try{
  const before=await f.head(),engine=testEngine(principal(before,f.current),before);
  const candidate=await f.stage(f.current,engine);
  assert.equal(candidate.applied,true);
  assert.equal((await f.send(f.neighbor,'',{type:'stride',run:false,request:'fixture-new-head'})).status,200);
  const newer=await f.head();
  assert.throws(()=>f.persist(candidate,before),/society_conflict/);
  assert.deepEqual(await f.head(),newer);
  assert.equal(newer.state.people[f.current.id].health,9);
  assert.ok(!f.receipts().some(r=>r.request_id===candidate.receipt.requestId));
 }finally{f.db.close()}
});
