// Exact R850 motion-owner schema fixture, no production rows. Tests the
// existing single motion guard + family compatibility delta, not all
// regional/static trigger owners, full transaction, site or release.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import fixture from '../../tools/fixtures/r850-family-1413-motion-guard-fixture.json' with { type:'json' };
import {familyNpcWalkAuthority,prepareFamilyNpcWalk} from './world63-family-mobility-npc-walk-guard.mjs';
import {familyNpcRoadSchema} from './world63-family-mobility-npc-road-schema.mjs';
import {familyCareSchema} from './world63-family-mobility-aftercare-schema.mjs';
import {familyDriveSchema} from './world63-family-mobility-driving-schema.mjs';

const epoch='national-initial-world.formal.v1', stamp=100, time=1000, version=10,
 top='a'.repeat(64),nextTop='b'.repeat(64),proof='c'.repeat(64),manifest='d'.repeat(64);
const sha=s=>createHash('sha256').update(s).digest('hex');
const adapter=db=>({prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)}}}}});
function setup(t,sql=fixture.guard){
 const db=new DatabaseSync(':memory:'); t.after(()=>db.close());
 // The fixture creates only tables referenced by the tested trigger, not
 // the entire owner stack. Foreign-key enforcement is OFF for fixture seeds
 // referencing unavailable upstream owner tables. Then it is restored.
 db.exec('PRAGMA foreign_keys=OFF');
 for(const row of fixture.tables)db.exec(row.sql);
 for(const s of [...fixture.marketTables,...familyNpcRoadSchema,...familyCareSchema,...familyDriveSchema])
  if(s.startsWith('CREATE TABLE '))db.exec(s);
 db.exec(sql);
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(version,JSON.stringify({format:2,now:time}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,1,stamp);
 db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run('fixture-player','fixture-user','fixture-salt','fixture-hash',0,'fixture');
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people','fixture-player',version,JSON.stringify({cid:'fixture-player-cid',generation:1}));
 db.prepare("INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
   .run(manifest,epoch,stamp,'fixture-approval','fixture-owner',version,'fixture-key',top,'e'.repeat(128),top,top,top,'{}','{}','{}',1);
 db.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?,?,?,?)')
   .run(epoch,stamp,'fixture-district',1,1,'[[1,1]]');
 db.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(epoch,stamp,1,'fixture-pop','generated-npc','fixture-source',1,'fixture-npc-cid',1,'fixture-registration',
    'fixture-admission',proof,version,1,JSON.stringify({household:'fixture-house',lifeState:'active',age:30}),proof,time,null);
 db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,?,?,?,?)')
   .run('npc-economy:fixture',epoch,stamp,1,'fixture-npc-cid',1,1,time,0,'{}');
 const head=db.prepare('INSERT INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
 head.run(epoch,stamp,'player','fixture-player','fixture-player-cid',1,1,version,time,2000,top,100,100,'fixture-previous-player');
 head.run(epoch,stamp,'generated-npc','1','fixture-npc-cid',1,1,version,time,2000,top,100,100,'fixture-previous-npc');
 db.prepare('INSERT INTO world63_family_market_v1(approval,epoch_id,epoch_at,manifest_id,household_id,ordinal,cid,generation,source_kind,issued_version,issued_ms,until_ms,terms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run('fixture-order',epoch,stamp,manifest,'fixture-house',1,'fixture-npc-cid',1,'generated-npc',version,time,time+1000,'{}');
 db.exec('PRAGMA foreign_keys=ON');
 return db;
}
const insert=(db,{kind='walk',subject='player',request='fixture-player-walk',expected=1,digest=proof,topology=top,source='direction:east',x=104,y=100,real=2200,world=time}={})=>db.prepare('INSERT INTO world63_formal_motion_receipts VALUES('+Array(19).fill('?').join(',')+')')
 .run(epoch,stamp,subject,subject==='player'?'fixture-player':'1',subject==='player'?'fixture-player-cid':'fixture-npc-cid',1,request,expected,kind,version,world,real,topology,100,100,x,y,source,digest);
async function migrate(db){
 const rows=await prepareFamilyNpcWalk(adapter(db),familyNpcWalkAuthority);
 assert.ok(rows?.length);
 db.exec('BEGIN');
 try{for(const [sql,...bind] of rows) db.prepare(sql).run(...bind);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 const next=db.prepare("SELECT sql FROM sqlite_schema WHERE name='world63_formal_motion_guard'").get().sql;
 assert.ok(next.includes("direction-intent-v1:")&&next.includes("static-reanchor-v2:"));
 return next;
}

test('exact current R850 pin, existing source fences and ordinary player remain unchanged',async t=>{
 assert.equal(sha(fixture.guard),fixture.expectedExistingSha);
 const before=setup(t);
 const after=setup(t);
 assert.equal(await prepareFamilyNpcWalk(adapter(after),Symbol()),null);
 const sql=await migrate(after);
 assert.notEqual(sha(sql),fixture.expectedExistingSha);
 // Existing valid walk, wrong seq and topology reject agree on both guards.
 for(const db of [before,after]){
  assert.doesNotThrow(()=>insert(db));
  assert.throws(()=>insert(db,{request:'fixture-player-stale',expected:0}),/stale formal motion authority/);
  assert.throws(()=>insert(db,{request:'fixture-player-wrong-topology',topology:nextTop}),/stale formal motion authority/);
  // This inner guard already accepts the special static-reanchor hold;
  // the separate actual static fence is not installed by this test.
  assert.doesNotThrow(()=>insert(db,{kind:'hold',x:100,request:'fixture-player-reanchor',topology:nextTop,source:'static-reanchor-v2:fixture-player-reanchor'}));
 }
 const changed=setup(t,fixture.guard.replace('SELECT RAISE','SELECT  RAISE'));
 assert.equal(await prepareFamilyNpcWalk(adapter(changed),familyNpcWalkAuthority),null);
 assert.equal(await prepareFamilyNpcWalk(adapter(after),familyNpcWalkAuthority),null);
});
test('only a verified same-order NPC may walk: unapproved, wrong digest, cancellation and identity changes fail',async t=>{
 const old=setup(t),db=setup(t);
 await migrate(db);
 const intent=(request,digest=proof)=>db.prepare('INSERT INTO world63_family_npc_steps_v1 VALUES(?,?,?)').run(request,'fixture-order',digest);
 assert.throws(()=>insert(old,{subject:'generated-npc',request:'fixture-npc-old'}),/stale formal motion authority/);
 assert.throws(()=>insert(db,{subject:'generated-npc',request:'fixture-npc-unapproved'}),/stale formal motion authority/);
 intent('fixture-npc-wrong',top);
 assert.throws(()=>insert(db,{subject:'generated-npc',request:'fixture-npc-wrong'}),/stale formal motion authority/);
 intent('fixture-npc-good');
 assert.doesNotThrow(()=>insert(db,{subject:'generated-npc',request:'fixture-npc-good'}));
 intent('fixture-npc-wrong-seq');
 assert.throws(()=>insert(db,{subject:'generated-npc',request:'fixture-npc-wrong-seq',expected:0}),/stale formal motion authority/);
 intent('fixture-npc-cancel');
 db.prepare('INSERT INTO world63_family_market_cancel_v1 VALUES(?,?)').run('fixture-order','fixture-cancel');
 assert.throws(()=>insert(db,{subject:'generated-npc',request:'fixture-npc-cancel'}),/stale formal motion authority/);
});
