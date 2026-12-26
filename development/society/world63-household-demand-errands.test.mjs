import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedHouseholdOwner as owner} from './world63-household-demand-family.mjs';
import {householdTrial} from './world63-household-demand-fixture.mjs';
import {planHouseholdErrands} from './world63-household-demand-errands.mjs';

test('a real shared entrance schedules only today’s requested adult errands and respects subsequent withdrawals',async ctx=>{
 const t=await householdTrial({market:true,employed:false,deposit:120});ctx.after(t.close);
 const here=()=>planHouseholdErrands(t,owner);
 const {version}=await t.read();
 await assert.rejects(planHouseholdErrands(t,null),/isolated-owner-required/);
 assert.deepEqual((await here()).slots,[]);
 for(const m of t.h.members)Object.assign(m.consent,{queueFoodDay:0,allowOwnFood:true});
 const full=await here();assert.equal(full.version,version);assert.equal(full.formal,false);
 assert.deepEqual(full.slots,[3,0,2]);assert.deepEqual(full.waitForSpace,[]);
 t.h.members[3].consent.queueFoodDay=1;
 assert.deepEqual((await here()).slots,[0,2]);
 t.h.members[0].consent.allowOwnFood=false;
 assert.deepEqual((await here()).slots,[2]);
 t.reopen();assert.deepEqual((await here()).slots,[2]);
 let changed=false;
 const context={...t,readProof:at=>{
  const proof=t.readProof(at);
  if(changed)proof.household.members[2].consent.confirmed=false;
  changed=true;return proof;
 }};
 await assert.rejects(planHouseholdErrands(context,owner),/authority-changed|missing-or-expired-consent/);
 const after=await t.read();assert.equal(after.version,version);
 assert.equal(Object.keys(after.state.householdTrips??{}).length,0);
});
