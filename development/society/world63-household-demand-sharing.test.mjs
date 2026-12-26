import test from 'node:test';
import assert from 'node:assert/strict';
import {backup} from 'node:sqlite';
import {continueHouseholdWeek} from './world63-household-demand-week.fixture.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {processWorld} from './worker.mjs';
import {readState} from './storage.mjs';
import {presence} from './presence.mjs';
import {sandbox} from './preview.mjs';
import {householdTrial,travel,action,demandRequest} from './world63-household-demand-fixture.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {openHouseholdSharing} from './world63-household-demand-sharing.mjs';
import {readHouseholdContinuity} from './world63-household-demand-continuity.mjs';

const day=86400000;
const participant=(t,m)=>({...t,actor:m.actor});
const open=(t,m)=>openHouseholdSharing(participant(t,m),approvedHouseholdOwner);
const owner=(t,m)=>openHouseholdDemand(participant(t,m),approvedHouseholdOwner);
const cash=(t,m)=>t.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(m.actor).deposit;
const request=(v,operation)=>({operation,requestId:crypto.randomUUID(),expectedVisit:v.visit,expectedWorldMs:v.worldMs,
 expectedVersion:v.version,expectedHouseholdRevision:v.householdRevision,expectedLifecycleRevision:v.lifecycleRevision});
