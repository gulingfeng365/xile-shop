import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createIsolatedLineageRecoveryFixture,isolatedRecoveryWindowMs} from './isolated-lineage-recovery.mjs';
import {createRecoveryVerifiedLineagePreflight,lineageDryRunUrl} from './isolated-lineage-preflight.mjs';
import {guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {readClock} from '../development/society/worker.mjs';
import {readWorld63Epoch} from '../development/society/world63-visual-return.mjs';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';

const now=120*shiftMs,git='afc5a7d085476981b0533808cbe2d21cdc81a632',epochId='national-initial-world.formal.v2';
const event='isolated-history-rehearsed',cid='fixture-native-old',next='fixture-native-successor';

async function setup(t){
 const d=createIsolatedLineageRecoveryFixture(now),{env}=d,sql=env.XILE_DB,db=env.db;
 t.after(()=>db.close());
 const actor=await guest(db,2100),s=create(now),unit=wards.findIndex(w=>w.city===0);
 const rent={type:'lease',unit};assert.equal(act(s,actor.id,rent),-60);
 const p=s.people[actor.id],lease=p.lease;
 Object.assign(p,{cid,generation:2,health:0,deceased:true,lifeStatus:'deceased',leasedHomeBuild:{
  revision:1,diff:{floor:1},leaseKey:createHash('sha256')
   .update(JSON.stringify([actor.id,cid,2,epochId,now,lease.unit,lease.until])).digest('hex')
 }});
 const receipt=(actor,id,command,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(actor,id,command,delta,v,now);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 await sql.batch([receipt('',epochId,'initial-national-world',0,2),...writeState(sql,s,2)]);
 await sql.batch([receipt(actor.id,'already-owned-valid-lease',JSON.stringify(rent),-60,3),...writeState(sql,s,3)]);
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(event,actor.id,d.world,epochId,now,now,cid,2,JSON.stringify(lease),next);
 const forward=()=>d.apply(new Request(d.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+actor.token},
  body:JSON.stringify({event,nextCid:next,world:d.world})}));
 async function data(){
  const r=await readState(sql),clock=await readClock(env),epoch=await readWorld63Epoch(sql);
  const state=r.state,uid=actor.id,version=r.version,life=state.people[uid];
  const existing=db.prepare("SELECT request_id FROM society_receipts WHERE actor=? AND request_id=('isolated-lineage-home:' || ?)").all(uid,event);
  return {
   mode:'lineage-dry-run-fixture-v1',approvedQa:[{uid,role:'ordinary-qa',approval:'approved-readonly-lineage'}],
   baseline:{git,schemaPinned:true,policy:{mortality:'disabled',revision:'development-nonlethal-v1'}},
   // Explicitly self-asserted lookalike; the linked read ignores this.
   restoreDrill:{git,result:'isolated-restore-verified'},
   world:{version,epoch,worldMs:clock.worldMs,tick:state.tick,paused:clock.paused,
    state:{people:state.people,firms:state.firms,enterprises:state.enterprises??{},associations:state.associations??[]}},
   terminals:{[uid]:{source:'verified-fixture-terminal',state:'confirmed-death',eventId:event,cid,
    actorKind:'human',ownerId:uid,worldMs:now,generation:2,epoch:epoch.request_id,epochMs:epoch.world_ms}},
   selections:{[uid]:{confirmed:true,method:'create-own',eventId:event,currentCid:cid,nextCid:next}},
   registry:{version,epoch:epoch.request_id,epochMs:epoch.world_ms,complete:true,claimsComplete:true,
    existingClaims:existing.map(()=>({eventId:event})),rows:[
     {uid,cid,generation:2,state:'historical-terminal'},
     {uid,cid:next,generation:3,state:'reserved',reservedFor:event}
    ]},
   occupancy:{version,complete:true,leases:[{uid,...life.lease}]},scopeProof:{version,complete:true}
  };
 }
 const snap=()=>Object.fromEntries(['society_world','society_entities','society_receipts','bank_accounts','bank_events']
  .map(n=>[n,db.prepare('SELECT * FROM '+n+' ORDER BY rowid').all()]));
 const get=async proof=>{
  const app=createRecoveryVerifiedLineagePreflight({enabled:true,fixture:await data(),recoveryEvidence:proof});
  const r=await app.fetch(new Request(lineageDryRunUrl,{headers:{Authorization:'Bearer '+app.sessionFor(actor.id)}}));
  assert.equal(r.status,200);return r.json();
 };
 return {d,actor,get,forward,data,snap,db};
}

(national?test:test.skip)('linked dry-run shows empty, actually completed and expired recovery for the same role without executing writes',async t=>{
 const q=await setup(t),uid=q.actor.id;
 const empty=q.snap(),first=await q.get(null);
 assert.equal(first.status,'missing-proof');assert.equal(first.recovery,'missing');
 assert.deepEqual(first.missing,['verified-isolated-restore-drill']);
 assert.equal(first.executed,false);assert.deepEqual(q.snap(),empty);
 const backup=await q.d.capture(uid);assert.equal(backup.status,'scoped-backup-restored');
 assert.equal(await q.d.recoveryEvidence(uid,backup.token),null,'isolated rehydration alone is not a completed rollback drill');
 assert.equal((await q.forward()).status,201);
 assert.equal((await q.d.seal(uid,backup.token,event)).status,'sealed');
 assert.equal(await q.d.recoveryEvidence(uid,backup.token),null,'valid forward receipt is not inverse evidence');
 assert.equal((await q.d.undo({uid,token:backup.token})).status,'scoped-restore-committed');
 const real=await q.d.recoveryEvidence(uid,backup.token);
 assert.ok(real);
 const after=q.snap(),ready=await q.get(real);
 assert.equal(ready.recovery,'verified-isolated');assert.equal(ready.executed,false);
 assert.ok(!ready.missing.includes('verified-isolated-restore-drill'));
 assert.ok(ready.missing.includes('sole-authorized-new-cid-and-unclaimed-event'),'an existing completed event never becomes eligible again');
 const forged=await q.get(JSON.parse(JSON.stringify(real)));
 assert.equal(forged.recovery,'missing');
 assert.deepEqual(q.snap(),after);
 q.d.clock(now+isolatedRecoveryWindowMs);
 const same=await q.data();
 assert.equal(same.world.state.people[uid].cid,cid);assert.equal(same.world.state.people[uid].generation,2);
 const expired=await q.get(real);
 assert.equal(expired.recovery,'expired');assert.ok(expired.missing.includes('verified-isolated-restore-drill'));
 assert.equal(expired.executed,false);
 assert.equal(await q.d.recoveryEvidence(uid,backup.token),null,'same actor cannot mint a renewed proof from the old inverse');
 assert.deepEqual(q.snap(),after);
});
