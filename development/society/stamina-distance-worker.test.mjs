import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {endurance} from '../../site/city2d-body.js';
import {footGait} from '../../site/city2d-journey-guide.js';

test('isolated Worker keeps official old and young stride distance bounds across saved heartbeats',async()=>{
 const env=sandbox(),base=1_800_000_000_000,sec=50_000,dt=2.4;
 let now=base;env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 try{
  const old=(await guest(env.db)).id,young=(await guest(env.db)).id;
  const set=(id,cmd)=>processWorld(env,id,{request:crypto.randomUUID(),...cmd});
  for(const [id,age] of [[old,100],[young,29]])
   await set(id,{type:'avatar',age,height:170,gender:'女',build:0,hair:0,outfit:0});
  const initial=await readState(env.XILE_DB);
  for(const [id,fitness] of [[old,10],[young,100]])Object.assign(initial.state.people[id],{fitness,energy:70,health:100});
  await env.XILE_DB.batch(writeState(env.XILE_DB,initial.state,initial.version,initial.previous));
  const total={ [old]:0,[young]:0 },goals={ [old]:1000,[young]:3000 };
  const running=new Set([old,young]);
  for(const id of running)await set(id,{type:'stride',run:true});
  for(let step=0;running.size&&step<900;step++){
   const state=(await readState(env.XILE_DB)).state;
   for(const id of running){
    const p=state.people[id],b=endurance(p,now);
    if(!b.canRun){assert.ok(b.winded);running.delete(id);continue}
    total[id]+=footGait({wantsRun:true,moving:true,stride:b,seconds:dt}).pace*dt/24;
   }
   now=base+(step+1)*sec*dt;
   for(const id of running)await set(id,{type:'stride',run:true});
  }
  assert.equal(running.size,0);
  const latest=(await readState(env.XILE_DB)).state;
  for(const id of [old,young]){
   const p=latest.people[id];
   assert.ok(Math.abs(total[id]-goals[id])<1e-6,total[id]);
   assert.equal(p.health,100);
   assert.equal(p.avatar.since,base);
  }
 }finally{env.db.close()}
});