async function fork(t,ctx){
 // Only this test's own synthetic fixture can be branched. Keep the original
 // day, clocks, authorizations and buyer state for independent decline paths.
 const dir=mkdtempSync(join(tmpdir(),'xile-visit-')),file=join(dir,'branch.sqlite');
 let copy;ctx.after(()=>{copy?.db.close();rmSync(dir,{recursive:true,force:true})});
 await backup(t.env.db,file);copy=sandbox(file);
 return {...t,env:{...t.env,db:copy.db,XILE_DB:copy.XILE_DB},read:()=>readState(copy.XILE_DB)};
}
function approve(t,buyer,guest){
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
test('two residents choose separately, one real extra meal and a private chess game',async ctx=>{
 const t=await householdTrial({employed:false,deposit:240});ctx.after(t.close);
 const [b,,a]=t.h.members;
 b.consent.maxDailyFood=60;Object.assign(a.consent,{allowOwnFood:true,maxDailyFood:30});
 const guest=owner(t,a),buyer=owner(t,b);
 t.elapse(5*day);await processWorld(t.env);
 const stock0=(await t.read()).state.firms[t.firm],start=cash(t,b);
 assert.equal(stock0.stock,2);assert.equal(start,186);
 const counter=await travel(t,guest,'depart');assert.equal(counter.journey.price,24);
 // A member withdraws permission for a personal charge and walks home.
 a.consent.maxDailyFood=0;
 assert.equal((await guest.apply(demandRequest(counter,'checkout'))).code,'spending-not-approved');
 const one=(await travel(t,guest,'return')).journey;assert.equal(one.phase,'home');assert.equal(cash(t,a),100);
 await travel(t,buyer,'depart');const paid=await action(buyer,'checkout');
 assert.equal(paid.meals,1);assert.equal(paid.paidForFoodToday,24);assert.equal(cash(t,b),162);
 const donor=open(t,b),receiver=open(t,a);
 assert.equal((await donor.view()).code,'visit-not-approved');approve(t,b,a);
 const ready=await donor.view();
 assert.equal(ready.state,'one-extra-available',JSON.stringify(ready));assert.equal(ready.stock,1);
 const buy=request(ready,'buyMeal');
 assert.equal((await donor.apply({...buy,price:1})).code,'invalid-sharing-intent');
 assert.equal((await donor.apply(buy)).code,'fresh-personal-presence-required');
 t.proof.homeVisit.price++;assert.equal((await donor.view()).state,'meal-price-changed');t.proof.homeVisit.price--;
 b.consent.maxDailyFood=40;assert.equal((await donor.view()).state,'preserve-household-budget');b.consent.maxDailyFood=60;
 a.consent.visit.meal=false;assert.equal((await donor.apply(buy)).code,'visit-consent-required');a.consent.visit.meal=true;
 const stock=n=>t.env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.stock',?) WHERE kind='firms' AND entity_id=?")
  .run(n,String(t.firm));
 stock(0);assert.equal((await donor.view()).state,'sold-out-or-closed');stock(1);
 const present=(source,m,j)=>presence(source.env.XILE_DB,m.actor,j,Date.now(),source.clock.worldMs);
 await present(t,b,paid.journey);
 const pair=await Promise.all([donor.apply(buy),donor.apply(buy)]);
 assert.ok(pair.every(r=>r.ok),JSON.stringify(pair));assert.notEqual(pair[0].replayed,pair[1].replayed);
 const post=(await t.read()).state;
 assert.equal(post.firms[t.firm].stock,0);assert.equal(post.people[b.actor].bag[6],2);
 assert.equal(cash(t,b),138);assert.equal(cash(t,b)+post.firms[t.firm].cash,start+stock0.cash);
 assert.equal((await buyer.view()).paidForFoodToday,48);
 const back=await travel(t,buyer,'return'),fed=await action(buyer,'consume',back),two=fed.journey;
 assert.equal(fed.meals,1);assert.equal(fed.energy,100);assert.equal(two.room,one.room);
 assert.equal(Math.hypot(one.x-two.x,one.y-two.y),99);
 assert.equal((await receiver.view()).state,'can-offer');
 const both=async source=>{await present(source,b,two);await present(source,a,one)};
 const offer=request(await donor.view(),'giftOffer');
 assert.equal((await receiver.apply(offer)).code,'visit-action-not-available');
 await both(t);assert.ok((await donor.apply(offer)).ok);
 const pending=await receiver.view();assert.equal(pending.state,'meal-offered',JSON.stringify(pending));
 assert.deepEqual(pending.actions,['giftDecline','giftAccept']);
 assert.deepEqual((await donor.view()).actions,['giftWithdraw']);
 const accept=request(pending,'giftAccept');
 assert.equal((await donor.apply(accept)).code,'visit-action-not-available');
 assert.equal((await receiver.apply({...accept,alias:crypto.randomUUID()})).code,'invalid-sharing-intent');
 assert.equal((await t.read()).state.people[b.actor].bag[6],1);
 for(const [who,op] of [[a,'giftDecline'],[b,'giftWithdraw']]){
  const copy=await fork(t,ctx),peer=open(copy,who);await peer.view();
  await both(copy);const result=await peer.apply(request(pending,op));assert.ok(result.ok,result.code);
  const s=(await copy.read()).state;assert.equal(s.people[b.actor].bag[6],1);assert.equal(s.people[a.actor].bag[6]??0,0);
  assert.equal(s.people[a.actor].incomingGift,undefined);assert.equal((await peer.view()).state,'meal-cancelled');
  assert.equal(cash(copy,b),138);assert.equal(cash(copy,a),100);
 }
 await present(t,b,two);await presence(t.env.XILE_DB,a.actor,{leave:true});
 assert.equal((await receiver.apply(accept)).code,'fresh-personal-presence-required');
 await both(t);
 const yes=await receiver.apply(accept);assert.ok(yes.ok,JSON.stringify(yes));
 const given=(await t.read()).state;
 assert.equal(given.people[b.actor].bag[6],0);assert.equal(given.people[a.actor].bag[6],1);
 assert.equal(given.worldEventRelay.events.filter(e=>e.kind==='gift.received'&&e.actor===a.actor&&e.data.item===6).length,1);
 t.reopen();
 const accepted=open(t,a),payer=open(t,b);
 assert.equal((await accepted.apply(accept)).replayed,true);
 const pendingMeal=await readHouseholdContinuity(participant(t,a),approvedHouseholdOwner);
 assert.equal(pendingMeal.supply,'in-bag');assert.equal(pendingMeal.suggestedActivity,'review-home-meal');
 const eat=request(await accepted.view(),'eatMeal');
 await both(t);assert.ok((await accepted.apply(eat)).ok);
 const served=await owner(t,a).view();
 assert.equal(served.energy,100);assert.equal(served.meals,0);assert.equal(served.mealConsumedToday,true);
 assert.equal(cash(t,a),100);assert.equal((await accepted.apply(eat)).replayed,true);
 const available=await payer.view();assert.equal(available.state,'can-invite',JSON.stringify(available));
 assert.equal(available.leisure.allocated,1);
 a.consent.visit.hobby=null;assert.deepEqual((await payer.view()).actions,[]);a.consent.visit.hobby=6;
 const invite=request(available,'invite');await both(t);
 assert.ok((await payer.apply(invite)).ok);
 await both(t);const invitation=await accepted.view();assert.equal(invitation.state,'invited');
 const joinGame=request(invitation,'accept');
 assert.equal((await payer.apply(joinGame)).code,'visit-action-not-available');
 await both(t);
 const played=await accepted.apply(joinGame);assert.ok(played.ok,JSON.stringify(played));
 assert.equal((await accepted.apply(joinGame)).replayed,true);
 const after=(await t.read()).state;
 for(const m of [a,b]){
  const hobbies=after.people[m.actor].leisure;
  assert.equal(hobbies.active.open,false);assert.equal(hobbies.active.room,two.room);
  assert.equal(hobbies.skills[6].together,1);assert.equal(hobbies.album.length,1);
 }
 const done=await payer.view();assert.equal(done.state,'practiced-together');assert.equal(done.leisure.needed,0);
 assert.deepEqual(done.actions,[]);
 for(const v of [pending,invitation,done])for(const forbidden of [a.actor,b.actor,a.cid,b.cid,'alias','deposit','roster'])
  assert.ok(!JSON.stringify(v).includes(forbidden));
 const daily=await readHouseholdContinuity(participant(t,a),approvedHouseholdOwner);
 assert.equal(daily.history.days.at(-1).bought,2);assert.equal(daily.history.days.at(-1).eatenAtHome,2);
 assert.equal(cash(t,b),138);assert.equal(cash(t,a),100);
 ctx.diagnostic(JSON.stringify({formal:false,householdSpend:48,shopGain:post.firms[t.firm].cash-stock0.cash,
  meals:[2,0],energy:[fed.energy,served.energy],doors:[two.crossedDoors,one.crossedDoors],sharedActivities:1}));
 await continueHouseholdWeek(t,ctx,fork);
});
