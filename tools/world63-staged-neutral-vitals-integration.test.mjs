import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {readState,writeState} from '../development/society/storage.mjs';
import {planWorld63ProtectionCounter,readWorld63CounterProof} from '../development/society/world63-protection-counter.mjs';
import {buildWorld63ProtectionAuthorization} from '../development/society/world63-protection-authorization.mjs';
import {readProtectiveKit,wearProtectiveKit} from '../development/society/protective-kit.mjs';
import {sceneCondition,sceneVitals} from '../development/society/player-scene-condition.mjs';
import {inspectIsolatedSameRoleWornEvidence} from '../development/society/world63-scoped-worn-readonly.mjs';
import {isolatedNeutralVitalsDDL,makeIsolatedNeutralVitals} from '../development/society/world63-isolated-neutral-vitals.mjs';

import {projectScopedSceneCondition} from '../development/society/world63-scoped-scene-condition.mjs';

// Reuse the original counter staging fixture and storage triggers unchanged.
// All writes are to two separate in-memory stores; no production feature.
const source=readFileSync(new URL('./world63-protection-counter.test.mjs',import.meta.url),'utf8');
const start=source.indexOf("const uid='native-fixture-uid'"),end=source.indexOf("\n\ntest(",start);
assert.ok(start>=0&&end>start);
const f=Function('DatabaseSync','readFileSync','writeState','readWorld63CounterProof','testURL',
 source.slice(start,end).replaceAll('import.meta.url','testURL')+
 ';return {uid,epochKey,vest,helmet,context,command,setup,savePlan,saveActor,proof};'
)(DatabaseSync,readFileSync,writeState,readWorld63CounterProof,import.meta.url);
const pinned={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,worldMs:1500,motionMs:1000,revision:2};
const authorize=(r,op,slot,instance,request)=>
 buildWorld63ProtectionAuthorization({readIssuedProtection:q=>readWorld63CounterProof({...r,epochKey:f.epochKey},q)})(
  {...f.context(r),actor:r.state.people[f.uid]},{op,slot,instance,request,ifVersion:r.version});

