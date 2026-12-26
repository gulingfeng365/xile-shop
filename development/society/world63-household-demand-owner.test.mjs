import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {confirmMembers,householdTrial,action,travel,demandRequest,nativeShift} from './world63-household-demand-fixture.mjs';

const open=t=>openHouseholdDemand(t,approvedHouseholdOwner);
const account=(t,id=t.actor)=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
const update=(t,sql,...args)=>t.env.db.prepare(sql).run(...args);
const dbCount=t=>t.env.db.prepare('SELECT count(*) n FROM society_receipts').get().n;
const fail=(r,code)=>{assert.equal(r.ok,false);assert.equal(r.code,code)};
const amount=(t,request)=>t.env.db.prepare('SELECT delta FROM society_receipts WHERE actor=? AND request_id=?').get(t.actor,request).delta;
const unexposed=(v,t)=>{
 const text=JSON.stringify(v);
 for(const m of t.h.members){assert.ok(!text.includes(m.actor));assert.ok(!text.includes(m.cid))}
 for(const k of ['token','consent','deposit','generation','password','roster'])assert.ok(!text.includes(k));
};
function mutateEntity(t,kind,id,change){
 const q=t.env.db.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get(kind,String(id));
 const data=JSON.parse(q.body);change(data);
 update(t,'UPDATE society_entities SET body=? WHERE kind=? AND entity_id=?',JSON.stringify(data),kind,String(id));
}

