import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../../development/society/world63-isolated-water-vitals-provenance.mjs';
import {initializeIsolatedWaterEffectIssuer} from '../../development/society/world63-isolated-water-effect-issuer.mjs';
import {createIsolatedWaterStateBoundary,isolatedWaterStateBoundaryPolicy} from '../../development/society/world63-isolated-water-state-boundary.mjs';

const local=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const legacy=local('../world63-r139-legacy-worn-fallback.test.mjs');
const exact=JSON.parse(legacy.match(/^const exact=(.+);$/m)[1]);
const originalProjection=Function(exact+';return Ul')();
const parent=local('../world63-isolated-water-vitals.test.mjs');
const s=parent.indexOf('const who='),e=parent.indexOf('\ntest(',s);assert.ok(s>=0&&e>s);
const {fixture,who,nonce,session,topology,sourceRef,clock}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 parent.slice(s,e)+';return {fixture,who,nonce,session,topology,sourceRef,clock};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const earlier=local('../world63-isolated-water-effect-issuer.test.mjs');
const a=earlier.indexOf('const issuerOwner='),b=earlier.indexOf('\ntest(',a);assert.ok(a>=0&&b>a);
const runtime=Function('fixture','who','nonce','sourceRef','session','topology','clock','assert','initializeIsolatedWaterEffectIssuer',
 earlier.slice(a,b)+';return runtime;')(fixture,who,nonce,sourceRef,session,topology,clock,assert,initializeIsolatedWaterEffectIssuer);
const ticket=Object.freeze({}),write={readOnly:false,nonce};

test('rollback to old read only never fabricates health/shield or consumes a staged source',async t=>{
 for(const [saved,expected] of [
  [{cid:who.cid,generation:who.generation},[100,30,undefined]],
  [{cid:who.cid,generation:who.generation,health:82,vitals:{natural:8,protection:{key:'old-entry',durability:12,max:22}}},[82,20,12]]
 ]){
  const f=runtime(t);
  f.db.prepare('UPDATE fixture_vital_actor SET snapshot=? WHERE uid=?').run(JSON.stringify(saved),who.uid);
  const baseline=f.state();
  let called=0;
  const forbidden=()=>{called++;throw Error('cannot issue or settle in rollback smoke')};
  const setup={policy:isolatedWaterStateBoundaryPolicy,owner:ticket,db:f.db,enableWrites:true,
   env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1'},
   readCurrentIdentity:async()=>{
    const row=f.db.prepare('SELECT * FROM fixture_vital_actor WHERE uid=?').get(who.uid);
    return row?{uid:row.uid,cid:row.cid,generation:row.generation,worldEpoch:row.world_epoch,scope:row.scope,session,revision:row.revision}:null;
   },
   readSnapshot:async()=>originalProjection(JSON.parse(f.state().snapshot),1500).sceneCondition,
   issueExisting:forbidden,consumeExisting:forbidden};
  const sandbox=createIsolatedWaterStateBoundary(setup);
  assert.deepEqual(await sandbox(ticket,write),{mode:'no-op',reason:'no-current-committed-source'});
  f.event(); // Stage only a synthetic authority row; this script never settles it.
  const originalFour=f.rows();
  f.db.exec('PRAGMA query_only=ON');
  const rollback=createIsolatedWaterStateBoundary({...setup,enableWrites:false});
  assert.deepEqual(await rollback(ticket,write),{mode:'no-op',reason:'writes-disabled'});
  const actual=await rollback(ticket,{readOnly:true});
  assert.equal(actual.mode,'read-only');
  assert.deepEqual([actual.view.health.value,actual.view.shield.value,actual.view.protection?.value],expected);
  const unauthorized=createIsolatedWaterStateBoundary({...setup,enableWrites:false,readCurrentIdentity:async()=>null});
  assert.deepEqual(await unauthorized(ticket,{readOnly:true}),{mode:'no-op',reason:'no-current-read-source'});
  assert.equal(called,0);assert.deepEqual(f.rows(),originalFour);
  assert.deepEqual([f.state().snapshot,f.state().revision],[baseline.snapshot,baseline.revision]);
 }
});
