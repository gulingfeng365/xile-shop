import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {readState,writeState} from '../development/society/storage.mjs';
import {buildWorld63ProtectionAuthorization} from '../development/society/world63-protection-authorization.mjs';
import {planWorld63ProtectionCounter,readWorld63CounterProof} from '../development/society/world63-protection-counter.mjs';
import {readWorld63ProtectionCounterView} from '../development/society/world63-protection-counter-view.mjs';
import {inspectIsolatedSameRoleWornEvidence} from '../development/society/world63-scoped-worn-readonly.mjs';

// Runtime-only test extension of the existing Sol fixture. No new inventory,
// item IDs or issuance authority. Reuse the exact existing SQLite fixture,
// helpers, migrations and native version guard without invoking its other tests.
const source=readFileSync(new URL('./world63-protection-counter.test.mjs',import.meta.url),'utf8');
const start=source.indexOf("const uid='native-fixture-uid'"),end=source.indexOf("\n\ntest(",start);
assert.ok(start>=0&&end>start);
const f=Function('DatabaseSync','readFileSync','writeState','readWorld63CounterProof','testURL',
 source.slice(start,end).replaceAll('import.meta.url','testURL')+
 ';return {uid,other,epochKey,origin,vest,helmet,context,command,stock,setup,savePlan,saveActor,proof};'
)(DatabaseSync,readFileSync,writeState,readWorld63CounterProof,import.meta.url);

const authorized=(read,op,slot,instance,request,ifVersion=read.version)=>
 buildWorld63ProtectionAuthorization({readIssuedProtection:q=>readWorld63CounterProof({...read,epochKey:f.epochKey},q)})(
  {...f.context(read),actor:read.state.people[f.uid]},
  {op,slot,instance,request,ifVersion});
const inspect=read=>{
 const ctx=f.context(read),role=read.state.people[f.uid];
 return inspectIsolatedSameRoleWornEvidence({...read,epochKey:f.epochKey},{
  uid:f.uid,cid:role.cid,generation:role.generation,worldScope:ctx.worldScope,epochKey:f.epochKey,worldVersion:read.version
 });
};
const mine=read=>readWorld63ProtectionCounterView(f.context(read),{firm:1}).groups.map(x=>[x.slot,x.mine?.worn,x.mine?.remaining]);
const setup=async()=>{
 const box=f.setup();let read=await readState(box.db);
 for(const [slot,instance] of [['vest',f.vest],['helmet',f.helmet]]){
  const borrow=f.command('borrow',instance,'stage-borrow-'+slot),issued=planWorld63ProtectionCounter(f.context(read),borrow);
  assert.equal(issued.ok,true);
  f.savePlan(box,read,issued);read=await readState(box.db);
  const wear='stage-initial-'+slot,planned=await authorized(read,'equip',slot,instance,wear);
  assert.equal(planned.changed,true);
  f.saveActor(box,read,planned.actor,wear);read=await readState(box.db);
 }
 return {box,read};
};
const receiptCount=box=>box.sql.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(f.uid).n;

test('original stored issuance, both slots, stale opposing request, exact re-equip, no stock or wallet change',async()=>{
 const {box,read}=await setup();
 try{
  const priorStock=structuredClone(read.state.privateProtectionCounters);
  const priorCustody=structuredClone(read.state.people[f.uid].vitals.privateProtectionCustody);
  const startCount=receiptCount(box);
  assert.deepEqual(mine(read),[['helmet',true,14],['vest',true,46]]);
  assert.deepEqual(inspect(read),{state:'same-role-read',verifiedShieldContribution:60,capacity:60,proofs:2,usableForWear:true});
  const take=await authorized(read,'unequip','vest',f.vest,'stage-take-winner');
  const rival=await authorized(read,'unequip','vest',f.vest,'stage-take-loser');
  assert.equal(take.changed,true);assert.equal(rival.changed,true);
  f.saveActor(box,read,take.actor,'stage-take-winner');
  assert.throws(()=>f.saveActor(box,read,rival.actor,'stage-take-loser'),/society_conflict/);
  const removed=await readState(box.db);
  assert.equal(receiptCount(box),startCount+1);
  assert.equal(removed.version,read.version+1);
  assert.deepEqual(mine(removed),[['helmet',true,14],['vest',false,46]]);
  assert.equal(inspect(removed).verifiedShieldContribution,14);
  assert.equal((await authorized(removed,'equip','vest',f.vest,'stage-stale-opposed',read.version)).reason,'stale-snapshot');
  const duplicate=await authorized(removed,'unequip','vest',f.vest,'stage-take-winner');
  assert.equal(duplicate.reason,'already-stored');assert.equal(duplicate.changed,false);
  const again=await authorized(removed,'equip','vest',f.vest,'stage-equip-again');
  assert.equal(again.changed,true);
  f.saveActor(box,removed,again.actor,'stage-equip-again');
  const restored=await readState(box.db);
  assert.deepEqual(mine(restored),mine(read));
  assert.deepEqual(inspect(restored),inspect(read));
  assert.deepEqual(restored.state.privateProtectionCounters,priorStock);
  assert.deepEqual(restored.state.people[f.uid].vitals.privateProtectionCustody,priorCustody);
  assert.equal(receiptCount(box),startCount+2);
  assert.equal(box.sql.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.uid).deposit,210);
 }finally{box.sql.close();}
});

test('failed role wear transaction leaves both committed projections and all receipts invariant',async()=>{
 const {box,read}=await setup();
 try{
  const total=receiptCount(box);
  const planned=await authorized(read,'unequip','helmet',f.helmet,'stage-failure-helmet');
  assert.ok(planned.changed);
  box.sql.exec(`CREATE TRIGGER stage_wear_failure BEFORE INSERT ON society_entities
   WHEN NEW.kind='people' AND NEW.entity_id='native-fixture-uid' BEGIN SELECT RAISE(ABORT,'stage fixture fault'); END;`);
  assert.throws(()=>f.saveActor(box,read,planned.actor,'stage-failure-helmet'),/stage fixture fault/);
  const after=await readState(box.db);
  assert.equal(after.version,read.version);
  assert.deepEqual(after.state,read.state);
  assert.equal(receiptCount(box),total);
  assert.deepEqual(mine(after),[['helmet',true,14],['vest',true,46]]);
  assert.equal(inspect(after).verifiedShieldContribution,60);
 }finally{box.sql.close();}
});
