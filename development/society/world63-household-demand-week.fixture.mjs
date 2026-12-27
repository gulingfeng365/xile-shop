// Continuation of the same four-person meal test. Use the original isolated
// actor/clock/store through subsequent days; branch only at the housing race.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {address} from '../../site/city2d-jobs.js';
import {guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {homeInventory,homeTerm} from './home-market.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {planCareerTransition} from './world63-career-mobility.mjs';
import {approvedLifecycleEvidence,createPopulationLifecycle,planPopulationLifecycleTransition} from './world63-occupation-lifecycle.mjs';
import {confirmMembers,nativeShift,travel} from './world63-household-demand-fixture.mjs';
import {approvedHouseholdOwner,signedRoster} from './world63-household-demand-family.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {openHouseholdLease} from './world63-household-demand-tenancy.mjs';
import {readHouseholdWeek} from './world63-household-demand-week.mjs';
import {compileHouseholdSupply} from './world63-household-demand-supply.mjs';

const day=86400000;
const balance=(t,id=t.actor)=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
const weekly=async t=>{
 const q=await readHouseholdWeek(t,approvedHouseholdOwner);
 assert.ok(q.ok,q.code);for(const m of t.h.members)assert.ok(!JSON.stringify(q).includes(m.actor));
 return q;
};
export const observeWeeks=h=>{
 for(const m of h.members)Object.assign(m.consent,{shareWeeklyReceipts:true,shareCareerOptions:true,
   shareConsumptionHistory:true,historyFromWorldMs:5*day});
};
export function approvePrivateMeal(t,buyer,guest){
 const id='private-family-meal';
 for(const [one,other] of [[buyer,guest],[guest,buyer]]){
  one.consent.visit={id,peerCid:other.cid,meal:true,hobby:6};
  Object.assign(one.consent,{shareConsumptionHistory:true,historyFromWorldMs:5*day});
 }
 buyer.consent.visit.maxExtraMeal=24;
 t.proof.homeVisit={source:'approved-synthetic-family-visit',approved:true,id,epoch:t.proof.epoch,roster:buyer.consent.roster,
  buyer:buyer.actor,guest:guest.actor,city:t.h.city,districtId:t.h.districtId,home:t.h.home,
  currency:'联邦币',price:24,hobby:6,day:5,from:5*day,until:6*day};
}
export async function adoptWeekHire(t,i,eventId){
 const before=t.proof.lifecycle,role=0,firm=t.firm,winner=t.h.members[i];
 // Neither an application nor a roster projection is a settled wage.
 const {state:s}=await t.read(),events=s.worldEventRelay.events.filter(e=>e.kind==='job.started');
 assert.equal(events.length,1);assert.equal(events[0].actor,winner.actor);
 assert.equal(events[0].source,JSON.stringify([winner.actor,eventId]));
 assert.equal((await readHouseholdWeek(t,approvedHouseholdOwner)).code,'employment-changed');
 const m=before.metadata.find(q=>q.memberKeys.includes(winner.actor)),e=before.career.employers[0];
 const intent={epoch:before.epoch,eventId,expectedRevision:before.revision,cohortId:m.cohortId,
  cohortRevision:m.cohortRevision,action:'hire'};
 const evidence={...intent,scope:'isolated-world63-lifecycle-evidence-v1',approved:true,synthetic:true,formal:false,
  complete:true,membershipVerified:true,sourceRef:'fixture.native.application',membershipKey:m.membershipKey,
  membershipRevision:m.membershipRevision,count:1,worldMs:s.now,source:'verified-isolated-world-event-relay',events,
  employer:{verified:true,id:e.id,firmId:firm,role,roleKey:'base:0',revision:e.revision}};
 assert.equal(planPopulationLifecycleTransition(before,intent,{...evidence,events:[]},approvedLifecycleEvidence).ok,false);
 const changed=planPopulationLifecycleTransition(before,intent,evidence,approvedLifecycleEvidence);
 assert.ok(changed.ok,changed.reason);assert.equal(changed.receipt.reason,'confirmed-job-start');
 t.proof.lifecycle=changed.next;t.proof.lifecycleRevision=changed.next.revision;
}
async function hire(t){
 const role=0,firm=t.firm,eligible=[0,3],members=t.h.members;
 const results=await Promise.allSettled(eligible.map(i=>t.run({type:'apply',firm,role,request:'week-job-'+i},members[i].actor)));
 assert.equal(results.filter(q=>q.status==='fulfilled').length,1,JSON.stringify(results.map(q=>q.reason?.message)));
 assert.match(results.find(q=>q.status==='rejected').reason.message,/岗位已有人任职/);
 const i=eligible[results.findIndex(q=>q.status==='fulfilled')],winner=members[i];
 await adoptWeekHire(t,i,'week-job-'+i);
 const after=await weekly(t);
 assert.equal(after.employed,1);assert.equal(after.days.at(-1).jobStarts,1);assert.equal(after.days.at(-1).paidWages,0);
 assert.equal(after.work.looking,1);assert.equal(after.work.distinctOpenings,0);
 const active={...t,actor:winner.actor,run:command=>t.run(command,winner.actor)};
 const owner=openHouseholdDemand(active,approvedHouseholdOwner);
 const commute=await travel(t,owner,'depart');
 assert.equal(commute.journey.phase,'at-work');assert.equal(commute.journey.crossedDoors,2);
 const previous=balance(t,winner.actor);
 const shift=await nativeShift(active,{view:async()=>{
  const q=await owner.view();return {...q,roles:[q.roles[i]]};
 }});
 assert.equal(shift,12);assert.equal(balance(t,winner.actor),previous+12);
 const returned=await travel(t,owner,'return');
 assert.equal(returned.journey.crossedDoors,4);
 return {paidToHolder:winner.actor===t.actor,shift,commute:returned.journey.walkedMetres};
}
export function approveSameHome(t,pending=[]){
 const h=t.h,m=h.members[0],next=structuredClone(h);
 for(const [i,q] of h.members.entries())q.consent.allowSameUnitRent=!pending.includes(i);
 m.consent.maxSameUnitRent=54;
 next.homeRevision++;next.revision++;confirmMembers(next);observeWeeks(next);
 for(const [i,q] of next.members.entries())Object.assign(q.consent,{allowSameUnitRent:!pending.includes(i),until:15*day});
 t.proof.tenancy={source:'approved-synthetic-same-unit-rent',approved:true,id:'week-home-resign',epoch:t.proof.epoch,
  actor:t.actor,cid:m.cid,generation:m.generation,roster:signedRoster(h),home:h.home,unit:h.unit,
  homeRevision:h.homeRevision,city:h.city,districtId:h.districtId,currency:'联邦币',price:54,
  from:6*day,until:8*day,expiry:homeTerm,next};
 return next;
}
// Read the exact same market, core lifecycle and signed family at expiry.
// Only an approved anonymous cohort can move in the POP projection. The
// private account that takes the unit in the alternative branch is a stock
// consumer and is never counted as the moved POP or given a new identity.
function relocation(t,available,competing,retained){
 const h=t.h,{city,districtId}=h,plan=occupationCapacityPlan();
 const before=structuredClone(t.proof.lifecycle),target=before.career.groups[0];
 const groups=plan.cities.flatMap(c=>c.occupations[0].districts.map(d=>{
  if(d.id===target.districtId)return target;
  const q=populationGroup(plan,c.city,d.id);q.pinned={...q.counts};return q;
 }));
 before.career.groups=groups;
 const from=groups.find(q=>q.city===0);from.housingVacancies=0;
 from.counts.unemployed++;from.counts.unclassified--;from.pinned.unclassified--;
 const incoming={...before.career.cohorts[3],id:'approved-stock-observer',city:0,districtId:from.districtId,
  count:1,revision:1,status:'unemployed',job:null,relocation:{approved:true,city,districtId,revision:1}};
 before.career.cohorts.push(incoming);
 before.metadata.push({...before.metadata[3],cohortId:incoming.id,cohortRevision:1,
  membershipKey:'synthetic-single-mover',memberKeys:null,count:1});
 const intent={action:'relocate',epoch:before.epoch,eventId:'week-pop-move',cohortId:incoming.id,
  expectedRevision:before.revision,cohortRevision:1,city,districtId};
 // Only the one specifically approved listing is in this catchment.
 const vacancy=frame=>Number(!homeInventory(frame.state).occupied.has(h.unit));
 target.housingVacancies=vacancy(retained);
 assert.equal(target.housingVacancies,0);
 assert.equal(planCareerTransition(before.career,intent).reason,'relocation-not-authorized');
 target.housingVacancies=vacancy(available);
 assert.equal(target.housingVacancies,1);assert.equal(vacancy(competing),0);
 const moved=planCareerTransition(before.career,intent);assert.ok(moved.ok,moved.reason);
 const metadata=structuredClone(before.metadata),m=metadata.at(-1);
 m.cohortRevision++;m.membershipRevision++;m.lastWorldMs=competing.state.now;
 const adopted=createPopulationLifecycle(moved.next,metadata,approvedLifecycleEvidence);assert.ok(adopted.ok,adopted.reason);
 const packet=(frame,lifecycle)=>({...frame,lifecycle,grant:{source:'approved-synthetic-household-catchments',
  epoch:lifecycle.epoch,revision:lifecycle.revision,synthetic:true,formal:false,worldVersion:frame.version,
  worldMs:frame.state.now,districts:[from,target].map(q=>({city:q.city,districtId:q.districtId,doors:[address(q.city,6).id],
    bands:[{shareBps:10000,wallet:{currency:'联邦币',available:100,paidIncome:0,protected:0,limit:100}}]}))}});
 const compare=compileHouseholdSupply(JSON.parse(readFileSync(new URL('../../design/world/settlements.json',import.meta.url))));
 const args={previous:packet(available,before),current:packet(competing,adopted.state),move:{intent,receipt:moved.receipt}};
 const result=compare(args,approvedHouseholdOwner),here=result.districts.find(d=>d.districtId===districtId);
 assert.equal(here.change,1);assert.equal(here.restockChange,1);
 assert.equal(result.totals.change,0);assert.equal(result.totals.residents,25000000);
 assert.equal(result.charges,0);assert.equal(result.orders,0);
 return {incoming:here.change,extraRestock:here.restockChange,residents:result.totals.residents};
}
export async function continueHouseholdWeek(t,ctx,fork){
 observeWeeks(t.h);
 const first=await weekly(t);
 assert.equal(first.days.at(-1).paid.food,48);assert.equal(first.days.at(-1).sharedActivities,1);
 assert.equal(first.food.openStock,0);
 assert.deepEqual([first.work.looking,first.work.matched,first.work.distinctOpenings,first.work.competing],[2,2,1,1]);
 assert.equal(first.work.anticipatedWagesIncluded,0);assert.equal(first.employed,0);
 t.elapse(6*day-t.clock.worldMs);await processWorld(t.env);
 const second=await weekly(t);
 assert.equal(second.housing.renewalReserve,54);assert.equal(second.housing.termRemaining,6);
 assert.ok(second.food.openStock>0,'expected replenishment from the original bakery');
 const {paidToHolder,shift,commute}=await hire(t);
 const working=await weekly(t);
 assert.equal(working.days.at(-1).paidWages,12);assert.equal(working.days.at(-1).paidTotal,0);
 const beforeRent=balance(t);assert.equal(beforeRent,138+(paidToHolder?12:0));
 const next=approveSameHome(t);
 t.elapse(7*day-t.clock.worldMs);await processWorld(t.env);t.reopen();
 assert.equal((await readHouseholdWeek(t,approvedHouseholdOwner)).code,'home-changed-or-expired');
 const active=openHouseholdLease(t,approvedHouseholdOwner),offer=await active.view();
 assert.equal(offer.status,'ready',JSON.stringify(offer));assert.equal(balance(t),beforeRent);
 const available=await t.read(),alternate=await fork(t,ctx);
 const rival=(await guest(alternate.env.db,54)).id;
 await processWorld(alternate.env,rival,{type:'homeMarket',op:'rent',unit:t.h.unit,revision:0,price:54,request:'competing-renter'});
 const pressure=await openHouseholdLease(alternate,approvedHouseholdOwner).view();
 assert.equal(pressure.status,'unit-no-longer-vacant');assert.equal(pressure.housing.stockGap,1);
 assert.equal(balance(alternate),beforeRent);
 const q={operation:'rentAgain',requestId:crypto.randomUUID(),expectedLease:offer.lease,expectedVersion:offer.version,
  expectedWorldMs:offer.worldMs,expectedHouseholdRevision:offer.householdRevision,expectedLifecycleRevision:offer.lifecycleRevision};
 const renewed=await active.apply(q);assert.ok(renewed.ok,renewed.code);assert.equal((await active.apply(q)).replayed,true);
 assert.equal(balance(t),beforeRent-54);assert.equal((await active.resume().view()).householdRevision,next.revision);
 const moved=relocation(t,available,await alternate.read(),await t.read());
 // The synthetic proof owner now adopts the independently signed new roster.
 t.h=next;t.proof.household=next;delete t.proof.tenancy;delete t.proof.homeVisit;
 t.reopen();const final=await weekly(t),last=final.days.slice(-3);
 assert.deepEqual(last.map(x=>x.day),[5,6,7]);assert.deepEqual(last.map(x=>x.paidTotal),[48,0,54]);
 assert.deepEqual(last.map(x=>x.paidWages),[0,12,0]);assert.equal(last.at(-1).paid.housing,54);
 assert.equal(final.housing.termRemaining,42);assert.equal(final.employed,1);
 assert.equal(t.h.members.reduce((n,m)=>n+balance(t,m.actor),0),240+3*100-54-48+12-54);
 t.h.members[0].consent.shareWeeklyReceipts=false;
 assert.equal((await weekly(t)).days.at(-1).paid.housing,0);
 ctx.diagnostic(JSON.stringify({formal:false,days:last.map(d=>d.day),foodStock:[0,second.food.openStock],
  applicants:2,hires:1,commute,shift,spending:last.map(d=>d.paidTotal),sameHome:true,alternativeModel:moved}));
}

// Exercise the shared weekly read on each service's original settled world,
// never from hand-built receipt rows or another synthetic balance.
export async function verifyServiceWeek(t,category,amount,paidWages=0,actor=t.actor){
 const m=t.h.members.find(q=>q.actor===actor);
 Object.assign(m.consent,{shareWeeklyReceipts:true,shareConsumptionHistory:true,historyFromWorldMs:0});
 const before=(await t.read()).version,week=await weekly({...t,actor});
 const total=week.days.reduce((n,d)=>n+d.paid[category],0);
 assert.equal(total,amount);assert.equal(week.days.reduce((n,d)=>n+d.paidWages,0),paidWages);
 assert.equal(week.version,before);assert.equal((await t.read()).version,before);
}
