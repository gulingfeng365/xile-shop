import test from 'node:test';
import assert from 'node:assert/strict';
import {guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {homeTerm} from './home-market.mjs';
import {householdTrial,confirmMembers,travel,action} from './world63-household-demand-fixture.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {approvedHouseholdOwner,signedRoster} from './world63-household-demand-family.mjs';
import {openHouseholdLease} from './world63-household-demand-tenancy.mjs';

const day=86400000;
const open=t=>openHouseholdLease(t,approvedHouseholdOwner);
const base=t=>openHouseholdDemand(t,approvedHouseholdOwner);
const cash=(t,id=t.actor)=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
const request=v=>({operation:'rentAgain',requestId:crypto.randomUUID(),expectedLease:v.lease,expectedWorldMs:v.worldMs,
 expectedVersion:v.version,expectedHouseholdRevision:v.householdRevision,expectedLifecycleRevision:v.lifecycleRevision});
function authorize(t){
 const h=t.h,m=h.members[0];
 for(const current of h.members)current.consent.allowSameUnitRent=true;
 m.consent.maxSameUnitRent=54;
 const next=structuredClone(h);next.homeRevision++;next.revision++;
 confirmMembers(next);
 for(const n of next.members)Object.assign(n.consent,{allowSameUnitRent:true,until:15*day});
 t.proof.tenancy={source:'approved-synthetic-same-unit-rent',approved:true,id:'same-unit-request-1',
  epoch:t.proof.epoch,actor:t.actor,cid:m.cid,generation:m.generation,roster:signedRoster(h),
  home:h.home,unit:h.unit,homeRevision:h.homeRevision,city:h.city,districtId:h.districtId,
  currency:'联邦币',price:54,from:0,until:8*day,expiry:homeTerm,next};
 return t.proof.tenancy;
}
async function expire(t){
 t.elapse(7*day-t.clock.worldMs);await processWorld(t.env);
 assert.equal((await t.read()).state.tick,homeTerm);
 assert.equal((await base(t).view()).code,'home-changed-or-expired');
}
test('same-unit return after expiry requires an explicit second roster, preserves a real walk home and settles once',async ctx=>{
 const t=await householdTrial({employed:false,deposit:240});ctx.after(t.close);
 const lease=open(t),owner=base(t);
 assert.equal((await lease.view()).code,'rental-not-approved');
 const g=authorize(t),held=await lease.view(),firm=t.h.city*12+9;
 assert.equal(held.status,'lease-active');assert.equal(held.until,42);assert.equal(held.autoPay,false);
 assert.equal((await lease.apply(request(held))).code,'lease-active');assert.equal(cash(t),186);
 await travel(t,owner,'depart');await action(owner,'checkout');await travel(t,owner,'return');
 const consumed=await action(owner,'consume');assert.equal(consumed.journey.crossedDoors,4);
 const prior=cash(t);
 await expire(t);assert.equal(cash(t),prior);
 const before=(await t.read()).state,ready=await lease.view();
 assert.equal(ready.status,'ready',JSON.stringify(ready));assert.equal(ready.housing.allocated,1);
 assert.equal(ready.occupiedByFamily,false);assert.equal(ready.housing.priceTotal,54);
 const r=request(ready);
 assert.equal((await lease.apply({...r,price:1})).code,'invalid-rental-intent');
 assert.equal((await lease.apply({...r,expectedLease:'wrong-id'})).code,'stale-rental-source');
 g.price++;assert.equal((await lease.apply(r)).code,'rent-changed');g.price--;
 const token=t.h.members[0].consent;token.maxSameUnitRent--;
 assert.equal((await lease.view()).housing.budgetGap,1);token.maxSameUnitRent++;
 g.next.members[2].consent.allowSameUnitRent=false;
 assert.equal((await lease.apply(r)).code,'next-roster-not-approved');g.next.members[2].consent.allowSameUnitRent=true;
 const other={...t,actor:t.h.members[1].actor};
 assert.equal((await open(other).apply(r)).code,'rental-not-approved');
 const replace=t.h.members[3].actor,body=t.env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(replace).body;
 const restore=()=>t.env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(body,replace);
 const freeze=f=>t.env.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?').run(f,t.actor);
 function intercept(fn){
  let i=0;return open({...t,readProof:input=>{const p=t.readProof(input);if(++i===2)fn(p);return p}});
 }
 assert.equal((await intercept(p=>{p.tenancy.approved=false}).apply(r)).code,'rental-authority-changed');
 assert.equal((await intercept(()=>freeze(1)).apply(r)).code,'atomic-rental-conflict');freeze(0);
 assert.equal((await intercept(()=>t.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE kind='people' AND entity_id=?")
  .run(replace)).apply(r)).code,'atomic-rental-conflict');restore();
 assert.equal(cash(t),prior);assert.equal((await t.read()).version,ready.version);
 const [a,b]=await Promise.all([lease.apply(r),open(t).apply(r)]);
 assert.ok(a.ok&&b.ok,JSON.stringify([a,b]));assert.notEqual(a.replayed,b.replayed);
 const after=(await t.read()).state,tenant=after.people[t.actor];
 assert.equal(tenant.homeRevision,2);assert.equal(tenant.lease.until,84);assert.equal(tenant.lease.home,t.h.home);
 assert.equal(after.firms[firm].cash-before.firms[firm].cash,54);assert.equal(cash(t),prior-54);
 assert.equal(after.firms[firm].cash+cash(t),before.firms[firm].cash+prior);
 for(const m of t.h.members.slice(1))assert.equal(cash(t,m.actor),100);
 const oldTrip=before.householdTrips[t.actor],newTrip=after.householdTrips[t.actor];
 assert.notEqual(oldTrip.binding,newTrip.binding);assert.deepEqual({...oldTrip,binding:newTrip.binding},newTrip);
 t.reopen();const renewed=open(t),done=await renewed.view();
 assert.equal(done.status,'re-rented');assert.equal(done.housing.needed,0);
 assert.equal((await renewed.apply(r)).replayed,true);
 assert.equal((await renewed.apply(request(done))).code,'re-rented');
 assert.equal((await base(t).view()).code,'home-changed-or-expired');
 const resumes=renewed.resume(),active=await resumes.view();assert.ok(active.ok,active.code);
 assert.equal(active.householdRevision,2);assert.deepEqual(active.journey,consumed.journey);
 assert.equal((await open({...t,actor:t.h.members[1].actor}).resume().view()).householdRevision,2);
 t.elapse(day);await processWorld(t.env);
 assert.equal((await resumes.view()).householdRevision,2);
 assert.equal(t.env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta=-54').get(t.actor).n,2);
 assert.equal(cash(t),prior-54);assert.equal(t.h.revision,1);
 ctx.diagnostic(JSON.stringify({formal:false,until:[42,84],deposit:[prior,cash(t)],landlord:54,
  sameUnit:true,autoPay:false,doors:active.journey.crossedDoors}));
});
test('another renter can take the expired apartment, leaving stock zero with no relocation or debit',async ctx=>{
 const t=await householdTrial({employed:false,deposit:109});ctx.after(t.close);
 authorize(t);await expire(t);const lease=open(t),v=await lease.view();
 assert.equal(v.status,'preserve-household-budget');assert.equal(v.housing.budgetGap,1);
 assert.equal((await lease.apply(request(v))).code,'preserve-household-budget');
 const rival=(await guest(t.env.db,54)).id;
 await t.run({type:'homeMarket',op:'rent',unit:t.h.unit,revision:0,price:54,request:'rival.rent'},rival);
 const blocked=await lease.view();assert.equal(blocked.status,'unit-no-longer-vacant',JSON.stringify(blocked));
 assert.equal(blocked.housing.stockGap,1);assert.equal((await lease.apply(request(blocked))).code,'unit-no-longer-vacant');
 assert.equal((await lease.resume().view()).code,'home-changed-or-expired');
 assert.equal(cash(t),55);assert.equal(cash(t,rival),0);
 assert.equal((await t.read()).state.people[t.actor].homeRevision,1);
});
