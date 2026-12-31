import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState,readState} from '../development/society/storage.mjs';
import worker from '../development/society/worker.mjs';
import {cabLegs} from '../site/city2d-cab-route.js';
const id='12345678-1234-4234-8234-123456789abc';
test('actual isolated Worker: protected registry, one reservation, charge replay, low-balance rollback, arrival and persisted vehicle position',async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 assert.equal(db.prepare('PRAGMA database_list').get().file,'');
 env.WORLD63_DUAL_PHASE='isolated-v1';
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:33000000000,worldMs:1700000000000,paused:false,rate:1.5};
 env.WORLD_CLOCK={fetch:()=>Response.json(clock)};
 const a=await guest(db,30),b=await guest(db,5),s=create(clock.worldMs);
 for(const actor of [a,b])s.people[actor.id]={...newBlankPlayer(),cid:'cab-isolated-'+actor.id,generation:2};
 s.cabFleetPilot={scope:'isolated-cab-pilot-v1',vehicles:[{id,mode:'出租车',city:0,ownerKind:'enterprise',operatorId:'pilot-operator',licensed:true,serviceStatus:'active',stopIndex:1,seats:4}]};
 XILE_DB.batch(writeState(XILE_DB,s,7));
 const positions=new Map();
 function place(actor,index,point=cabLegs[index].point){positions.set(actor.id,{index,point});const {x,y}=point;db.prepare('INSERT OR REPLACE INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)').run(actor.id,'street',Math.round(x),Math.round(y),0,Date.now(),'cabtest')}
 const req=async(actor,cmd)=>{
  if(positions.has(actor.id)){const p=positions.get(actor.id);place(actor,p.index,p.point);}
  const origin='https://cab-pilot-proof.invalid';
  const res=await worker.fetch(new Request(origin+'/api/world/society',{headers:{origin,'Content-Type':'application/json',cookie:'trial_id='+actor.token},
   ...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})}),env);
  return {status:res.status,data:await res.json()};
 };
 const command=(op,fields={})=>({type:'xl32Cab',op,generation:2,request:crypto.randomUUID(),...fields});
 const call=(i)=>command('call',{mode:'出租车',from:cabLegs[i].name,to:cabLegs[1-i].name});
 const move=(motion)=>{clock.worldMs+=Math.ceil((motion-clock.motionMs)*clock.rate);clock.motionMs=motion;};
 place(a,0);place(b,0);
 assert.equal((await req(a,call(0))).status,409);
 env.XL32_CAB='isolated-v1';
 assert.equal((await req(a)).data.xl32CabAvailable,true);
 const accepted=await req(a,call(0));assert.equal(accepted.status,200,accepted.data.error);
 const q=accepted.data.me.cabJourney;assert.equal(q.vehicleId,id);assert.equal(accepted.data.account.deposit,30);
 const competing=await req(b,call(0));assert.equal(competing.status,409);assert.match(competing.data.error,/暂无空车/);
 const board=command('board',{id:q.id,quoteId:q.quoteId,fare:q.fare});
 assert.equal((await req(a,board)).status,409);
 move(q.plan.until);place(a,0);
 const wrongDoor=await req(a,board);assert.equal(wrongDoor.status,409);assert.match(wrongDoor.data.error,/实际车辆侧门/);
 assert.equal((await req(a)).data.account.deposit,30);place(a,0,q.boardDoor);
 const boarded=await req(a,board);assert.equal(boarded.status,200,boarded.data.error);
 assert.equal(boarded.data.account.deposit,24);
 const replay=await req(a,board);assert.equal(replay.status,200,replay.data.error);assert.equal(replay.data.account.deposit,24);
 const ride=(await req(a)).data.me.cabJourney;
 assert.equal(ride.id,q.id);assert.equal(ride.vehicleId,id);assert.equal((await req(a,command('arrive',{id:q.id}))).status,409);
 move(ride.plan.until);const arr=await req(a,command('arrive',{id:q.id}));assert.equal(arr.status,200,arr.data.error);assert.equal(arr.data.account.deposit,24);
 assert.equal(arr.data.me.cabArrival.to,cabLegs[1].name);assert.deepEqual(arr.data.me.cabArrival.point,ride.exitDoor);
 const state=await readState(XILE_DB);assert.equal(state.state.cabFleetPilot.vehicles[0].stopIndex,1);assert.equal(state.state.cabFleetPilot.vehicles[0].reservation,undefined);
 place(b,1);const poor=await req(b,call(1));assert.equal(poor.status,200,poor.data.error);
 const p=poor.data.me.cabJourney;assert.equal(p.plan.until,clock.motionMs);place(b,1,p.boardDoor);
 const poorBoard=await req(b,command('board',{id:p.id,quoteId:p.quoteId,fare:p.fare}));assert.equal(poorBoard.status,409);
 const restored=await req(b);assert.equal(restored.data.account.deposit,5);assert.equal(restored.data.me.cabJourney.state,'waiting');assert.equal(restored.data.me.cabReceipt,undefined);
 assert.equal((await req(b,command('cancel',{id:p.id}))).status,200);
 assert.equal((await req(b)).data.account.deposit,5);
});
