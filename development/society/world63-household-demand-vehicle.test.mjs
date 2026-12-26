import {verifyServiceWeek} from './world63-household-demand-week.fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {guest} from './preview.mjs';
import {presence} from './presence.mjs';
import {quoteCar,usedValue,secondHand} from '../../site/city2d-fleet.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {householdTrial,travel,action,nativeShift} from './world63-household-demand-fixture.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {openHouseholdVehicle} from './world63-household-demand-vehicle.mjs';

const service=context=>openHouseholdVehicle(context,approvedHouseholdOwner);
const account=(t,actor=t.actor)=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor).deposit;
const request=v=>({operation:'buyUsed',requestId:crypto.randomUUID(),expectedOffer:v.offer,expectedWorldMs:v.worldMs,
 expectedVersion:v.version,expectedHouseholdRevision:v.householdRevision,expectedLifecycleRevision:v.lifecycleRevision});
const register=async(t,model=0)=>{
 // Actual seller, original registration, insurance, sale and dealer inventory.
 // Only synthetic accounts and the existing sandbox issuance capability.
 t.env.WORLD63_VEHICLE_INSTANCE='new-issues-v1';
 const city=t.h.city,price=quoteCar(model).total,seller=(await guest(t.env.db,price)).id;
 await t.run({type:'registerCar',city,model,price,request:'vehicle.register'},seller);
 const {caravan}= (await t.read()).state.people[seller];
 assert.ok(vehicleInstanceId(caravan.vehicleInstanceId));assert.equal(account(t,seller),0);
 const minimum=usedValue(caravan,t.clock.worldMs);
 await t.run({type:'sellCar',plate:caravan.plate,minimum,request:'vehicle.sell'},seller);
 const {state,version}=await t.read(),item=state.districts[city].preowned[0];
 assert.equal(state.people[seller].caravan,undefined);assert.equal(account(t,seller),minimum);
 assert.equal(item.vehicleInstanceId,caravan.vehicleInstanceId);assert.equal(item.model,model);
 const quote=secondHand(item,state.now),member=t.h.members[0],token=member.consent;
 Object.assign(token,{allowOwnTransport:true,maxTransportPurchase:quote.total});
 t.proof.transport={source:'approved-synthetic-used-vehicle',epoch:t.proof.epoch,id:'family-transport-'+item.listing,
  approved:true,actor:t.actor,cid:member.cid,generation:member.generation,roster:token.roster,city,districtId:t.h.districtId,
  listing:item.listing,saleVersion:version,model,plate:item.plate,vehicleInstanceId:item.vehicleInstanceId,
  price:quote.total,currency:'联邦币',from:0,until:86400000};
 return {item,quote,seller,token,grant:t.proof.transport};
};
async function settle(t){
 const owner=openHouseholdDemand(t,approvedHouseholdOwner);
 await travel(t,owner,'depart');assert.equal(await nativeShift(t,owner),12);
 await travel(t,owner,'counter');await action(owner,'checkout');
 await travel(t,owner,'return');return (await action(owner,'consume')).journey;
}
test('inventory-backed household title keeps the real plate and instance and posts once, without moving a vehicle',async ctx=>{
 const t=await householdTrial({deposit:120000});ctx.after(t.close);
 const v=service(t),city=t.h.city;
 assert.equal((await v.view()).code,'transport-not-approved');
 const {quote,item,seller,token,grant}=await register(t);
 const atStart=await v.view();
 assert.equal(atStart.status,'completed-commute-and-meal-required',JSON.stringify(atStart));
 assert.equal((await v.apply(request(atStart))).code,'completed-commute-and-meal-required');
 const j=await settle(t),remind=()=>presence(t.env.XILE_DB,t.actor,j,Date.now(),t.clock.worldMs);
 assert.equal((await v.view()).status,'completed-commute-and-meal-required');await remind();
 const ready=await v.view();assert.equal(ready.status,'ready',JSON.stringify(ready));
 assert.equal(ready.transport.allocated,1);assert.equal(ready.price,quote.total);assert.equal(ready.stock,1);
 assert.equal(ready.transportServiceProvided,false);
 for(const privateField of [item.plate,item.vehicleInstanceId,seller,t.actor,grant.cid,'deposit','roster','consent'])
  assert.ok(!JSON.stringify(ready).includes(privateField));
 const r=request(ready),before=(await t.read()).state,deposit=account(t),dealer=before.districts[city].dealer;
 assert.equal(deposit,120000-54+12-18);
 assert.equal((await v.apply({...r,price:1})).code,'invalid-transport-intent');
 assert.equal((await v.apply({...r,expectedOffer:'different'})).code,'stale-transport-source');
 assert.equal((await service({...t,actor:t.h.members[1].actor}).view()).code,'transport-not-approved');
 token.allowOwnTransport=false;assert.equal((await v.apply(r)).code,'transport-not-approved');token.allowOwnTransport=true;
 token.maxTransportPurchase--;assert.equal((await v.view()).transport.budgetGap,1);token.maxTransportPurchase++;
 grant.price++;assert.equal((await v.apply(r)).code,'transport-price-changed');grant.price--;
 token.protect=deposit-grant.price-53;
 assert.equal((await v.apply(r)).code,'preserve-household-budget');token.protect=3;
 const setStock=q=>t.env.db.prepare('UPDATE society_world SET body=json_set(body,?,json(?))')
  .run('$.districts['+city+'].preowned',JSON.stringify(q));
 setStock([]);assert.equal((await v.view()).transport.stockGap,1);assert.equal((await v.apply(r)).code,'sold-out');
 setStock([{...item,vehicleInstanceId:undefined}]);assert.equal((await v.apply(r)).code,'unverified-vehicle');
 setStock([{...item,plate:'undefined·00001'}]);assert.equal((await v.apply(r)).code,'unverified-vehicle');
 setStock([item,{...item,listing:item.listing+1}]);assert.equal((await v.apply(r)).code,'ambiguous-vehicle');
 setStock([item]);
 grant.saleVersion--;assert.equal((await v.apply(r)).code,'unverified-vehicle');grant.saleVersion++;
 function intercept(fn){
  let i=0;
  return service({...t,readProof:input=>{const proof=t.readProof(input);if(++i===3)fn(proof);return proof}});
 }
 await remind();
 assert.equal((await intercept(p=>{p.transport.approved=false}).apply(r)).code,'transport-authority-changed');
 assert.equal((await intercept(()=>setStock([])).apply(r)).code,'atomic-transport-conflict');setStock([item]);
 const other=t.h.members[3].actor;
 const setCar=title=>t.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan',json(?)) WHERE kind='people' AND entity_id=?")
  .run(JSON.stringify(title),other);
 assert.equal((await intercept(()=>setCar({vehicleInstanceId:item.vehicleInstanceId})).apply(r)).code,'atomic-transport-conflict');
 setCar(null);
 assert.equal(account(t),deposit);assert.equal((await t.read()).version,r.expectedVersion);
 assert.equal((await t.read()).state.people[t.actor].caravan,undefined);
 await remind();
 const [a,b]=await Promise.all([v.apply(r),service(t).apply(r)]);
 assert.ok(a.ok&&b.ok,JSON.stringify([a,b]));assert.notEqual(a.replayed,b.replayed);
 const after=(await t.read()).state,car=after.people[t.actor].caravan,d=after.districts[city];
 assert.equal(car.vehicleInstanceId,item.vehicleInstanceId);assert.equal(car.plate,item.plate);
 assert.equal(after.people[seller].caravan,undefined);assert.deepEqual(d.preowned,[]);
 assert.equal(account(t),deposit-quote.total);
 assert.equal(d.dealer-dealer,quote.asking);assert.equal(after.treasury-before.treasury,quote.transfer+quote.insurance);
 assert.equal(deposit+dealer+before.treasury,account(t)+d.dealer+after.treasury);
 for(const m of t.h.members.slice(1))assert.equal(account(t,m.actor),100);
 assert.deepEqual(before.householdTrips,after.householdTrips);
 t.reopen();const restored=service(t),done=await restored.view();
 assert.equal(done.status,'transferred');assert.equal(done.transport.needed,0);assert.equal(done.transportServiceProvided,false);
 assert.equal((await restored.apply(r)).replayed,true);
 assert.equal((await restored.apply(request(done))).code,'transferred');
 assert.equal(t.env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta=?').get(t.actor,-quote.total).n,1);
 await verifyServiceWeek(t,'transport',quote.total,12);
 ctx.diagnostic(JSON.stringify({formal:false,stock:[1,done.stock],deposit:[deposit,account(t)],dealer:d.dealer-dealer,
  treasury:after.treasury-before.treasury,unchangedPlate:true,unchangedInstance:true,transportServiceProvided:false}));
});
test('undersized stock cannot cover a four-person family and a competing native sale wins the stock',async ctx=>{
 const t=await householdTrial({deposit:120000});ctx.after(t.close);
 const {item,quote}=await register(t,1),v=service(t),view=await v.view();
 assert.equal(view.seats,2);assert.equal(view.status,'insufficient-seats');
 assert.equal((await v.apply(request(view))).code,'insufficient-seats');
 const rival=(await guest(t.env.db,quote.total)).id;
 await t.run({type:'buyUsed',city:t.h.city,listing:item.listing,price:quote.total,request:'rival'},rival);
 assert.equal((await v.view()).stock,0);assert.equal((await v.apply(request(view))).code,'stale-transport-source');
 assert.equal(account(t),120000-54);assert.equal(account(t,rival),0);
 assert.equal((await t.read()).state.people[rival].caravan.vehicleInstanceId,item.vehicleInstanceId);
});
