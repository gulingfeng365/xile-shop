import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../development/society/world63-isolated-water-vitals-provenance.mjs';
import {initializeIsolatedWaterEffectIssuer} from '../development/society/world63-isolated-water-effect-issuer.mjs';
import {readIsolatedCommittedCondition} from '../development/society/world63-isolated-committed-condition-presenter.mjs';

const original=readFileSync(new URL('./world63-isolated-water-vitals.test.mjs',import.meta.url),'utf8');
const cut=original.indexOf('const who='),cutEnd=original.indexOf('\ntest(',cut);
assert.ok(cut>=0&&cutEnd>cut);
const {fixture,who,nonce,sourceRef,session,topology,clock}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 original.slice(cut,cutEnd)+';return {fixture,who,nonce,sourceRef,session,topology,clock};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const issuerOwner=Object.freeze({});
function runtime(t){
 const f=fixture(t),issuer=initializeIsolatedWaterEffectIssuer({db:f.db,enabled:true,owner:issuerOwner,active:{...who,session}});
 const event=(over={})=>{
  const e={...who,nonce,sourceRef,session,topology,qual:3,actorRev:7,
   clockRev:clock.revision,worldMs:clock.worldMs,motionFrom:920,motionAt:clock.motionMs,
   frameRev:12,blockerRev:5,commitId:'fixture-sealed-game-event',
   stage:'committed',authority:'isolated-game-scene-owner-v1',kind:'fictional-water-effect-completed-v1',
   coverage:'continuous-complete-deep',...over};
  // Only the independent isolated game-owner fixture can do this insert.
  // The issuer command cannot write a source or accept any of its fields.
  assert.equal(f.db.prepare('INSERT INTO fixture_committed_game_event VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
   e.worldEpoch,e.nonce,e.sourceRef,e.commitId,e.uid,e.cid,e.generation,e.scope,e.session,e.topology,e.qual,
   e.actorRev,e.clockRev,e.worldMs,e.motionFrom,e.motionAt,e.frameRev,e.blockerRev,e.stage,e.authority,e.kind,e.coverage).changes,1);
 };
 const rows=()=>['fixture_committed_game_event','fixture_water_completed','fixture_lake_effect_witness','fixture_vital_receipt']
  .map(k=>f.db.prepare('SELECT count(*) n FROM '+k).get().n);
 return {...f,event,rows,issue:(request=nonce,caller=issuerOwner)=>issuer.issue(caller,request)};
}
test('a sealed, valid isolated game event produces both existing records; one valid consumer transition',t=>{
 const f=runtime(t),before=f.state();
 assert.equal(f.issue().code,'no-approved-completion');
 assert.deepEqual(f.rows(),[0,0,0,0]);
 f.event();
 assert.equal(f.apply().code,'no-committed-scene-event','input alone is not yet the effect');
 assert.deepEqual(f.issue(),{ok:true,replay:false});
 assert.deepEqual(f.rows(),[1,1,1,0]);
 assert.deepEqual(f.state(),before,'issuing changes no vital');
 assert.deepEqual(f.apply(),{ok:true,replay:false,receipt:{revision:8,health:1,shield:6}});
 assert.deepEqual(f.issue(),{ok:true,replay:true});
 assert.equal(f.apply().replay,true);
 assert.deepEqual(f.rows(),[1,1,1,1]);
 const view=readIsolatedCommittedCondition(f.db,{...who,session,revision:8,worldMs:clock.worldMs},nonce);
 assert.deepEqual([view.health.value,view.shield.value,view.protection.value],[1,6,6]);
});
test('read-only preview, ordinary skill, discontinuity, stale role/clock and malformed commands cannot issue',t=>{
 for(const [over,code] of [
  [{authority:'isolated-world63-committed-foot-v1'},'no-approved-completion'],
  [{kind:'swim-trained'},'no-approved-completion'],[{stage:'observed'},'no-approved-completion'],
  [{coverage:'partial-or-interrupted'},'no-approved-completion'],[{motionAt:1500},'stale-dual-clock'],
  [{worldMs:1000},'stale-dual-clock'],[{generation:1},'no-approved-completion'],[{qual:2},'changed-qualification']
 ]){
  const f=runtime(t);f.event(over);const before=f.state();
  assert.equal(f.issue().code,code);assert.deepEqual(f.rows(),[1,0,0,0]);
  assert.deepEqual(f.state(),before);assert.equal(f.apply().code,'no-committed-scene-event');
 }
 const legit=runtime(t);legit.event();
 assert.equal(legit.issue({nonce,appearsDeep:true}).code,'authority-unavailable');
 assert.equal(legit.issue(nonce,{}).code,'authority-unavailable');
 assert.deepEqual(legit.rows(),[1,0,0,0]);
});
test('failed witness insert leaves neither issued row; the immutable source can retry',t=>{
 const f=runtime(t),before=f.state();f.event();
 f.db.exec("CREATE TRIGGER fixture_witness_fault BEFORE INSERT ON fixture_lake_effect_witness BEGIN SELECT RAISE(ABORT,'fixture fault'); END");
 assert.equal(f.issue().code,'fixture-issuance-failed');assert.deepEqual(f.rows(),[1,0,0,0]);
 assert.throws(()=>f.db.exec("UPDATE fixture_committed_game_event SET coverage='forged'"),/sealed event/);
 assert.deepEqual(f.state(),before);
 f.db.exec('DROP TRIGGER fixture_witness_fault');
 assert.deepEqual(f.issue(),{ok:true,replay:false});assert.deepEqual(f.rows(),[1,1,1,0]);
});
