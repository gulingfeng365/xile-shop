import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {initializeIsolatedWaterVitals} from '../development/society/world63-isolated-water-vitals.mjs';

const who={uid:'water-fixture-actor',cid:'water-fixture-current',generation:2,worldEpoch:'fixture-water-init',scope:'a'.repeat(64)};
const owner=Object.freeze({}),session='fixture-private-session-A',topology='fixture-topology';
const clock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,worldMs:1500,motionMs:1000,revision:2};
const nonce='water-nonce-0001',sourceRef='water-source-0001';
const helmet='water-fixture-helmet';
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const service=initializeIsolatedWaterVitals({db,enabled:true,owner,actor:who,session});
 const life=[who.uid,who.cid,who.generation,who.worldEpoch,who.scope];
 const snapshot={cid:who.cid,generation:who.generation,health:6,fitness:50,vitals:{natural:5,
  protectionSlots:{cid:who.cid,generation:who.generation,slots:{helmet:{id:'helmet-grade-1',instanceId:helmet,durability:6}}},
  protectionWear:{uid:who.uid,cid:who.cid,generation:who.generation,worldScope:who.scope,
   items:{[helmet]:{id:'helmet-grade-1',issuerRevision:4,remaining:6}}}
 }};
 db.prepare('INSERT INTO fixture_vital_actor VALUES(?,?,?,?,?,7,?)').run(...life,JSON.stringify(snapshot));
 db.prepare('INSERT INTO fixture_vital_clock VALUES(?,?)').run(who.worldEpoch,JSON.stringify(clock));
 db.prepare('INSERT INTO fixture_vital_issued VALUES(?,?,?,?,?,?,?,?,?,?)').run(...life,helmet,'helmet-grade-1',4,'held',6);
 db.prepare('INSERT INTO fixture_water_qualification VALUES(?,?,?,?,?,?,?,?,?)').run(...life,session,topology,3,'current');
 const put=(override={})=>{
  const e={...who,nonce,sourceRef,session,topology,qualification:3,
   actorRevision:7,clockRevision:2,worldMs:1500,fromMotionMs:920,motionMs:1000,
   producer:'isolated-completed-water-effect-v1',status:'committed',continuous:1,...override};
  db.prepare('INSERT INTO fixture_water_completed VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
   e.worldEpoch,e.nonce,e.sourceRef,e.uid,e.cid,e.generation,e.scope,e.session,e.topology,e.qualification,
   e.actorRevision,e.clockRevision,e.worldMs,e.fromMotionMs,e.motionMs,e.producer,e.status,e.continuous);
 };
 const state=()=>db.prepare('SELECT snapshot,revision FROM fixture_vital_actor WHERE uid=?').get(who.uid);
 const count=()=>db.prepare('SELECT count(*) n FROM fixture_vital_receipt').get().n;
 return {db,put,state,count,apply:(from=owner,req=nonce)=>service.apply(from,req)};
}
test('private committed one-source completion settles exactly once; life floor and worn durability persist',t=>{
 const f=fixture(t),initial=f.state();f.put();
 assert.equal(f.apply({}).code,'authority-unavailable');
 assert.equal(f.state().snapshot,initial.snapshot);
 assert.deepEqual(f.apply(),{ok:true,replay:false,receipt:{revision:8,health:1,shield:6}});
 const saved=f.state(),actor=JSON.parse(saved.snapshot);
 assert.deepEqual([actor.health,actor.vitals.natural,actor.vitals.protectionSlots.slots.helmet.durability,
  actor.vitals.protectionWear.items[helmet].remaining,actor.deceased,actor.generation],[1,0,6,6,undefined,who.generation]);
 assert.deepEqual(f.apply(),{ok:true,replay:true,receipt:{revision:8,health:1,shield:6}});
 assert.throws(()=>f.put({nonce:'renamed-water-nonce'}),/UNIQUE/);
 assert.deepEqual(f.state(),saved);
 assert.equal(f.count(),1);
});
test('no completion, browser/preview, gap, wrong session/cid generation or stale qualification never become events',t=>{
 for(const override of [
  null,{producer:'isolated-world63-committed-foot-v1'},{status:'preview'},{continuous:0},{fromMotionMs:1000},
  {session:'fixture-other-session'},{cid:'fixture-old-cid'},{generation:1},{qualification:2}
 ]){
  const f=fixture(t),before=f.state();
  if(override)f.put(override);
  assert.equal(f.apply().code,'no-committed-scene-event');
  assert.throws(()=>f.db.exec("INSERT INTO fixture_vital_event VALUES('bogus','bogus','bogus','{}')"),/view/);
  assert.deepEqual(f.state(),before);assert.equal(f.count(),0);
 }
 const timed=fixture(t);timed.put({clockRevision:1});
 assert.equal(timed.apply().code,'stale-scene-frame');assert.equal(timed.count(),0);
 const changed=fixture(t);changed.put();
 changed.db.exec('UPDATE fixture_vital_actor SET generation=3');
 assert.equal(changed.apply().code,'changed-role');assert.equal(changed.count(),0);
});
test('receipt write fault rolls back both bars and leaves the same immutable private completion for a retry',t=>{
 const f=fixture(t),before=f.state();f.put();
 f.db.exec("CREATE TRIGGER water_fixture_failure BEFORE INSERT ON fixture_vital_receipt BEGIN SELECT RAISE(ABORT,'fixture failure'); END");
 assert.equal(f.apply().code,'fixture-commit-failed');
 assert.deepEqual(f.state(),before);assert.equal(f.count(),0);
 assert.equal(f.db.prepare('SELECT count(*) n FROM fixture_water_completed').get().n,1);
 f.db.exec('DROP TRIGGER water_fixture_failure');
 assert.equal(f.apply().receipt.health,1);
 assert.equal(f.count(),1);
});
