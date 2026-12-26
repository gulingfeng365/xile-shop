import {verifyServiceWeek} from './world63-household-demand-week.fixture.mjs';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import test from 'node:test';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {action,demandRequest,householdTrial,stockFoodEnterprise,travel} from './world63-household-demand-fixture.mjs';
import {developmentEntrance} from '../../site/city2d-development.js';

// Reuse G09 when installed. Standalone test input only for the north facade
// surveyed at the actual completed fixture, checked by the consumer again.
const shared=new URL('./world63-workplace-door.mjs',import.meta.url);
const onMap=existsSync(shared);
const resolve=onMap?(await import(shared)).workplaceDoorApproach:(map,id)=>{
 if(id!=='road-1046367802')return null;
 const {x,y}=developmentEntrance(id),tile=map.at(x,y);
 const lot=tile.lots.find(l=>l.plotId===id);
 if(lot?.use!=='retail'||lot.facing!=='N')return null;
 const door=tile.stops[id].slice(0,2);
 return {id,city:lot.city,door,point:[tile.x+lot.u,tile.y+lot.v-lot.footprint-12]};
};
const open=(t,extra)=>openHouseholdDemand({...t,...extra},approvedHouseholdOwner);
const deposit=t=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(t.actor).deposit;
const reject=(r,code)=>{assert.equal(r.ok,false);assert.equal(r.code,code)};

test('licensed enterprise delivery, pedestrian storefront, reapproval, receipts, P&L and treasury all reconcile',async ctx=>{
 const t=await householdTrial({market:true,employed:false,deposit:100});ctx.after(t.close);
 const {id,store,shop}=await stockFoodEnterprise(t);
 reject(await open(t).view(),'no-verified-shop-entrance');
 t.workplaceDoorApproach=resolve;
 const original=open(t),v=await original.view();
 assert.ok(v.ok,v.code);assert.equal(v.paidIncomeToday,0);
 assert.deepEqual(v.offers,[{kind:'enterprise',price:18,stock:6,open:true}]);
 assert.equal(deposit(t),40);assert.equal(v.food.allocated,1);
 const changed=dx=>(map,key)=>{
  const e=resolve(map,key);e.point=[e.point[0]+dx,e.point[1]];return e;
 };
 reject(await open(t,{workplaceDoorApproach:changed(30)}).view(),'different-nearest-door');
 const start=await action(original,'depart',v);
 assert.equal(start.journey.reason,'shopping');
 reject(await open(t,{workplaceDoorApproach:changed(1)}).view(),'destination-changed');
 let at=start;
 for(let i=0;at.journey.phase==='shopping';i++){
  assert.ok(i<20);t.elapse(192000);at=await action(original,'walk',at);
 }
 assert.equal(at.journey.phase,'at-counter');assert.equal(at.journey.room,id+':1');
 assert.equal(at.journey.crossedDoors,2);assert.ok(at.journey.walkedMetres>250);
 await shop('close');
 reject(await original.apply(demandRequest(await original.view(),'checkout')),'sold-out-or-closed');
 await shop('open');await shop('proposePrice',20);await shop('approvePrice');
 reject(await original.apply(demandRequest(at,'checkout')),'stale-world');
 const fresh=await original.view();
 assert.equal(fresh.journey.price,18);assert.equal(fresh.offers[0].price,20);
 reject(await original.apply(demandRequest(fresh,'checkout')),'quote-changed');
 at=await action(original,'review',fresh);
 assert.equal(at.journey.price,20);
 const req=demandRequest(at,'checkout');
 const intercept=callback=>{
  let reads=0;
  return open(t,{readProof:head=>{
   const proof=t.readProof(head);
   if(++reads===2)callback(proof);
   return proof;
  }});
 };
 const revoke=intercept(proof=>{proof.household.members[1].consent.confirmed=false});
 reject(await revoke.apply(req),'authority-changed');
 const freeze=n=>t.env.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(n,t.actor);
 reject(await intercept(()=>freeze(1)).apply(req),'atomic-conflict');
 freeze(0);
 assert.equal(deposit(t),40);assert.equal((await store()).stock,6);
 const before=(await t.read()).state,prev=before.enterprises[id];
 assert.equal(prev.pnl.costs,48);assert.equal(prev.cash,72);
 const served=await action(original,'checkout',at);
 assert.equal(served.energy,82);assert.equal(served.meals,0);assert.equal(served.mealConsumedToday,true);
 assert.equal(served.food.needed,0);assert.equal(served.needs.food.needed,3);
 const now=(await t.read()).state,q=now.enterprises[id];
 assert.equal(q.sales-prev.sales,1);assert.equal(q.stock,5);assert.equal(deposit(t),20);
 assert.equal(q.pnl.revenue-prev.pnl.revenue,20);assert.equal(q.pnl.costs-prev.pnl.costs,2);
 assert.equal(q.pnl.netProfit-prev.pnl.netProfit,18);assert.equal(q.cash-prev.cash,18);
 assert.equal(now.treasury-before.treasury,2);
 assert.equal(deposit(t)+q.cash+now.treasury,40+prev.cash+before.treasury);
 t.reopen();const restored=open(t);
 assert.equal((await restored.apply(req)).replayed,true);assert.deepEqual(await restored.view(),served);
 const home=await travel(t,restored,'return');
 assert.equal(home.journey.crossedDoors,4);assert.ok(home.journey.walkedMetres>520);
 reject(await restored.apply(demandRequest(home,'consume')),'no-returned-purchase');
 assert.equal(home.mealConsumedToday,true);assert.equal(home.energy,82);assert.equal(deposit(t),20);
 await verifyServiceWeek(t,'food',20);
 ctx.diagnostic(JSON.stringify({formal:false,sharedDoorModule:onMap,version:home.version,
  walkedMetres:home.journey.walkedMetres,printedPrice:18,approvedPrice:20,enterpriseDelta:18,tax:2,energy:82,stock:q.stock}));
});
