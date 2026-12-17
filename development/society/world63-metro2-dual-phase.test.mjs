import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.mjs';
import {guest,sandbox} from './preview.mjs';
import {metro2Cycle,metro2Gate,metro2Sample,metro2SampleAtMotion,metro2Stops} from '../../site/city2d-corridors.js';
import {placeBlock,blockKey} from '../../site/city2d-grid.js';

test('isolated actual Worker boards at legacy 50, changes to 1.5 midjourney and only the original physical deadline settles once',async()=>{
 const env=sandbox(),actor=await guest(env.db);
 const base=Math.floor(1802480000000/metro2Cycle)*metro2Cycle,origin='https://metro-fixture.invalid';
 let time={worldMs:base+25000,rate:50,paused:false,revision:1};
 Object.assign(env,{WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:()=>Response.json(time)}});
 const send=async(path,body)=>{
  const req=new Request(origin+'/api/world/society'+path,{method:body?'POST':'GET',
   headers:{cookie:'trial_id='+actor.token,origin,'content-type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})});
  const out=await worker.fetch(req,env);return {status:out.status,body:await out.json()}
 };
 const request=(op,n,args)=>send('',{request:'metro2-test-'+n,type:'metro2',op,...args});
 const occupied=()=>env.db.prepare("SELECT json_extract(body,'$.metro2Journey') journey,json_extract(body,'$.metro2History') history FROM society_entities WHERE kind='people' AND entity_id=?").get(actor.id);
 const phase=(worldMs,motionMs,revision=2)=>({worldMs,motionMs,revision,rate:1.5,paused:false,protocol:'world63-dual-phase-v1'});
 try{
  const unit=metro2Sample(time.worldMs);
  assert.equal((await send('/presence',{room:'metro-0:1',x:metro2Gate.x,y:metro2Gate.y,vehicle:false})).status,200);
  const boarded=await request('board',1,{from:unit.from,to:unit.to,service:unit.id});
  assert.equal(boarded.status,200,JSON.stringify(boarded.body));
  const confirmed=JSON.parse(occupied().journey);
  assert.equal(confirmed.id,unit.id);assert.equal(confirmed.motionProtocol,undefined);
  assert.equal(confirmed.until,unit.until);
  const end=confirmed.until/50;
  time=phase(base+35000,end-1);
  assert.equal((await request('arrive',2,{service:unit.id})).status,409);
  assert.equal(JSON.parse(occupied().journey).id,unit.id);
  time=phase(base+35002,end);
  const arrive=await request('arrive',3,{service:unit.id});
  assert.equal(arrive.status,200,JSON.stringify(arrive.body));
  assert.equal(occupied().journey,null);
  assert.deepEqual(JSON.parse(occupied().history),{id:unit.id,to:unit.to,at:time.worldMs});
  assert.equal((await request('arrive',4,{service:unit.id})).status,409);
  assert.equal((await request('arrive',3,{service:unit.id})).body.replay,true);

  const [i,j]=placeBlock(0,60,4);
  const people=await send('/presence',{room:'metro-'+blockKey(i,j)+':1',x:metro2Gate.x,y:metro2Gate.y,vehicle:false});
  assert.equal(people.status,200);
  time=phase(base+36500,end+500);
  const wrong=metro2Sample(time.worldMs);
  const reverse=metro2SampleAtMotion(time.motionMs);
  assert.equal(reverse.from,metro2Stops[1]);assert.notEqual(reverse.id,wrong.id);
  assert.equal((await request('board',5,{from:reverse.from,to:reverse.to,service:wrong.id})).status,409);
  const {motionMs,...incomplete}=time;time=incomplete;
  assert.equal((await request('board',6,{from:reverse.from,to:reverse.to,service:reverse.id})).status,503);
  assert.equal(occupied().journey,null);
  time=phase(base+36500,motionMs);
  assert.equal((await request('board',7,{from:reverse.from,to:reverse.to,service:reverse.id})).status,200);
  assert.equal(JSON.parse(occupied().journey).motionProtocol,'world63-dual-phase-v1');
  assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id).deposit,2000);
 }finally{env.db.close()}
});
