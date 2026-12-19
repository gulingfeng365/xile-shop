import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {isolatedNeutralVitalsDDL,makeIsolatedNeutralVitals} from './world63-isolated-neutral-vitals.mjs';
const who={uid:'fixture-actor-one',cid:'fixture-current-cid',generation:2,worldEpoch:'fixture-world',scope:'a'.repeat(64)};
const clock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,worldMs:1500,motionMs:1000,revision:2};
const worn={
  helmet:{id:'helmet-grade-1',instanceId:'fixture-helmet-one',durability:6},
  vest:{id:'vest-grade-1',instanceId:'fixture-vest-one',durability:10}
};
function fixture(t,health=100){
 const db=new DatabaseSync(':memory:');db.exec(isolatedNeutralVitalsDDL);t.after(()=>db.close());
 const owner=Object.freeze({}),identity=[who.uid,who.cid,who.generation,who.worldEpoch,who.scope];
 const snapshot={cid:who.cid,generation:who.generation,health,fitness:50,vitals:{natural:12,
  protectionSlots:{cid:who.cid,generation:who.generation,slots:worn},
  protectionWear:{uid:who.uid,cid:who.cid,generation:who.generation,worldScope:who.scope,
   items:Object.fromEntries(Object.values(worn).map(q=>[q.instanceId,{id:q.id,issuerRevision:9,remaining:q.durability}]))}
 }};
 db.prepare('INSERT INTO fixture_vital_actor VALUES(?,?,?,?,?,7,?)').run(...identity,JSON.stringify(snapshot));
 db.prepare('INSERT INTO fixture_vital_clock VALUES(?,?)').run(who.worldEpoch,JSON.stringify(clock));
 for(const q of Object.values(worn))db.prepare('INSERT INTO fixture_vital_issued VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(...identity,q.instanceId,q.id,9,'held',q.durability);
 const svc=makeIsolatedNeutralVitals({db,enabled:true,owner,actor:who});
 const push=(nonce,kind='abstract-contact',p={})=>{
  const e={...who,nonce,sourceRef:'source-'+nonce,source:'isolated-committed-scene-v1',kind,
   actorRevision:7,clockRevision:2,worldMs:1500,motionMs:1000,...p};
  db.prepare('INSERT INTO fixture_vital_event VALUES(?,?,?,?)').run(who.worldEpoch,nonce,e.sourceRef,JSON.stringify(e));
  return e;
 };
 const state=()=>JSON.parse(db.prepare('SELECT snapshot FROM fixture_vital_actor WHERE uid=?').get(who.uid).snapshot);
 const count=()=>db.prepare('SELECT count(*) n FROM fixture_vital_receipt').get().n;
 const pin=packet=>db.prepare('UPDATE fixture_vital_clock SET packet=? WHERE world_epoch=?').run(JSON.stringify(packet),who.worldEpoch);
 return {db,owner,svc,push,state,count,pin,apply:nonce=>svc.apply(owner,nonce)};
}
test('same-role signed dual slots, then natural shield, then residual life at the 1.5 dual phase',t=>{
 const f=fixture(t);
 f.push('first-contact01');
 const a=f.apply('first-contact01');
 assert.deepEqual(a,{ok:true,replay:false,receipt:{revision:8,health:100,shield:10}});
 const after=f.state();
 for(const item of Object.values(after.vitals.protectionSlots.slots)){
  assert.equal(item.durability,0);
  assert.equal(after.vitals.protectionWear.items[item.instanceId].remaining,0);
 }
 assert.equal(after.vitals.natural,10);
 f.pin({...clock,motionMs:1025,worldMs:1537});
 f.push('next-contact-01','abstract-heavy-contact',{actorRevision:8,motionMs:1025,worldMs:1537});
 assert.deepEqual(f.apply('next-contact-01').receipt,{revision:9,health:77,shield:0});
 assert.deepEqual([f.state().cid,f.state().generation],[who.cid,who.generation]);
});
test('non-contact abstract environment uses natural shield but never wears equipment',t=>{
 const f=fixture(t);
 f.push('environment-001','abstract-scene-hazard');
 assert.deepEqual(f.apply('environment-001').receipt,{revision:8,health:100,shield:16});
 assert.deepEqual(f.state().vitals.protectionSlots.slots,worn);
 for(const item of Object.values(worn))assert.equal(f.state().vitals.protectionWear.items[item.instanceId].remaining,item.durability);
});
test('one immutable nonce/source, even after clock moves; a retimed envelope cannot run again',t=>{
 const f=fixture(t),e=f.push('first-contact01');
 assert.equal(f.svc.apply({},'first-contact01').code,'authority-unavailable');
 assert.equal(f.svc.apply(f.owner,'no-source-0001').code,'no-committed-scene-event');
 assert.equal(f.svc.apply(f.owner,'first-contact01').replay,false);
 f.pin({...clock,motionMs:1025,worldMs:1537});
 assert.deepEqual(f.apply('first-contact01'),{ok:true,replay:true,receipt:{revision:8,health:100,shield:10}});
 assert.throws(()=>f.push('aliased-effect01','abstract-contact',{sourceRef:e.sourceRef}),/UNIQUE/);
 const modified={...e,actorRevision:8,motionMs:1025,worldMs:1537};
 f.db.prepare('UPDATE fixture_vital_event SET packet=? WHERE world_epoch=? AND nonce=?')
  .run(JSON.stringify(modified),who.worldEpoch,e.nonce);
 assert.equal(f.apply(e.nonce).code,'nonce-envelope-changed');
 assert.equal(f.count(),1);
});
test('expired or differently scoped wear, source kind, phase, and authenticated role fail closed',t=>{
 const f=fixture(t);
 f.push('forged-veh-event','vehicle-contact');
 assert.equal(f.apply('forged-veh-event').code,'unverified-scene-event');
 f.push('normal-effect-01');
 f.pin({paused:false,rate:50,worldMs:1500,revision:2});
 assert.equal(f.apply('normal-effect-01').code,'stale-scene-frame');
 f.pin({...clock,paused:true,rate:0});
 assert.equal(f.apply('normal-effect-01').code,'stale-scene-frame');
 f.pin({...clock,revision:3});
 assert.equal(f.apply('normal-effect-01').code,'stale-scene-frame');
 f.pin(clock);
 f.db.exec("UPDATE fixture_vital_issued SET cid='another-character' WHERE instance='fixture-vest-one'");
 assert.equal(f.apply('normal-effect-01').code,'unverified-issued-instance');
 f.db.exec("UPDATE fixture_vital_issued SET cid='fixture-current-cid',status='revoked' WHERE instance='fixture-vest-one'");
 assert.equal(f.apply('normal-effect-01').code,'unverified-issued-instance');
 f.db.exec("UPDATE fixture_vital_actor SET generation=3");
 assert.equal(f.apply('normal-effect-01').code,'changed-role');
 assert.deepEqual([f.state().health,f.state().vitals.natural,f.count()],[100,12,0]);
});
test('receipt failure rolls back every value; normal retry floors life without changing character',t=>{
 const f=fixture(t,3);
 f.push('worst-effect-001','abstract-heavy-contact');
 f.db.exec("CREATE TRIGGER fail_private_receipt BEFORE INSERT ON fixture_vital_receipt BEGIN SELECT RAISE(ABORT,'fixture denial'); END;");
 assert.equal(f.apply('worst-effect-001').code,'fixture-commit-failed');
 assert.deepEqual([f.state().health,f.state().vitals.natural,f.state().vitals.protectionSlots.slots.vest.durability,f.count()],[3,12,10,0]);
 f.db.exec('DROP TRIGGER fail_private_receipt');
 assert.deepEqual(f.apply('worst-effect-001').receipt,{revision:8,health:1,shield:0});
 assert.equal(f.state().cid,who.cid);assert.equal(f.state().generation,who.generation);assert.equal(f.state().deceased,undefined);
});
