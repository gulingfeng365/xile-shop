import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {createMotionCommit} from './motion-commit.mjs';
import {applyVitalEvent,actorVitals} from './vitals.mjs';

const at=1802479753842;
async function fixture(){
 const env=sandbox(), a=await guest(env.db), controls={time:at,paused:false,revision:3};
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs:controls.time,paused:controls.paused,rate:controls.paused?0:50,revision:controls.revision})};
 const body={now:at,people:{[a.id]:{fitness:50,health:100,caravan:{condition:90}}},firms:[],npcs:[],cases:[],projects:[]};
 await env.XILE_DB.batch(writeState(env.XILE_DB,body,1));
 const frame='road.sample.001';
 const resolveFrame=async(id,state,a)=>id===frame?{eventId:frame,revision:a.revision,worldMs:a.worldMs,baseVersion:a.version}:null;
 const applyFrame=(next,stage)=>{
  if(stage.eventId!==frame)throw Error('reject bad provenance');
  applyVitalEvent(next.people[a.id],{kind:'environment',points:43,healthFloor:0});
  next.people[a.id].caravan.condition-=7;
  return {ok:true,changed:true};
 };
 const person=async()=>(await readState(env.XILE_DB)).state.people[a.id];
 const count=()=>env.db.prepare("SELECT count(*) n FROM society_receipts WHERE request_id LIKE 'motion:v1:%'").get().n;
 const balance=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit;
 return {env,a,controls,frame,resolveFrame,applyFrame,person,count,balance};
}
test('trusted frame commits health, vehicle condition and exact stable receipt together',async()=>{
 const m=await fixture();try{
  const r=createMotionCommit(m);
  assert.deepEqual(await r(m.env,{eventId:m.frame,hurt:999}),{ok:false,code:'invalid-frame-id'});
  assert.deepEqual(await r(m.env,'unknown.000'),{ok:false,code:'unverified-frame'});
  assert.equal(m.count(),0);
  const previousBalance=m.balance();
  const results=await Promise.all([r(m.env,m.frame),r(m.env,m.frame)]);
  assert.equal(results.filter(x=>x.ok&&!x.replayed).length,1);
  assert.equal(results.filter(x=>x.ok&&x.replayed).length,1);
  const p=await m.person();assert.equal(actorVitals(p).health,87);assert.equal(p.caravan.condition,83);
  assert.equal(m.count(),1);assert.equal(m.balance(),previousBalance);
 }finally{m.env.db.close()}
});
test('clock pause and stale revision refuse a valid frame without changes',async()=>{
 const m=await fixture();try{
  const r=createMotionCommit(m);
  m.controls.paused=true;assert.equal((await r(m.env,m.frame)).code,'paused');
  m.controls.paused=false;
  const stale=createMotionCommit({...m,resolveFrame:async(...args)=>({...await m.resolveFrame(...args),revision:1})});
  assert.equal((await stale(m.env,m.frame)).code,'unverified-frame');
  const races=createMotionCommit({...m,applyFrame:(...a)=>{m.controls.paused=true;return m.applyFrame(...a)}});
  assert.equal((await races(m.env,m.frame)).code,'paused');
  assert.equal((await m.person()).health,100);assert.equal(m.count(),0);
 }finally{m.env.db.close()}
});
test('a failed D1 entity write rolls back receipt, injuries and vehicle condition as one unit',async()=>{
 const m=await fixture();try{
  const r=createMotionCommit(m);
  m.env.db.exec("CREATE TRIGGER fixture_abort BEFORE INSERT ON society_entities WHEN NEW.revision=2 BEGIN SELECT RAISE(ABORT,'fixture durable write failed'); END;");
  await assert.rejects(r(m.env,m.frame),/fixture durable write failed/);
  const p=await m.person();assert.equal(p.health,100);assert.equal(p.caravan.condition,90);
  assert.equal(m.count(),0);
  m.env.db.exec('DROP TRIGGER fixture_abort');
  assert.equal((await r(m.env,m.frame)).ok,true);
 }finally{m.env.db.close()}
});
