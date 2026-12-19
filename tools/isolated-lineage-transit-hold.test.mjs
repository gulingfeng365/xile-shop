import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';
import {guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {confirmedFlight,flightGate,flightPlan} from '../site/city2d-aviation.js';
import {metro2Cycle,metro2Gate,metro2Sample} from '../site/city2d-corridors.js';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';

const now=Math.ceil(120*shiftMs/metro2Cycle)*metro2Cycle+25000;
const oldCid='old-enrolled-transit-role',nextCid='new-reserved-transit-role',event='isolated-terminal-transit';
const epoch='national-initial-world.formal.v2',fareId='original-boarding-proof';

async function setup(t,kind,{arrived=false}={}){
 const fixture=createIsolatedLineageHomeFixture(now),{env}=fixture,db=env.db;
 t.after(()=>db.close());
 const actor=await guest(db,1800),other=await guest(db,700);
 const s=create(now),unit=wards.findIndex(w=>w.city===0),rentCmd={type:'lease',unit};
 const delta=act(s,actor.id,rentCmd);assert.equal(delta,-60);
 const p=s.people[actor.id];Object.assign(p,{cid:oldCid,generation:2});
 const receipt=(by,id,cmd,amount,stamp)=>env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(by,id,typeof cmd==='string'?cmd:JSON.stringify(cmd),amount,stamp,s.now);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 await env.XILE_DB.batch([receipt('',epoch,'initial-national-world',0,2),...writeState(env.XILE_DB,s,2)]);
 await env.XILE_DB.batch([receipt(actor.id,'fixture-lease-before-trip',rentCmd,delta,3),...writeState(env.XILE_DB,s,3)]);
 let cmd,spot,amount,trip;
 if(kind==='flight'){
  cmd={type:'flight',origin:0,destination:1,model:0};
  const plan=flightPlan(cmd.origin,cmd.destination,cmd.model);assert.ok(plan);
  spot={room:plan.gate,x:flightGate.x,y:flightGate.y};
  amount=act(s,actor.id,cmd,undefined,spot);
  assert.equal(amount,-45);
  trip=structuredClone(p.flight);
  assert.ok(confirmedFlight({me:p,now},cmd),'existing paid flight could open its original scene before continuation');
 }else{
  const service=metro2Sample(now);
  assert.ok(service?.docked&&service.doors>=.8);
  cmd={type:'metro2',op:'board',from:service.from,to:service.to,service:service.id};
  spot={room:'metro-0:1',x:metro2Gate.x,y:metro2Gate.y};
  amount=act(s,actor.id,cmd,undefined,spot);
  assert.equal(amount,0);
  trip=structuredClone(p.metro2Journey);assert.equal(trip.id,service.id);assert.equal(trip.generation,2);
 }
 let version=4;
 await env.XILE_DB.batch([receipt(actor.id,fareId,cmd,amount,version),...writeState(env.XILE_DB,s,version)]);
 if(arrived){
  s.now=trip.until;fixture.clock(s.now);
  const action={type:'metro2',op:'arrive',service:trip.id};
  assert.equal(act(s,actor.id,action),0);assert.equal(p.metro2Journey,undefined);
  assert.equal(p.metro2History.id,trip.id);
  await env.XILE_DB.batch([receipt(actor.id,'verified-metro-arrival',action,0,++version),...writeState(env.XILE_DB,s,version)]);
 }
 // A historical fixture from an authoritative registry; no death simulation.
 const lease=p.lease,hash=createHash('sha256').update(JSON.stringify([actor.id,oldCid,2,epoch,now,lease.unit,lease.until])).digest('hex');
 p.leasedHomeBuild={leaseKey:hash,revision:1,diff:{floor:1}};
 p.deceased=true;p.lifeStatus='deceased';p.health=0;
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,++version));
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(event,actor.id,fixture.world,epoch,now,s.now,oldCid,2,JSON.stringify(lease),nextCid);
 const submit=who=>fixture.apply(new Request(fixture.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+(who??actor).token},
  body:JSON.stringify({event,world:fixture.world,nextCid})}));
 const table=f=>db.prepare('SELECT * FROM '+f+' ORDER BY rowid').all();
 const read=()=>readState(env.XILE_DB);
 const snapshot=()=>Object.fromEntries(['society_world','society_entities','society_receipts','bank_accounts'].map(x=>[x,table(x)]));
 const balance=()=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id).deposit;
 return {fixture,actor,other,trip,lease,submit,read,snapshot,balance,amount,table,kind,version};
}

(national?test:test.skip)('original free metro occupancy and paid aircraft receipt cannot follow a pending continuation',async t=>{
 for(const kind of ['metro','flight'])await t.test(kind,async sub=>{
  const q=await setup(sub,kind),before=q.snapshot(),initial=(await q.read()).state.people[q.actor.id];
  const key=kind==='metro'?'metro2Journey':'flight';
  assert.deepEqual(initial[key],q.trip);assert.equal(q.balance(),1800-60+q.amount);
  const originalFare=q.table('society_receipts').filter(x=>x.request_id===fareId);
  assert.equal(originalFare.length,1);assert.equal(originalFare[0].actor,q.actor.id);assert.equal(originalFare[0].delta,q.amount);
  assert.equal((await q.submit(q.other)).status,403);
  for(const r of await Promise.all([q.submit(),q.submit()])){
   assert.equal(r.status,409);
   assert.equal((await r.json()).code,'journey-in-progress');
  }
  // Expiry is not a verified arrival or disposition of the original seat.
  assert.ok((q.trip.until+1)/shiftMs<q.lease.until);
  q.fixture.clock(q.trip.until+1);
  const overdue=await q.submit();assert.equal(overdue.status,409);
  assert.equal((await overdue.json()).code,'journey-in-progress');
  assert.deepEqual(q.snapshot(),before);
  const rejected=(await q.read()).state.people[q.actor.id];
  assert.equal(rejected.cid,oldCid);assert.equal(rejected.generation,2);
  assert.deepEqual(rejected[key],q.trip);
 });
});

(national?test:test.skip)('authoritative metro arrival is history, not transferable live occupancy or a new wallet posting',async t=>{
 const q=await setup(t,'metro',{arrived:true}),before=q.snapshot();
 const initial=(await q.read()).state.people[q.actor.id];
 assert.equal(initial.metro2Journey,undefined);assert.ok(initial.metro2History?.id);
 assert.equal((await q.submit()).status,201);
 const next=(await q.read()).state.people[q.actor.id];
 assert.equal(next.cid,nextCid);assert.equal(next.generation,3);assert.equal(next.metro2Journey,undefined);
 assert.deepEqual(next.metro2History,initial.metro2History);
 const after=q.snapshot();
 assert.deepEqual(after.bank_accounts,before.bank_accounts);
 assert.equal(after.society_receipts.length,before.society_receipts.length+1);
 const receipt=after.society_receipts.find(x=>x.request_id.startsWith('isolated-lineage-home:'));
 assert.equal(receipt.delta,0);
 assert.equal((await q.submit()).status,200);assert.deepEqual(q.snapshot(),after);
});
