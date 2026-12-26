import {verifyServiceWeek} from './world63-household-demand-week.fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {address} from '../../site/city2d-jobs.js';
import {presence} from './presence.mjs';
import {householdTrial,nativeShift,travel} from './world63-household-demand-fixture.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {openHouseholdTraining} from './world63-household-demand-training.mjs';

const service=t=>openHouseholdTraining(t,approvedHouseholdOwner);
const cash=(t,id=t.actor)=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
const study=v=>({operation:'study',requestId:crypto.randomUUID(),expectedWorldMs:v.worldMs,
 expectedVersion:v.version,expectedHouseholdRevision:v.householdRevision,expectedLifecycleRevision:v.lifecycleRevision});
function grants(t){
 const member=t.h.members[0];
 Object.assign(member.consent,{allowOwnTraining:true,maxDailyEducation:24});
 t.proof.training={source:'approved-synthetic-staff-study',approved:true,epoch:t.proof.epoch,id:'campus-study-day1',
  actor:t.actor,cid:member.cid,generation:member.generation,roster:member.consent.roster,city:t.h.city,
  districtId:t.h.districtId,firm:t.firm,door:address(t.h.city,5).id,from:0,until:86400000,price:24,currency:'联邦币'};
}
test('licensed school staff walk to campus, earn their shift, then buy one real stock-backed training session',async ctx=>{
 const t=await householdTrial({campus:true,teaching:true});ctx.after(t.close);
 const worker=openHouseholdDemand(t,approvedHouseholdOwner),training=service(t),me=t.h.members[0];
 assert.equal((await training.view()).code,'training-not-approved');grants(t);
 const start=await training.view();assert.equal(start.status,'settled-campus-shift-required',start.code);
 assert.equal((await training.apply(study(start))).code,'settled-campus-shift-required');
 const j=(await travel(t,worker,'depart')).journey;
 assert.equal(j.phase,'at-work');assert.equal(j.room,'district-2-5:1');
 const pay=await nativeShift(t,worker);
 assert.equal(pay,12);assert.equal((await training.view()).status,'not-at-campus');
 const present=()=>presence(t.env.XILE_DB,t.actor,j,Date.now(),t.clock.worldMs);
 await present();
 const ready=await training.view();
 assert.equal(ready.status,'ready',JSON.stringify(ready));assert.equal(ready.fee,24);assert.equal(ready.education.allocated,1);
 const request=study(ready),before=(await t.read()).state,unit=before.firms[t.firm];
 const stock=n=>t.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.stock',?) WHERE kind='firms' AND entity_id=?")
  .run(n,String(t.firm));
 const freeze=n=>t.env.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(n,t.actor);
 assert.equal((await training.apply({...request,fee:1})).code,'invalid-study-request');
 assert.equal((await training.apply({...request,expectedWorldMs:0})).code,'stale-campus');
 me.consent.allowOwnTraining=false;assert.equal((await training.apply(request)).code,'training-not-approved');
 me.consent.allowOwnTraining=true;me.consent.maxDailyEducation=23;
 assert.equal((await training.apply(request)).code,'protect-essential-needs');
 assert.equal((await training.view()).education.budgetGap,1);me.consent.maxDailyEducation=24;
 me.consent.protect=40;
 assert.equal((await training.apply(request)).code,'protect-essential-needs');me.consent.protect=3;
 t.proof.training.price=12;assert.equal((await training.apply(request)).code,'training-price-changed');
 t.proof.training.price=24;stock(0);await present();
 assert.equal((await training.apply(request)).code,'missing-training-supplies');
 assert.equal((await training.view()).education.stockGap,1);stock(unit.stock);
 const intercept=fn=>{
  let n=0;
  return service({...t,readProof:head=>{
   const proof=t.readProof(head);if(++n===3)fn(proof);return proof;
  }});
 };
 await present();
 assert.equal((await intercept(p=>{p.training.approved=false}).apply(request)).code,'training-authority-changed');
 assert.equal((await intercept(()=>freeze(1)).apply(request)).code,'atomic-training-conflict');freeze(0);
 assert.equal((await intercept(()=>stock(0)).apply(request)).code,'atomic-training-conflict');stock(unit.stock);
 assert.equal(cash(t),78);assert.equal((await t.read()).version,ready.version);
 await present();
 const [a,b]=await Promise.all([training.apply(request),service(t).apply(request)]);
 assert.ok(a.ok&&b.ok,JSON.stringify([a,b]));assert.notEqual(a.replayed,b.replayed);
 const after=(await t.read()).state,supplier=after.firms[t.firm];
 assert.equal(supplier.stock,unit.stock-1);assert.equal(supplier.cash,unit.cash+24);
 assert.equal(cash(t),54);assert.equal(cash(t)+supplier.cash,78+unit.cash);
 assert.equal(after.people[t.actor].training[t.firm],1);assert.equal(after.people[t.actor].xp[t.firm],1);
 assert.equal(after.people[t.actor].tuitionDay,undefined);
 assert.equal(after.people[t.h.members[1].actor].training,undefined);assert.equal(cash(t,t.h.members[1].actor),100);
 t.reopen();const restored=service(t);
 assert.equal((await restored.apply(request)).replayed,true);
 const completed=await restored.view();assert.equal(completed.trained,true);assert.equal(completed.education.needed,0);
 assert.equal((await restored.apply(study(completed))).code,'already-trained');
 const back=await travel(t,openHouseholdDemand(t,approvedHouseholdOwner),'return');
 assert.equal(back.journey.crossedDoors,4);assert.equal(cash(t),54);
 const posted=t.env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=? AND delta=-24").get(t.actor);
 assert.equal(posted.n,1);
 await verifyServiceWeek(t,'education',24,12);
 ctx.diagnostic(JSON.stringify({formal:false,paid:pay,studyFee:24,stock:[unit.stock,supplier.stock],deposit:cash(t),
  schoolCash:[unit.cash,supplier.cash],doors:back.journey.crossedDoors,walked:back.journey.walkedMetres}));
});