async function preexistingWorn(t){
 const original=f.setup();t.after(()=>original.sql.close());
 let r=await readState(original.db);
 for(const [slot,instance] of [['vest',f.vest],['helmet',f.helmet]]){
  const grant=planWorld63ProtectionCounter(f.context(r),f.command('borrow',instance,'integrated-borrow-'+slot));
  assert.ok(grant.ok);
  f.savePlan(original,r,grant);r=await readState(original.db);
  const request='integrated-worn-'+slot;
  const worn=await authorize(r,'equip',slot,instance,request);assert.ok(worn.changed);
  f.saveActor(original,r,worn.actor,request);r=await readState(original.db);
 }
 // Same already-staged scuffed vest pattern as original fixture, then use
 // real take-off/re-wear to persist the wear record before replay testing.
 const a=r.state.people[f.uid],used=wearProtectiveKit(a.vitals.protectionSlots,readProtectiveKit(a),46);
 assert.equal(used.spent,46);
 f.saveActor(original,r,{...a,health:9,fitness:50,vitals:{...a.vitals,natural:5,protectionSlots:used.record}},'fixture-prestate-only');
 r=await readState(original.db);
 for(const op of ['unequip','equip']){
  const request='integrated-prep-'+op;
  const worn=await authorize(r,op,'vest',f.vest,request);assert.ok(worn.changed);
  f.saveActor(original,r,worn.actor,request);r=await readState(original.db);
 }
 const a2=r.state.people[f.uid],scope=f.context(r).worldScope;
 const who={uid:f.uid,cid:a2.cid,generation:a2.generation,worldEpoch:f.epochKey,scope};
 const worn=inspectIsolatedSameRoleWornEvidence({...r,epochKey:f.epochKey},{
  uid:who.uid,cid:who.cid,generation:who.generation,epochKey:f.epochKey,worldScope:who.scope,worldVersion:r.version
 });
 assert.deepEqual(worn,{state:'same-role-read',verifiedShieldContribution:14,capacity:60,proofs:2,usableForWear:true});
 return {original,r,a2,who};
}
async function stage(t){
 const s=await preexistingWorn(t),{r,who,a2}=s;
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec(isolatedNeutralVitalsDDL);
 const owner=Object.freeze({}),identity=[who.uid,who.cid,who.generation,who.worldEpoch,who.scope];
 db.prepare('INSERT INTO fixture_vital_actor VALUES(?,?,?,?,?,?,?)').run(...identity,r.version,JSON.stringify(a2));
 db.prepare('INSERT INTO fixture_vital_clock VALUES(?,?)').run(who.worldEpoch,JSON.stringify(pinned));
 // Bridge existing committed, same-version native custody proof, no fake
 // product/source or inventory row. None of these records reach a live DB.
 for(const item of [f.helmet,f.vest]){
  const proof=f.proof(r,item);
  assert.ok(proof&&proof.worldVersion===r.version&&proof.instance===item);
  db.prepare('INSERT INTO fixture_vital_issued VALUES(?,?,?,?,?,?,?,?,?,?)').run(
   ...identity,proof.instance,proof.id,proof.issuerRevision,proof.status,proof.durability);
 }
 const nonce='integrated-abstract-01',sourceRef='isolated-source-01';
 const e={...who,nonce,sourceRef,source:'isolated-committed-scene-v1',kind:'abstract-heavy-contact',
  actorRevision:r.version,clockRevision:pinned.revision,worldMs:pinned.worldMs,motionMs:pinned.motionMs};
 db.prepare('INSERT INTO fixture_vital_event VALUES(?,?,?,?)').run(who.worldEpoch,nonce,sourceRef,JSON.stringify(e));
 const svc=makeIsolatedNeutralVitals({db,enabled:true,owner,actor:who});
 return {...s,db,nonce,owner,svc,get:()=>JSON.parse(db.prepare('SELECT snapshot FROM fixture_vital_actor WHERE uid=?').get(who.uid).snapshot),
  count:()=>db.prepare('SELECT count(*) n FROM fixture_vital_receipt').get().n};
}
test('original worn items, one abstract effect, natural shield and life floor match the existing view',async t=>{
 const s=await stage(t),{who,r}=s;
 const savedBefore=await readState(s.original.db),before=s.get();
 assert.deepEqual([sceneVitals(before).natural,sceneCondition(before,1500).protection.value,before.health],[5,14,9]);
 const start=sceneCondition(before,1500);
 assert.deepEqual([start.shield.value,start.shield.max,start.health.value],[19,90,9]);
 assert.deepEqual(s.svc.apply(s.owner,s.nonce),{ok:true,replay:false,receipt:{revision:r.version+1,health:1,shield:0}});
 const a=s.get(),v=sceneCondition(a,1500);
 assert.deepEqual([sceneVitals(a).natural,a.vitals.protectionSlots.slots.helmet.durability,
  a.vitals.protectionSlots.slots.vest.durability,a.health],[0,0,0,1]);
 assert.deepEqual([v.shield.value,v.shield.max,v.health.value,v.protection.value,v.injury],[0,90,1,0,'requires-care']);
 assert.equal(a.vitals.protectionWear.items[f.helmet].remaining,0);
 assert.equal(a.vitals.protectionWear.items[f.vest].remaining,0);
 assert.deepEqual([a.cid,a.generation,a.deceased],[who.cid,who.generation,undefined]);
 assert.equal(s.svc.apply(s.owner,s.nonce).replay,true);
 assert.equal(s.count(),1);
 assert.deepEqual(await readState(s.original.db),savedBefore,'no write to committed staging inventory or receipt store');
});
test('withdrawn source or wrong caller: neither visible bar, the worn slots, nor receipt changes',async t=>{
 const s=await stage(t),snapshot=s.get(),view=sceneCondition(snapshot,1500);
 assert.equal(s.svc.apply({},s.nonce).code,'authority-unavailable');
 s.db.prepare("UPDATE fixture_vital_issued SET status='withdrawn' WHERE instance=?").run(f.helmet);
 assert.equal(s.svc.apply(s.owner,s.nonce).code,'unverified-issued-instance');
 assert.deepEqual(s.get(),snapshot);
 assert.deepEqual(sceneCondition(s.get(),1500),view);
 assert.equal(s.count(),0);
});

test('latest real cabinet-snapshot withdrawal hides shield bonus, without changing natural shield or life',async t=>{
 const s=await preexistingWorn(t),{original,r,a2,who}=s;
 const context=current=>({
  uid:who.uid,cid:who.cid,generation:who.generation,worldScope:who.scope,
  epochKey:who.worldEpoch,worldVersion:current.version
 });
 const scoped=current=>projectScopedSceneCondition({...current,epochKey:who.worldEpoch},context(current),1500);
 const before=scoped(r);
 assert.deepEqual(before,sceneCondition(a2,1500));
 assert.deepEqual([before.health.value,before.shield.value,before.protection.value],[9,19,14]);
 const stock=r.state.privateProtectionCounters;
 original.commit({...r.state,privateProtectionCounters:{...stock,1:{...stock[1],enabled:false}}},
  {actor:'',request:'fixture-issuer-withdrawn',command:'fixture-issuer-status-only',delta:0,version:r.version+1},r.previous);
 const latest=await readState(original.db),latestBefore=JSON.stringify(latest.state);
 assert.equal(f.proof(latest,f.helmet),null);
 const actual=scoped(latest);
 assert.deepEqual(actual,{health:before.health,shield:{value:5,max:30},swimTrained:before.swimTrained,injury:before.injury});
 assert.equal(sceneCondition(latest.state.people[who.uid],1500).shield.value,19,'old ungated shape still has old slot storage');
 assert.deepEqual(latest.state.people[who.uid],r.state.people[who.uid],'withdrawal does not rewrite wearable custody');
 assert.equal(projectScopedSceneCondition({...latest,epochKey:who.worldEpoch},context(r),1500),null);
 assert.equal(projectScopedSceneCondition({...latest,epochKey:who.worldEpoch},{...context(latest),generation:2},1500),null);
 assert.equal(projectScopedSceneCondition({...latest,epochKey:who.worldEpoch},{...context(latest),worldScope:'b'.repeat(64)},1500),null);
 assert.equal(JSON.stringify(latest.state),latestBefore);
});
