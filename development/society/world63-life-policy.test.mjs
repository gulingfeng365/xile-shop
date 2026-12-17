import test from 'node:test';
import assert from 'node:assert/strict';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {writeState,readState} from './storage.mjs';

test('future terminal changes/removals and historical reversal fail closed, but injuries and NPC knockout persist',()=>{
 const people={a:{cid:'original',generation:2,health:39},b:{cid:'history',incident:{stage:'dead'},health:0}};
 const state={people,npcs:[{cid:'npc-1',health:73}]},base=world63LifeSnapshot(state);
 const next=structuredClone(state);
 next.people.a.health=10;next.npcs[0].health=0;next.npcs[0].knockedOutUntil=10;
 assert.equal(world63LifeUnchanged(base,next),true);
 for(const change of [
  s=>{s.people.a.health=0},
  s=>{s.people.a.incident={stage:'dead'}},
  s=>{s.people.a.generation++},
  s=>{delete s.people.a},
  s=>{delete s.people.b.incident;s.people.b.health=50},
  s=>{s.npcs[0].lifeStatus='deceased'},
  s=>{s.npcs[0].generation=2},
  s=>{s.npcs.pop()}
 ]){
  const wrong=structuredClone(next);change(wrong);
  assert.equal(world63LifeUnchanged(base,wrong),false);
 }
});

test('official running entry treats the deterministic worst case as treatment without replacing any character',async()=>{
 const env=sandbox(),now=1700000000000;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
 const app=world63OwnerEntry({}),base='https://world63-life-test.invalid',path='/api/world/world63/society';
 function send(token,command){
  return app.fetch(new Request(base+path,{method:command?'POST':'GET',headers:{
   Origin:base,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+token
  },...(command?{body:JSON.stringify(command)}:{})}),env)
 }
 const nativeRandom=crypto.getRandomValues;
 try{
  const a=await guest(env.db,300),b=await guest(env.db,200);
  const initial=create(now);
  act(initial,a.id,{type:'shop',firm:6,price:18});
  act(initial,b.id,{type:'shop',firm:6,price:18});
  Object.assign(initial.people[a.id],{cid:'current-person',health:17,generation:3,
   incident:{stage:'lastCall',number:1,arrival:now-50,start:now-2000,city:0,station:0,dir:1}});
  Object.assign(initial.people[b.id],{cid:'historic-person',health:0,generation:2,recordLife:['历史记录'],
    incident:{stage:'dead',number:2,city:0,station:0,dir:1,start:now-50000,detail:'既有档案'}});
  initial.nextIncident=2;
  await env.XILE_DB.batch(writeState(env.XILE_DB,initial,1));
  const before=await (await send(b.token)).json();
  assert.ok(before.worldLifePolicy,JSON.stringify(before));
  assert.equal(before.worldLifePolicy.mortality,'disabled');
  const inheritance=await send(b.token,{type:'continueLife',number:2,stage:'dead',heir:'new',name:'新角色',request:'never-continue'});
  assert.equal(inheritance.status,409);
  assert.match((await inheritance.json()).error,/暂停角色死亡与接续/);
  assert.equal((await readState(env.XILE_DB)).version,1);

  crypto.getRandomValues=a=>{a.fill(0);return a}; // isolate the worst outcome
  const response=await send(a.token,{type:'rideDecision',number:1,stage:'lastCall',choice:'refuse',request:'treatment-once',
   mortality:'enabled'});
  assert.equal(response.status,200);
  const committed=await response.json();
  assert.equal(committed.worldLifePolicy.mortality,'disabled');
  assert.equal(committed.life.report.stage,'hospital');
  assert.equal(committed.life.health,17);
  const {state,version}=await readState(env.XILE_DB);
  assert.equal(version,2);
  assert.equal(state.people[a.id].cid,'current-person');
  assert.equal(state.people[a.id].generation,3);
  assert.deepEqual(state.people[b.id].recordLife,['历史记录']);
  assert.equal(state.people[b.id].incident.stage,'dead');
  assert.equal(state.people[b.id].health,0);
  assert.equal(state.people[b.id].cid,'historic-person');
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 }finally{crypto.getRandomValues=nativeRandom;env.db.close()}
});
