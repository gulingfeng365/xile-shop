import assert from 'node:assert/strict';
import {test} from 'node:test';
import {metro2ArrivalConfirmed,settleMetro2Arrival} from '../site/city2d-transit.js';
const ride={id:'2:1',to:'银杏路',generation:2};
const active={cid:'c1',generation:2,metro2Journey:ride};
const landed={cid:'c1',generation:2,metro2History:{id:ride.id,to:ride.to,at:123456}};
test('already committed arrival in another tab, no second arrival POST',async()=>{
 let posts=0;
 assert.deepEqual(await settleMetro2Arrival(ride,()=>landed,()=>{posts++;throw Error('duplicate')},'c1'),{me:landed});
 assert.equal(posts,0);
});
test('losing concurrent arrival sees the authoritative receipt',async()=>{
 let current=active,posts=0;
 const reply=await settleMetro2Arrival(ride,()=>current,async()=>{posts++;current=landed;return {error:'未找到此行程'}},'c1');
 assert.deepEqual(reply,{me:landed});assert.equal(posts,1);
});
test('first arrival uses accepted reply, never fabricates a result for failed requests',async()=>{
 assert.deepEqual(await settleMetro2Arrival(ride,()=>active,()=>({me:landed}),'c1'),{me:landed});
 assert.equal(await settleMetro2Arrival(ride,()=>active,()=>({error:'尚未到站'}),'c1'),null);
});
test('wrong identity, different route and a new active journey cannot qualify',async()=>{
 for(const me of [{...landed,cid:'c2'},{...landed,generation:3},{...landed,metro2History:{...landed.metro2History,to:'其他'}},{...landed,metro2Journey:{id:'new'}}]){
  assert.equal(metro2ArrivalConfirmed(ride,me,'c1'),false);
 }
 let current=active;
 assert.equal(await settleMetro2Arrival(ride,()=>current,()=>{current={...landed,cid:'c2'};return {me:landed}},'c1'),null);
 assert.equal(await settleMetro2Arrival(ride,()=>({...active,metro2Journey:{id:'new'}}),()=>{throw Error('must not post')},'c1'),null);
});

import worker,{hash} from '../development/society/worker.mjs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {metro2Cycle,metro2Gate,metro2SampleAtMotion} from '../site/city2d-corridors.js';
test('two real authenticated sessions share the Worker arrival without duplicate receipts',async t=>{
 const env=sandbox(),actor=await guest(env.db),token2=crypto.randomUUID();
 t.after(()=>env.db.close());
 env.db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(token2),actor.id);
 const motion=Math.floor(1802480000000/metro2Cycle)*metro2Cycle/50+500;
 const clock={worldMs:1700000000000,motionMs:motion,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const origin='https://metro-fixture.invalid';
 const send=async(token,path='',body=null)=>{
  const r=await worker.fetch(new Request(origin+'/api/world/society'+path,{
   method:body?'POST':'GET',headers:{cookie:'trial_id='+token,origin,'content-type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})}),env);
  return {status:r.status,body:await r.json()};
 };
 const service=metro2SampleAtMotion(motion);
 assert.equal((await send(actor.token,'/presence',{room:'metro-0:1',x:metro2Gate.x,y:metro2Gate.y,vehicle:false})).status,200);
 const boarding=await send(actor.token,'',{type:'metro2',op:'board',from:service.from,to:service.to,service:service.id,request:'shared-arrival-board'});
 assert.equal(boarding.status,200,JSON.stringify(boarding.body));
 const confirmed=boarding.body.me.metro2Journey;
 const fromSecond=(await send(token2)).body.me;
 assert.deepEqual(fromSecond.metro2Journey,confirmed);
 clock.worldMs+=Math.ceil((confirmed.until/50-motion)*1.5);clock.motionMs=confirmed.until/50;
 const a=await send(actor.token,'',{type:'metro2',op:'arrive',service:confirmed.id,request:'shared-arrival-first'});
 assert.equal(a.status,200);
 const fresh=(await send(token2)).body.me;
 let posts=0;
 const result=await settleMetro2Arrival(confirmed,()=>fresh,()=>{posts++;return null});
 assert.equal(result.me.metro2History.id,confirmed.id);
 assert.equal(posts,0);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(actor.id).n,2);
});