test('mapped lease → attendance → confirmed salary → one atomic sale → walk home → eat, restored twice',async ctx=>{
 const t=await householdTrial();ctx.after(t.close);
 let owner=open(t),v=await owner.view();
 assert.equal(v.formal,false);assert.equal(v.currency,'联邦币');
 assert.equal(account(t),12);assert.equal(amount(t,'lease'),-54);
 assert.deepEqual(v.housing,{people:4,capacity:4,kind:'rented',renewalReserve:0});
 assert.deepEqual(v.roles.map(r=>r.status),['employed:6','student','retired','unemployed']);
 assert.deepEqual(v.roles.map(r=>r.activity),['go-to-work','go-to-school','retired-at-home','at-home']);
 assert.equal(v.needs.transport.needed,2);assert.equal(v.needs.education.needed,1);
 assert.equal(v.needs.food.needed,4);assert.equal(v.food.budgetGap,1);assert.equal(v.paidIncomeToday,0);unexposed(v,t);
 fail(await owner.apply(demandRequest(v,'checkout')),'not-at-counter');
 const depart=demandRequest(v,'depart');
 fail(await owner.apply({...depart,x:420}),'invalid-intent');
 v=await action(owner,'depart',v);
 assert.equal(v.journey.room,'road-993307005:1');assert.equal(v.journey.walkedMetres,0);
 assert.equal((await owner.apply(depart)).replayed,true);
 fail(await owner.apply({...depart,operation:'walk'}),'request-conflict');
 fail(await owner.apply(demandRequest(v,'walk')),'motion-clock-gap');
 t.elapse(192000);v=await action(owner,'walk',v);
 assert.equal(v.journey.room,'street');assert.equal(v.journey.crossedDoors,1);
 const near={room:'street',x:v.journey.x,y:v.journey.y,radius:40,visibleIds:new Set()};
 const scene=(await owner.view(near)).scene;
 assert.equal(scene.id,t.h.members[0].localId);assert.equal(scene.addedPopulation,0);
 assert.equal((await owner.view({...near,x:near.x+75})).scene,null);
 near.visibleIds.add(scene.id);assert.equal((await owner.view(near)).scene,null);
 t.reopen();owner=open(t);
 assert.deepEqual(await owner.view(),v);
 for(let i=0;v.journey.phase==='commuting';i++){
  assert.ok(i<16);t.elapse(192000);v=await action(owner,'walk',v);
 }
 assert.equal(v.journey.phase,'at-work');assert.equal(v.journey.crossedDoors,2);
 assert.deepEqual(v.journey.rooms,['road-993307005:1','street','district-22-6:1']);
 assert.ok(v.journey.walkedMetres>390&&v.journey.waitMs>0);
 fail(await owner.apply(demandRequest(v,'counter')),'confirmed-shift-needed');
 const earned=await nativeShift(t,owner,async duty=>{
  const held=await owner.view();
  assert.equal(held.paidIncomeToday,0);assert.equal(duty.account.deposit,12);
  assert.equal(held.roles[1].activity,'class');assert.equal(held.roles[3].activity,'seek-work');
  assert.equal(duty.me.work.escrow,12);assert.equal(held.food.budgetGap,1);
 });
 assert.equal(earned,12);assert.equal(amount(t,'shift.pay.0'),12);assert.equal(account(t),24);
 v=await travel(t,owner,'counter');
 assert.equal(v.paidIncomeToday,12);assert.equal(v.food.allocated,1);
 assert.equal(v.journey.phase,'at-counter');assert.equal(v.journey.price,18);
 const req=demandRequest(v,'checkout'),before=dbCount(t);
 const q=(await t.read()).state.firms[t.firm];
 // A concurrent bank freeze and an intervening price/inventory change
 // are independent of the projected demand. No change is force-accepted.
 update(t,'UPDATE bank_accounts SET frozen=1 WHERE user_id=?',t.actor);
 fail(await owner.apply(req),'spending-not-approved');
 update(t,'UPDATE bank_accounts SET frozen=0 WHERE user_id=?',t.actor);
 mutateEntity(t,'firms',t.firm,p=>{p.stock=1});
 fail(await owner.apply(req),'quote-changed');
 mutateEntity(t,'firms',t.firm,p=>{p.stock=0});
 fail(await owner.apply(req),'sold-out-or-closed');
 assert.equal((await owner.view()).needs.food.stockGap,4);
 mutateEntity(t,'firms',t.firm,p=>{p.stock=q.stock});
 assert.equal(dbCount(t),before);assert.equal(account(t),24);
 // Simulate storage failure after the bank trigger. All four writes roll back.
 t.env.db.exec("CREATE TRIGGER fixture_abort BEFORE INSERT ON society_entities WHEN NEW.kind='people' BEGIN SELECT RAISE(ABORT,'fixture'); END");
 fail(await owner.apply(req),'atomic-conflict');
 assert.equal(dbCount(t),before);assert.equal(account(t),24);
 assert.deepEqual((await t.read()).state.firms[t.firm],q);
 assert.equal((await owner.view()).meals,0);
 t.env.db.exec('DROP TRIGGER fixture_abort');
 const [one,two]=await Promise.all([owner.apply(req),open(t).apply(req)]);
 assert.ok(one.ok&&two.ok);assert.notEqual(one.replayed,two.replayed);
 assert.equal(dbCount(t),before+1);assert.equal(amount(t,req.requestId),-18);
 const changed=(await t.read()).state,shop=changed.firms[t.firm];
 assert.equal(shop.stock,q.stock-1);assert.equal(shop.cash+account(t),q.cash+24);
 assert.equal(account(t),6);assert.equal(changed.people[t.actor].bag[6],1);
 assert.equal(changed.worldEventRelay.events.filter(e=>e.kind==='item.purchased').length,1);
 for(const m of t.h.members.slice(1))assert.equal(account(t,m.actor),100);
 t.reopen();owner=open(t);
 assert.equal((await owner.apply(req)).replayed,true);
 v=await owner.view();assert.equal(v.energy,60);assert.equal(v.meals,1);assert.equal(v.mealConsumedToday,false);
 fail(await owner.apply(demandRequest(v,'checkout')),'not-at-counter');
 fail(await owner.apply(demandRequest(v,'consume')),'no-returned-purchase');
 v=await travel(t,owner,'return');assert.equal(v.journey.crossedDoors,4);
 assert.deepEqual(v.journey.rooms,['road-993307005:1','street','district-22-6:1','street','road-993307005:1']);
 assert.equal(v.journey.phase,'home');assert.ok(v.journey.walkedMetres>780);
 const eat=demandRequest(v,'consume');
 v=await action(owner,'consume',v);assert.equal(v.meals,0);assert.equal(v.energy,95);
 assert.equal(v.mealConsumedToday,true);assert.equal(v.needs.food.needed,3);
 assert.equal(account(t),66-54+12-18);assert.equal((await owner.apply(eat)).replayed,true);
 fail(await owner.apply(demandRequest(v,'consume')),'no-returned-purchase');
 fail(await owner.apply(demandRequest(v,'depart')),'already-travelling-or-finished');
 unexposed(v,t);
 ctx.diagnostic(JSON.stringify({formal:false,version:v.version,steps:v.journey.steps,walked:v.journey.walkedMetres,
  doors:v.journey.crossedDoors,signalWaitMs:v.journey.waitMs,earned,price:18,deposit:account(t),energy:v.energy,meals:v.meals}));
});

