import test from 'node:test';
import assert from 'node:assert/strict';
import {householdTrial} from './world63-household-demand-fixture.mjs';
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {readHouseholdWeek} from './world63-household-demand-week.mjs';

test('the first lease and a verified job start need two explicit history grants and never imply a wage',async ctx=>{
 const t=await householdTrial();ctx.after(t.close);
 const read=()=>readHouseholdWeek(t,approvedHouseholdOwner);
 const first=await read();
 assert.ok(first.ok,first.code);assert.equal(first.employed,1);
 assert.equal(first.days[0].covered,0);assert.equal(first.days[0].paidTotal,0);assert.equal(first.days[0].jobStarts,0);
 const me=t.h.members[0],token=me.consent;
 Object.assign(token,{shareWeeklyReceipts:true,historyFromWorldMs:0});
 assert.equal((await read()).days[0].paidTotal,0);
 token.shareConsumptionHistory=true;
 const granted=await read(),d=granted.days[0];
 assert.equal(d.covered,1);assert.equal(d.paid.housing,54);assert.equal(d.paidTotal,54);
 assert.equal(d.jobStarts,1);assert.equal(d.paidWages,0);assert.equal(d.unconfirmed,0);
 assert.equal(granted.housing.currentRentQuote,54);assert.equal(granted.housing.autoPay,false);
 const before=(await t.read()).version;
 let calls=0;
 const unstable=await readHouseholdWeek({...t,readProof:input=>{
  const proof=t.readProof(input);if(++calls===3)proof.household.members[0].consent.shareWeeklyReceipts=false;
  return proof;
 }},approvedHouseholdOwner);
 assert.equal(unstable.code,'week-authority-changed');
 token.historyFromWorldMs=1;assert.equal((await read()).days[0].covered,0);
 assert.equal((await t.read()).version,before);
});
