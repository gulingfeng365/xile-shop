import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../../site/city2d-grid.js';
import {address} from '../../site/city2d-jobs.js';
import {npcRoadFixture} from './world63-family-mobility-npc-road-fixture.mjs';
import {commuteSamples} from './world63-family-mobility-driving-fixture.mjs';
import {careFixture} from './world63-family-mobility-aftercare-fixture.mjs';

async function follow(s,proof){
 await s.approve(proof);
 let trip=await s.go(-1,proof.route);
 assert.equal(trip.seq,0);
 while(!trip.arrived){
  await new Promise(resolve=>setTimeout(resolve,trip.leg===proof.path.length?270:106));
  const next=await s.go(trip.seq,proof.route);
  if(next.status==='waiting')continue;
  assert.ok(next.arrived||next.seq===trip.seq+1);
  assert.ok(next.seq<=proof.path.length+12);
  trip=next;
 }
 const car=await s.title();
 assert.equal(car.vehicleInstanceId,s.car.vehicleInstanceId);
 assert.equal(car.plate,s.car.plate);
 assert.equal(car.vehicleParking.key,proof.destination);
 assert.deepEqual(car.vehicleParking.pose,proof.path.at(-1));
 return trip.seq;
}
if(national)test('NPC returns to the original dealer via the road, door and physical parking instead of a remote sale',async t=>{
 const s=await npcRoadFixture(t);
 const outbound=await s.plan();
 await s.approve(outbound);
 const reserved=await careFixture(s.env,'test',1,'sellCar','reserved');
 await assert.rejects(reserved.run(),/NOT NULL.*world63_family_npc_care_v1.actor/);
 assert.deepEqual(await s.title(),s.car);
 assert.equal((await s.f.read()).deposit,s.before.deposit);
 const out=await follow(s,outbound);
 const away=await careFixture(s.env,'test',1);
 await assert.rejects(away.run());
 assert.equal((await s.f.read()).deposit,s.before.deposit);
 const plan=await s.plan(commuteSamples(),'back-to-dealer');
 await assert.rejects(s.approve(plan));
 Object.assign(plan.activity,{returnToDealer:true,siteId:address(0,8).id});
 await assert.rejects(s.approve(plan));
 plan.activity.receptionApproved=true;
 await assert.rejects(s.approve({...plan,activity:{...plan.activity,city:1}}));
 await assert.rejects(s.approve({...plan,destination:'depot:other'}));
 const home=await follow(s,plan);
 const car=await s.title();
 assert.equal(car.vehicleParking.kind,'depot');
 assert.equal(car.vehicleParking.key,s.car.vehicleParking.key);
 assert.equal((await s.f.read()).deposit,s.before.deposit);
 await assert.rejects(away.run());
 const sale=await careFixture(s.env,'test',1,'sellCar','return');
 assert.equal((await sale.run()).status,'recorded');
 const after=await s.f.read();
 assert.equal(after.deposit,s.before.deposit+sale.amount);
 assert.equal(after.car,null);
 const {stock}=await s.db.prepare("SELECT json_extract(body,'$.districts[0].preowned[0]') stock FROM society_world").first();
 const listing=JSON.parse(stock);
 assert.equal(listing.vehicleInstanceId,car.vehicleInstanceId);
 assert.equal(listing.plate,car.plate);
 assert.deepEqual(listing.vehicleParking.pose,car.vehicleParking.pose);
 assert.equal(listing.vehicleParking.footHead,undefined);
 t.diagnostic(JSON.stringify({out,home,parked:car.vehicleParking.kind,sold:sale.amount}));
});