test('identity, consent, age, housing capacity, changed members, cross-district claims, clock and formal binding fail closed',async ctx=>{
 const t=await householdTrial({employed:false});ctx.after(t.close);
 const owner=open(t),base=await owner.view(),n=dbCount(t),{h,proof}=t;
 assert.equal(base.ok,true);assert.equal(base.roles[0].status,'unemployed');
 assert.throws(()=>openHouseholdDemand(t),/isolated-owner-required/);
 const req=demandRequest(base,'depart');
 fail(await owner.apply(req),'nothing-affordable-in-stock');
 h.members[0].consent.confirmed=false;fail(await owner.view(),'missing-or-expired-consent');
 h.members[0].consent.confirmed=true;h.members[0].consent.until=0;
 fail(await owner.apply(req),'missing-or-expired-consent');confirmMembers(h);
 h.capacity--;fail(await owner.view(),'household-or-capacity');h.capacity++;
 const leaving=h.members.pop();fail(await owner.view(),'missing-or-expired-consent');
 h.revision++;confirmMembers(h);
 assert.equal((await owner.view()).needs.food.needed,3);
 fail(await owner.apply(req),'stale-world');
 h.members.push(leaving);h.revision++;confirmMembers(h);
 assert.equal((await owner.view()).needs.food.needed,4);
 const original=h.districtId;
 h.districtId='YD-JH-01-D02';confirmMembers(h);
 fail(await owner.view(),'member-moved-or-unverified');h.districtId=original;confirmMembers(h);
 proof.outlets[0].districtId='YD-JH-01-D02';
 fail(await owner.view(),'outside-service-district');proof.outlets[0].districtId=original;
 proof.lifecycleRevision++;fail(await owner.view(),'population-unverified');proof.lifecycleRevision--;
 proof.lifecycle.career.cohorts[0].age++;
 fail(await owner.view(),'population-unverified');proof.lifecycle.career.cohorts[0].age--;
 h.homeRevision++;confirmMembers(h);fail(await owner.view(),'home-changed-or-expired');
 h.homeRevision--;confirmMembers(h);
 mutateEntity(t,'people',t.actor,p=>{delete p.cid});fail(await owner.view(),'identity-changed');
 mutateEntity(t,'people',t.actor,p=>{p.cid=h.members[0].cid;p.generation++});
 fail(await owner.view(),'identity-changed');mutateEntity(t,'people',t.actor,p=>{p.generation--});
 t.clock.paused=true;t.clock.rate=0;fail(await owner.view(),'clock-or-world-unavailable');
 t.clock.paused=false;t.clock.rate=1.5;
 t.env[existingWorld63]=true;
 fail(await owner.apply(req),'isolated-owner-required');assert.throws(()=>open(t),/isolated-owner-required/);
 delete t.env[existingWorld63];
 update(t,"UPDATE society_receipts SET command='foreign' WHERE version=1");
 fail(await owner.view(),'isolated-fixture-required');
 assert.equal(dbCount(t),n);assert.equal(account(t),12);
});
