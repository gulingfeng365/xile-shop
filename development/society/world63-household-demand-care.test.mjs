import {verifyServiceWeek} from './world63-household-demand-week.fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {presence} from './presence.mjs';
import {clinicEvent} from './world63-occupation-service-event.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {householdTrial,action,travel,demandRequest} from './world63-household-demand-fixture.mjs';

const owner=(t,actor=t.actor)=>openHouseholdDemand({...t,actor},approvedHouseholdOwner);
const cash=(t,actor)=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor).deposit;

test('retiree needs a confirmed, staffed, supplied game appointment, walks there, pays once, returns home',async ctx=>{
 const t=await householdTrial({clinic:true});ctx.after(t.close);
 const {patient,doctor}=t.proof.clinic;
 const visitor=owner(t,patient),worker=owner(t);
 const waiting=await visitor.view();assert.ok(waiting.ok,waiting.code);
 assert.equal(waiting.medical.status,'outside-appointment');assert.equal(waiting.medical.needed,1);
 assert.equal((await visitor.apply(demandRequest(waiting,'depart'))).code,'nothing-affordable-in-stock');
 const desk=(await travel(t,worker,'depart')).journey;
 assert.equal(desk.phase,'at-work');assert.equal(desk.room,'district-1-4:1');
 t.elapse(3600000-t.clock.worldMs);
 assert.equal((await visitor.view()).medical.status,'staff-unavailable');
 async function shift(type){
  await presence(t.env.XILE_DB,doctor,desk,Date.now(),t.clock.worldMs);
  return t.run({type,request:'pilot.'+type});
 }
 await shift('start');await shift('duty');
 const active=await visitor.view();assert.equal(active.medical.status,'ready');assert.equal(active.medical.allocated,1);
 assert.equal(active.paidIncomeToday,0);
 assert.equal((await visitor.apply(demandRequest(active,'care'))).code,'not-at-approved-clinic');
 const at=await travel(t,visitor,'depart');
 assert.equal(at.journey.phase,'at-medical');assert.equal(at.journey.room,desk.room);
 assert.equal(at.journey.y-desk.y,40);
 const req=demandRequest(at,'care');
 t.h.members[2].consent.maxDailyCare=11;
 assert.equal((await visitor.apply(req)).code,'spending-not-approved');
 t.h.members[2].consent.maxDailyCare=12;
 const stock=n=>t.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.stock',?) WHERE kind='firms' AND entity_id=?")
  .run(n,String(t.firm));
 const q=(await t.read()).state.firms[t.firm];stock(0);
 assert.equal((await visitor.view()).medical.status,'out-of-stock');
 assert.equal((await visitor.apply(req)).code,'clinic-unavailable');stock(q.stock);
 assert.equal(cash(t,patient),100);
 const visit=await action(visitor,'care',at);
 assert.equal(visit.medical.paidToday,true);assert.equal(visit.medical.allocated,0);
 assert.equal(visit.energy,80);assert.equal(cash(t,patient),88);assert.equal(cash(t,doctor),66);
 const state=(await t.read()).state;
 assert.equal(state.people[patient].health,85);assert.equal(state.firms[t.firm].cash-q.cash,12);
 assert.equal(state.firms[t.firm].stock,q.stock-1);
 const row=t.env.db.prepare('SELECT * FROM society_receipts WHERE actor=? AND request_id=?').get(patient,req.requestId);
 const event=clinicEvent(row,{id:'district-1-4',firmIndex:t.firm,sector:4,room:desk.room,
  city:1,confirmed:true,receiptId:req.requestId});
 assert.equal(event.phase,'completed');
 t.reopen();const restored=owner(t,patient);
 assert.equal((await restored.apply(req)).replayed,true);
 assert.equal((await restored.apply(demandRequest(visit,'care'))).code,'not-at-approved-clinic');
 const back=await travel(t,restored,'return');
 assert.equal(back.journey.crossedDoors,4);assert.equal(back.journey.phase,'home');
 assert.equal(cash(t,patient),88);assert.equal(back.medical.needed,1);
 await verifyServiceWeek(t,'medical',12,0,patient);
 ctx.diagnostic(JSON.stringify({formal:false,doors:4,walkedMetres:back.journey.walkedMetres,
  energy:back.energy,received:12,stockUsed:1,clinicPhase:event.phase}));
});

test('rest uses the existing lease and world shift without wandering, wealth changes or duplicate rewards',async ctx=>{
 const t=await householdTrial({employed:false});ctx.after(t.close);
 const h=owner(t);
 assert.equal((await h.apply(demandRequest(await h.view(),'rest'))).code,'not-ready-to-rest');
 t.elapse(14*3600000);
 const night=await h.view();assert.equal(night.scheduledActivity,'rest');
 assert.equal((await h.apply(demandRequest(night,'depart'))).code,'not-available');
 const request=demandRequest(night,'rest');
 const rested=await action(h,'rest',night);
 assert.equal(rested.rested,true);assert.equal(rested.energy,100);assert.equal(rested.journey,null);
 assert.equal(cash(t,t.actor),12);assert.equal((await h.apply(request)).replayed,true);
 assert.equal((await h.apply(demandRequest(rested,'rest'))).code,'not-ready-to-rest');
});
