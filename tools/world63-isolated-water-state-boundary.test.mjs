import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../development/society/world63-isolated-water-vitals-provenance.mjs';
import {initializeIsolatedWaterEffectIssuer} from '../development/society/world63-isolated-water-effect-issuer.mjs';
import {createIsolatedWaterStateBoundary,isolatedWaterStateBoundaryPolicy} from '../development/society/world63-isolated-water-state-boundary.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const parent=read('./world63-isolated-water-vitals.test.mjs');
const s=parent.indexOf('const who='),e=parent.indexOf('\ntest(',s);assert.ok(s>=0&&e>s);
const {fixture,who,nonce,session,topology,sourceRef,clock}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 parent.slice(s,e)+';return {fixture,who,nonce,session,topology,sourceRef,clock};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const previous=read('./world63-isolated-water-effect-issuer.test.mjs');
const a=previous.indexOf('const issuerOwner='),b=previous.indexOf('\ntest(',a);assert.ok(a>=0&&b>a);
const runtime=Function('fixture','who','nonce','sourceRef','session','topology','clock','assert','initializeIsolatedWaterEffectIssuer',
 previous.slice(a,b)+';return runtime;')(fixture,who,nonce,sourceRef,session,topology,clock,assert,initializeIsolatedWaterEffectIssuer);

const owner=Object.freeze({}),env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1'};
const write={readOnly:false,nonce};
function prepare(t){
 const f=runtime(t),counts={sourceChecks:0,issuer:0,consumer:0},log=[];
 const opts={policy:isolatedWaterStateBoundaryPolicy,env,owner,
  db:{prepare(sql){counts.sourceChecks++;return f.db.prepare(sql)}},
  readCurrentIdentity:async()=>{const row=f.db.prepare('SELECT * FROM fixture_vital_actor WHERE uid=?').get(who.uid);
   return {uid:row.uid,cid:row.cid,generation:row.generation,worldEpoch:row.world_epoch,
    scope:row.scope,session,revision:row.revision}},
  readSnapshot:async()=>{const actor=JSON.parse(f.state().snapshot);return {health:actor.health,natural:actor.vitals.natural}},
  issueExisting:x=>{counts.issuer++;return f.issue(x)},consumeExisting:x=>{counts.consumer++;return f.apply(undefined,x)},
  observeResult:x=>log.push(x)
 };
 return {...f,opts,counts,log};
}
test('closed by default, production remains closed, and readOnly never reaches source lookup or writers',async t=>{
 const f=prepare(t);f.event();const before=f.state();
 for(const config of [{},{enableWrites:true,env:{...env,SOCIETY:'production'}}]){
  const gate=createIsolatedWaterStateBoundary({...f.opts,...config});
  assert.deepEqual(await gate(owner,write),{mode:'no-op',reason:'writes-disabled'});
  assert.deepEqual(await gate(owner,{readOnly:true}),{mode:'read-only',view:{health:6,natural:5}});
 }
 const armed=createIsolatedWaterStateBoundary({...f.opts,enableWrites:true});
 assert.deepEqual(await armed(owner,{readOnly:true}),{mode:'read-only',view:{health:6,natural:5}});
 assert.deepEqual(await armed(owner,{readOnly:true,nonce}),{mode:'no-op',reason:'invalid-request'});
 assert.deepEqual(await armed(owner,Object.assign(Object.create({readOnly:false}),{nonce,other:0})),{mode:'no-op',reason:'invalid-request'});
 assert.deepEqual(await armed({},write),{mode:'no-op',reason:'authority-unavailable'});
 assert.deepEqual(f.counts,{sourceChecks:0,issuer:0,consumer:0});
 assert.deepEqual(f.rows(),[1,0,0,0]);assert.deepEqual(f.state(),before);
 assert.equal(f.log.length,0);
});
test('missing server source no-ops; the actual sealed source reaches 0d5 and 61 only for the current role',async t=>{
 const f=prepare(t),gate=createIsolatedWaterStateBoundary({...f.opts,enableWrites:true});
 assert.deepEqual(await gate(owner,write),{mode:'no-op',reason:'no-current-committed-source'});
 assert.equal(f.counts.issuer,0);assert.equal(f.counts.consumer,0);
 f.event();
 assert.deepEqual(await gate(owner,write),{mode:'committed'});
 assert.deepEqual(await gate(owner,write),{mode:'replayed'});
 assert.deepEqual(await gate(owner,{readOnly:true}),{mode:'read-only',view:{health:1,natural:0}});
 assert.deepEqual(f.rows(),[1,1,1,1]);
 const a=JSON.parse(f.state().snapshot);
 assert.equal(a.vitals.protectionSlots.slots.helmet.durability,6);
 assert.deepEqual(f.log,[{component:'isolated-water-state',mode:'committed'},
  {component:'isolated-water-state',mode:'replayed'}]);
 f.db.exec('UPDATE fixture_vital_actor SET generation=3');
 assert.deepEqual(await gate(owner,write),{mode:'no-op',reason:'no-current-committed-source'});
 assert.deepEqual(f.rows(),[1,1,1,1]);
});
