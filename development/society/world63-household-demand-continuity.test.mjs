import test from 'node:test';
import assert from 'node:assert/strict';
import {processWorld} from './worker.mjs';
import {householdTrial,travel,action,demandRequest,confirmMembers} from './world63-household-demand-fixture.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {readHouseholdContinuity} from './world63-household-demand-continuity.mjs';

const read=t=>readHouseholdContinuity(t,approvedHouseholdOwner);
const open=t=>openHouseholdDemand(t,approvedHouseholdOwner);
const cash=t=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(t.actor).deposit;
const history=(t,from=0)=>Object.assign(t.h.members[0].consent,{shareConsumptionHistory:true,historyFromWorldMs:from});

test('empty bakery recovers by original production, two days of actual meals and payments survive reloads and roster changes',async ctx=>{
 const t=await householdTrial({employed:false,deposit:160});ctx.after(t.close);
 // Explicit low-energy, empty-shop synthetic initial conditions only.
 t.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.energy',15) WHERE kind='people' AND entity_id=?").run(t.actor);
 t.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.stock',0) WHERE kind='firms' AND entity_id=?").run(String(t.firm));
 let owner=open(t);
 assert.equal(cash(t),106);
 const empty=await read(t);
 assert.ok(empty.ok,empty.code);assert.equal(empty.supply,'empty-shelves');assert.equal(empty.suggestedActivity,'wait-for-stock');
 assert.equal(empty.history.coveredMembers,0);
 assert.equal((await owner.apply(demandRequest(await owner.view(),'depart'))).code,'nothing-affordable-in-stock');
 assert.equal((await owner.view()).journey,null);
 history(t);t.elapse(4*3600000);await processWorld(t.env);
 const replenished=await owner.view();
 assert.equal(replenished.offers[0].stock,2);assert.equal(replenished.offers[0].price,24);
 t.h.members[0].consent.maxDailyFood=20;
 const limited=await read(t);assert.equal(limited.supply,'over-budget-or-limit');assert.equal(limited.suggestedActivity,'preserve-funds');
 t.h.members[0].consent.maxDailyFood=30;
 const prices=[];
 for(let day=0;day<2;day++){
  if(day){t.elapse(86400000-t.clock.worldMs);await processWorld(t.env)}
  const start=await read(t);assert.ok(start.ok,start.code);assert.equal(start.day,day);
  assert.equal(start.suggestedActivity,'shop');assert.equal(start.mealConsumedToday,false);
  const counter=await travel(t,owner,'depart');assert.equal(counter.journey.phase,'at-counter');
  const price=counter.journey.price,before=cash(t);prices.push(price);
  const receipt=demandRequest(counter,'checkout');
  const bought=await action(owner,'checkout',counter);
  assert.equal(bought.paidForFoodToday,price);assert.equal(cash(t),before-price);
  assert.equal((await owner.apply(receipt)).replayed,true);
  t.reopen();owner=open(t);
  const carrying=await read(t);
  assert.equal(carrying.supply,'in-bag');assert.equal(carrying.mealsInBag,1);
  assert.equal(carrying.suggestedActivity,'bring-home');
  assert.equal(carrying.history.days[day].bought,1);assert.equal(carrying.history.days[day].eatenAtHome,0);
  const home=await travel(t,owner,'return');assert.equal((await read(t)).suggestedActivity,'eat-at-home');
  await action(owner,'consume',home);const served=await read(t);
  assert.equal(served.energy,15+35*(day+1));assert.equal(served.mealsInBag,0);
  assert.equal(served.supply,'served');assert.equal(served.history.days[day].eatenAtHome,1);
  t.reopen();owner=open(t);assert.deepEqual(await read(t),served);
 }
 assert.equal(cash(t),106-prices.reduce((a,b)=>a+b,0));
 const paid=await read(t);assert.equal(paid.history.days.length,2);
 for(const m of t.h.members)assert.ok(!JSON.stringify(paid).includes(m.actor));
 t.h.members.pop();assert.equal((await read(t)).code,'missing-or-expired-consent');
 t.h.revision++;confirmMembers(t.h);
 const revised=await read(t);assert.equal(revised.people,3);assert.equal(revised.history.days.length,0);
 history(t,86400000);const recent=await read(t);assert.equal(recent.history.days[0].bought,0);
 assert.equal(recent.history.days[1].bought,1);assert.equal(recent.history.days[1].partialMembers,1);
 assert.equal((await readHouseholdContinuity(t,approvedHouseholdOwner,{historyDays:8})).code,'invalid-history-request');
 ctx.diagnostic(JSON.stringify({formal:false,prices,balance:cash(t),householdSize:revised.people,energy:paid.energy}));
});

test('rent renewal protection and changing consent cannot be bypassed with an old projection',async ctx=>{
 const t=await householdTrial({employed:false,deposit:124});ctx.after(t.close);
 history(t);t.elapse(6*86400000);await processWorld(t.env);
 const nearExpiry=await read(t);
 assert.ok(nearExpiry.ok,nearExpiry.code);assert.equal(nearExpiry.renewalReserve,54);
 assert.equal(nearExpiry.supply,'over-budget-or-limit');assert.equal(cash(t),70);
 let n=0;
 const drift={...t,readProof:i=>{
  const proof=t.readProof(i);
  if(++n===3)proof.household.members[0].consent.shareConsumptionHistory=false;
  return proof;
 }};
 assert.equal((await read(drift)).code,'authority-changed');
 t.elapse(86400000);assert.equal((await read(t)).code,'home-changed-or-expired');
 assert.equal(cash(t),70);
});
