import assert from 'node:assert/strict';import test from 'node:test';import {DatabaseSync} from 'node:sqlite';
import {createFormalHouseholdPurchaseReader,familyShoppingReadAuthority} from './formal-household-purchase-read-core.mjs';
import * as planner from './household-shopping-fixture.mjs';
const pin={epochId:'national-initial-world.formal.v2',epochAt:10,householdId:'fixture-hh',manifestId:'fixture-manifest',worldVersion:20,worldMs:100};
const actor={ordinal:1,cid:'fixture-cid-1',generation:1,revision:2};
function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE society_world(singleton,version,body);CREATE TABLE society_entities(kind,entity_id,revision,body);');
 const head={format:2,now:100,development:{'plot-e':{kind:1,phase:'open'}},enterprises:{'plot-e':{kind:1,open:true,number:'XL-XLC/market/plot-e',stock:5,price:18}}};
 const firm={city:0,sector:6,open:true,stock:5,cash:100,owner:null,sites:[]};
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(20,JSON.stringify(head));
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('firms','6',19,JSON.stringify(firm));
 const api={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)}}}}};
 let members=[{...actor,stateHash:'fixture-h1',lifeState:'active',age:30},{ordinal:2,cid:'fixture-cid-2',generation:1,revision:3,stateHash:'fixture-h2',lifeState:'active',age:8}];
 let origin='district-0-6';let door={doorId:'district-0-6',kind:'firm-food',firmIndex:6,city:0,lot:{plotId:'district-0-6',city:0,use:'retail',sector:6,name:'fixture-food'},actualEntrance:true,walkable:true,route:{reachable:true,originId:origin,doorId:'district-0-6',worldVersion:20,metres:0,arrivalMs:100},hours:null};
 const proof=(q,scope,rest={})=>({...q,verified:true,scope,proofId:'fixture-'+scope,...rest});
 const dep={readFamily:async()=>({pin,members}),readBudget:async(_db,q)=>proof(q,'formal-household-discretionary-budget-v1',{actorMayPurchase:true,complete:true,available:100,optional:25}),
 readHousing:async(_db,q)=>proof(q,'formal-current-household-housing-right-v1',{active:true,tenure:'rented',doorId:'fixture-home',city:0}),
 readMealInventory:async(_db,q)=>proof(q,'formal-household-meal-stock-v1',{complete:true,transferableMealUnits:2}),
 readPresence:async(_db,q)=>proof(q,'formal-current-actor-origin-v1',{onFoot:true,originId:origin,city:0,motionRevision:1}),
 readDoors:async(_db,q)=>[proof(q,'formal-map-door-route-v1',door)],quoteFirm:planner.quote,firmFoodOffer:planner.firmFoodOffer,
 enterpriseFoodOffer:planner.enterpriseFoodOffer,householdShoppingNeeds:planner.householdShoppingNeeds,planHouseholdShopping:planner.planHouseholdShopping};
 return {db,api,dep,head,firm,door,get actor(){return actor},setMembers(x){members=x},setOrigin(x){origin=x},setDoor(d){door=d},run:(req={days:1},p=pin,a=actor)=>createFormalHouseholdPurchaseReader(dep,familyShoppingReadAuthority)(api,p,a,req)};
}
test('actual SQLite formal source row and original quote, exact reached door, one-unit advisory without writes',async()=>{
 const f=fixture();try{
  const before=f.db.prepare('SELECT total_changes() n').get().n;
  let r=await f.run();assert.equal(r.status,'proposed');assert.equal(r.plan.total,18);assert.equal(r.plan.lines[0].quantity,1);assert.equal(r.plan.remainingBudget,82);
  assert.equal(r.settles,false);assert.equal(r.reserves,false);assert.equal(r.grantsMovement,false);assert(!JSON.stringify(r).includes(actor.cid));assert.equal(f.db.prepare('SELECT total_changes() n').get().n,before);
  f.db.prepare('UPDATE society_entities SET body=?').run(JSON.stringify({...f.firm,stock:1,owner:'fixture-owner'}));
  r=await f.run();assert.equal(r.plan.total,33); // exact current formula 27 owner +6 low stock
 }finally{f.db.close()}
});
test('missing or forged current household budget, shared inventory, housing and actor mobility proof refuses',async()=>{
 for(const [key,reason,mutate] of [
 ['readBudget','household-budget-unverified',r=>({...r,complete:false})],['readBudget','household-budget-unverified',r=>({...r,actorMayPurchase:false})],
 ['readHousing','housing-right-unverified',r=>({...r,tenure:'planned'})],['readMealInventory','household-inventory-unverified',r=>({...r,complete:false})],
 ['readPresence','physical-origin-unverified',r=>({...r,onFoot:false})],['readPresence','physical-origin-unverified',r=>({...r,actor:{...r.actor,generation:2}})]]){
  const f=fixture();try{const old=f.dep[key];f.dep[key]=async(...a)=>mutate(await old(...a));assert.equal((await f.run()).reason,reason)}finally{f.db.close()}
 }
});
test('future arrival needs verified hours; current legacy open is exact door only; planned site not operating',async()=>{
 const f=fixture();try{
  f.setOrigin('fixture-home');f.door.route={...f.door.route,originId:'fixture-home',metres:100,arrivalMs:120};
  assert.equal((await f.run()).reason,'no-current-door-stock-hours-proof');
  f.door.hours={...pin,verified:true,scope:'formal-store-hours-v1',proofId:'fixture-hour',doorId:f.door.doorId,opensAt:90,closesAt:121};
  assert.equal((await f.run()).status,'proposed');
  f.door.hours.closesAt=120;assert.equal((await f.run()).reason,'no-current-door-stock-hours-proof');
  f.door.hours.closesAt=121;f.door.firmIndex=9;assert.equal((await f.run()).reason,'no-current-door-stock-hours-proof');
 }finally{f.db.close()}
});
test('registered enterprise exact development/license/stock and price only individual prepared meal; no substitute pantry',async()=>{
 const f=fixture();try{
  f.setOrigin('plot-e');
  f.setDoor({doorId:'plot-e',kind:'registered-enterprise-food',city:0,lot:{plotId:'plot-e',city:0,use:'retail'},actualEntrance:true,walkable:true,route:{reachable:true,originId:'plot-e',doorId:'plot-e',worldVersion:20,metres:0,arrivalMs:100},hours:null});
  assert.equal((await f.run()).status,'no-purchase-proposed'); // household commodity unavailable
  const old=f.dep.readMealInventory;f.dep.readMealInventory=async(...a)=>({...await old(...a),transferableMealUnits:3});
  const req={days:1,requests:[{sku:'enterprise-food:1',category:'food',essential:false,quantity:1}]};
  let r=await f.run(req);assert.equal(r.status,'proposed');assert.equal(r.plan.total,18);
  const h=f.head;h.enterprises['plot-e'].price=201;f.db.prepare('UPDATE society_world SET body=?').run(JSON.stringify(h));
  assert.equal((await f.run(req)).reason,'no-current-door-stock-hours-proof');
  h.enterprises['plot-e'].price=18;h.development['plot-e'].phase='planned';f.db.prepare('UPDATE society_world SET body=?').run(JSON.stringify(h));
  assert.equal((await f.run(req)).reason,'no-current-door-stock-hours-proof');
 }finally{f.db.close()}
});
test('scope, actor adult, roster, quote and owner inputs rechecked; no public authority',async()=>{
 const f=fixture();try{
  assert.equal(createFormalHouseholdPurchaseReader(f.dep),null);
  assert.equal((await f.run({days:1},pin,{...actor,generation:2})).reason,'formal-membership-or-adult-actor-unverified');
  f.setMembers([{...actor,stateHash:'fixture-h1',lifeState:'active',age:12}]);assert.equal((await f.run()).reason,'formal-membership-or-adult-actor-unverified');
  f.setMembers([{...actor,stateHash:'fixture-h1',lifeState:'active',age:30}]);
  const old=f.dep.readBudget;let count=0;f.dep.readBudget=async(...a)=>({...await old(...a),available:++count===1?100:99});
  assert.equal((await f.run()).reason,'owner-evidence-changed');
  f.dep.readBudget=old;const doors=f.dep.readDoors;let reads=0;f.dep.readDoors=async(...a)=>{const r=await doors(...a);if(++reads===2)f.db.prepare('UPDATE society_entities SET body=?').run(JSON.stringify({...f.firm,stock:0}));return r};
  assert.equal((await f.run()).reason,'store-evidence-changed');
 }finally{f.db.close()}
});
