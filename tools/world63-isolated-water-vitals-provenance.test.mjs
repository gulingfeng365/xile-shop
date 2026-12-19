import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../development/society/world63-isolated-water-vitals-provenance.mjs';

const parent=readFileSync(new URL('./world63-isolated-water-vitals.test.mjs',import.meta.url),'utf8');
const start=parent.indexOf('const who='),stop=parent.indexOf('\ntest(',start);
assert.ok(start>=0&&stop>start);
const {fixture,who,nonce,sourceRef,session,topology}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 parent.slice(start,stop)+';return {fixture,who,nonce,sourceRef,session,topology};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);

const clock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,worldMs:1500,motionMs:1000,revision:2};
const committedFoot='isolated-committed-foot-01';
function witness(db,patch={}){
 const e={...who,nonce,sourceRef,session,topology,qualificationRev:3,actorRev:7,commitId:committedFoot,
  producer:'isolated-water-effect-witness-v1',status:'committed',...clock,running:1,motionFrom:920,motionAt:1000,
  frameRev:12,blockerRev:5,deep:1,continuous:1,...patch};
 return db.prepare('INSERT INTO fixture_lake_effect_witness VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
  e.worldEpoch,e.nonce,e.sourceRef,e.uid,e.cid,e.generation,e.scope,e.session,e.topology,e.qualificationRev,e.actorRev,
  e.commitId,e.producer,e.status,e.protocol,e.running,e.rate,e.revision,e.worldMs,e.motionFrom,e.motionAt,
  e.frameRev,e.blockerRev,e.deep,e.continuous);
}
test('independent committed completion and frame pair at the correct dual-clock phase feed the existing transaction',t=>{
 const f=fixture(t),before=f.state();f.put();
 assert.equal(f.apply().code,'no-committed-scene-event','completion needs independent committed provenance');
 assert.deepEqual(f.state(),before);
 witness(f.db);
 assert.deepEqual(f.apply(),{ok:true,replay:false,receipt:{revision:8,health:1,shield:6}});
 const after=f.state();
 assert.deepEqual(f.apply(),{ok:true,replay:true,receipt:{revision:8,health:1,shield:6}});
 assert.throws(()=>witness(f.db,{nonce:'alias-water-nonce',sourceRef:'alias-water-source'}),/UNIQUE/);
 assert.deepEqual(f.state(),after);assert.equal(f.count(),1);
});
test('even exact Mobility observation provenance, or a forged mixed-clock or discontinuous row, cannot settle',t=>{
 const deepPreview={observed:true,region:'deep',completeDeep:true,maySettle:false,
  provenance:{source:'isolated-world63-committed-foot-v1',clock,commitId:committedFoot,frameRevision:12,
   blockerRevision:5,motionFromMs:920,motionAtMs:1000}};
 const justPreview=fixture(t),before=justPreview.state();justPreview.put();
 assert.equal(justPreview.apply(undefined,deepPreview).code,'authority-unavailable');
 assert.deepEqual(justPreview.state(),before);
 for(const rejected of [
  {producer:deepPreview.provenance.source},{status:'observed'},{motionAt:clock.worldMs},
  {worldMs:clock.motionMs},{continuous:0},{deep:0},{generation:1},
  {session:'fixture-previous-session'},{qualificationRev:4},{blockerRev:0}
 ]){
  const f=fixture(t),untouched=f.state();f.put();witness(f.db,rejected);
  assert.equal(f.apply().code,'no-committed-scene-event');
  assert.deepEqual(f.state(),untouched);assert.equal(f.count(),0);
 }
});
