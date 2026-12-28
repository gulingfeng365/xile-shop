import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {prepareIsolatedInteriorMigration,createIsolatedFormalInteriorOwner,isolatedInteriorAuthority as A} from './world63-formal-interior-owner-candidate.mjs';
const MARK='isolated-formal-interior-owner-v1',epochId='national-initial-world.formal.v2',epochAt=1700000000000,topologyHash='a'.repeat(64),staticMapRevision='b'.repeat(64);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
function wrap(sql){
 const stmt=(s,args=[])=>{const t=sql.prepare(s);return {sql:s,args,async first(){return t.get(...args)??null},async all(){return {results:t.all(...args)}},async run(){return {meta:{changes:t.run(...args).changes}}}}};
 return {prepare(s){return {bind:(...a)=>stmt(s,a),...stmt(s)}},async batch(rows){sql.exec('BEGIN IMMEDIATE');try{const results=[];for(const r of rows)results.push(await r.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
}
test('original native motion receipt order, real workplace map, player plus registered NPC interior/lease/exit',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),police=workplaceSpace(map,'district-0-1',1),clinic=workplaceSpace(map,'district-0-4',1),school=workplaceSpace(map,'road-964043736',1);
 assert.ok(police&&clinic&&school,'actual public police, clinic and named primary-school geometry');
 assert.ok(workplaceRoute(map,{plotId:school.plotId,floor:1,from:{room:school.room,position:school.landing},target:school.room+'/teacher',others:[]}));
 const sql=new DatabaseSync(':memory:');sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions(token TEXT PRIMARY KEY,uid TEXT,valid INTEGER);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,world_ms INTEGER,version INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,source_kind TEXT,cid TEXT,generation INTEGER,revision INTEGER,current_json TEXT,PRIMARY KEY(epoch_id,epoch_at,ordinal));
 CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);
 CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT);`);
 sql.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 const guard=sql.prepare("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'").get().sql;
 await assert.rejects(prepareIsolatedInteriorMigration(guard,'0'.repeat(64),A));
 const migration=await prepareIsolatedInteriorMigration(guard,await sha(guard),A);
 sql.exec('BEGIN');for(const d of migration.ddl)sql.exec(d);sql.exec('COMMIT');
 sql.prepare('INSERT INTO users VALUES(?),(?)').run('player-a','player-other');
 sql.prepare('INSERT INTO sessions VALUES(?,?,1),(?,?,1)').run('session-a','player-a','session-other','player-other');
 sql.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:epochAt}));
 sql.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,?,2)").run(epochId,epochAt);
 sql.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run('player-a',JSON.stringify({cid:'player-cid',generation:1,firm:1,role:0,health:100}));
 sql.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run('player-other',JSON.stringify({cid:'other-cid',generation:1,firm:1,role:0,health:100}));
 sql.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)').run(epochId,epochAt,'synthetic-manifest');
 sql.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)').run(epochId,epochAt,JSON.stringify([[1,10]]));
 const subjects=[{kind:'player',key:'player-a',cid:'player-cid',generation:1,originReceipt:'synthetic-verified-arrival'},
 {kind:'generated-npc',key:'1',cid:'npc-cid',generation:1,originReceipt:'synthetic-scene-anchor',manifestId:'synthetic-manifest'},
 {kind:'player',key:'player-other',cid:'other-cid',generation:1,originReceipt:'other-verified-arrival'}];
 const insert=sql.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
 for(const [i,s] of subjects.entries()){
  const space=i===1?clinic:i===2?school:police,pt=space.entrance.approach;
  insert.run(epochId,epochAt,s.kind,s.key,s.cid,s.generation,'arrival-'+i,-1,s.kind==='player'?'verified-arrival-anchor':'generated-scene-anchor',2,epochAt,Date.now()-150,topologyHash,...pt,...pt,s.originReceipt,'1'.repeat(64));
 }
 // Synthetic registered-state fixture AFTER genuine original generated anchor;
 // starting anchor is never claimed to certify travel. Original range/manifest
 // triggers still govern subsequent generated movement. No production member.
 sql.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,1,'generated-npc','npc-cid',1,1,JSON.stringify({lifeState:'active',occupation:{employerId:'clinic-fixture',sector:4,roleKey:'base:0',assignmentId:'clinic-assignment'}}));
 const db=wrap(sql),env={XILE_DB:db,WORLD63_FORMAL_INTERIOR_FIXTURE:MARK},scheduler=Symbol('synthetic authorized scheduler');
 const authorize=async req=>sql.prepare('SELECT uid FROM sessions WHERE token=? AND valid=1').get(req.headers.get('X-Fixture-Session'))?.uid??null;
 const own=new Request('https://fixture.invalid/',{headers:{'X-Fixture-Session':'session-a'}}),other=new Request('https://fixture.invalid/',{headers:{'X-Fixture-Session':'session-other'}});
 let topology=topologyHash,revision=staticMapRevision,clockRunning=true,sceneReceipt='synthetic-complete-scene',grant=true,externalOthers=[];
 const q=async(_env,s)=>({source:'formal-motion-context-v2',epochId,epochAt,worldVersion:sql.prepare('SELECT version FROM society_world').get().version,processedMs:epochAt,worldMs:epochAt,nowMs:Date.now(),topologyHash:topology,staticMapRevision:revision,map,clockRunning,actorCid:s.cid,actorGeneration:s.generation,subjectKind:s.kind,subjectKey:s.key});
 const open=()=>createIsolatedFormalInteriorOwner({env,db,authority:A,approveSubjects:subjects,authorize,readCurrentContext:q,schedulerCapability:scheduler,
 readPhysicalScene:async ({context,subject})=>({scope:MARK,complete:true,receipt:sceneReceipt,epochId,epochAt,worldVersion:context.worldVersion,topologyHash,staticMapRevision,realMs:Date.now(),others:[...externalOthers,...sql.prepare("SELECT h.x,h.y FROM world63_formal_motion_heads h WHERE (h.subject_kind,h.subject_key)<>(?,?) AND NOT EXISTS(SELECT 1 FROM world63_formal_interior_frame_v1 f WHERE f.request_id=h.last_request AND f.subject_kind=h.subject_kind AND f.subject_key=h.subject_key AND f.room_after<>'street')").all(subject.kind,subject.key).map(x=>({room:'street',position:[x.x,x.y]}))]}),
 readVenueAssignment:async ({subject,context,roleRevision,plotId})=>({scope:MARK,active:grant,assignmentReceipt:'synthetic-assignment-'+subject.key,roleKey:'base:0',cid:subject.cid,generation:subject.generation,worldVersion:context.worldVersion,roleRevision,plotId,assignmentId:'clinic-assignment',employerId:'clinic-fixture'})});
 const owner=open();assert.ok(owner);
 const head=s=>sql.prepare("SELECT * FROM world63_formal_motion_heads WHERE subject_kind=? AND subject_key=?").get(s.kind,s.key);
 let serial=0;
 const act=async(i,op,plot,target,override={})=>{
  const s=subjects[i],input={op,requestId:'fixture-'+(++serial),expectedSeq:head(s).seq,plotId:plot,...(target===undefined?{}:{target}),...override};
  return i===1?owner.actNpc(scheduler,env,s.key,input):owner.act(i===0?own:other,env,input);
 };
 const ok=async(...args)=>{const v=await act(...args);assert.equal(v.ok,true,JSON.stringify(v));return v};
 async function advance(i,space,target){
  const to=target==='exit'?space.landing:space.stations.find(s=>s.id===target).position;
  for(let j=0;j<35;j++){
   await delay(1450);
   let v=await act(i,'walk',space.plotId,target);
   if(v.code==='fresh-hold-required'){await ok(i,'hold',space.plotId);await delay(1100);v=await act(i,'walk',space.plotId,target)}
   assert.equal(v.ok,true,JSON.stringify(v));
   if(v.position[0]===to[0]&&v.position[1]===to[1])return v;
  }throw Error('actual mapped route did not converge');
 }
 try{
  assert.equal((await act(0,'enter',police.plotId)).ok,false,'anchor is not real door walk');
  assert.equal((await owner.actNpc(Symbol('wrong'),env,'1',{op:'enter'})).ok,false);
  assert.equal((await act(0,'street-walk',police.plotId,undefined,{x:123})).ok,false,'no caller coordinates');
  await delay(950);const approach=await ok(0,'street-walk',police.plotId);assert.deepEqual(approach.position,police.entrance.position);
  await delay(130);const landed=await ok(0,'enter',police.plotId);assert.deepEqual(landed.position,police.landing);
  assert.equal((await act(0,'exit',clinic.plotId)).ok,false,'foreign room');
  assert.equal((await act(0,'hold',police.plotId,undefined,{expectedSeq:0})).ok,false,'stale frame sequence');
  assert.equal((await act(0,'lease',police.plotId,police.room+'/base-0')).ok,false,'cannot lease remote station');
  const h=head(subjects[0]);
  assert.throws(()=>insert.run(epochId,epochAt,'player','player-a','player-cid',1,'outside-bypass',h.seq,'hold',2,epochAt,h.real_ms+150,topologyHash,h.x,h.y,h.x,h.y,'direction:hold','2'.repeat(64)),/interior owner required/);
  // Move NPC through its own real mapped door in parallel, using the existing
  // generated motion guard and formal registered role row.
  await delay(120); // NPC stale anchor will require explicit stationary renewal.
  // A long idle requires the original owner stationary renewal before street step.
  // Fixture original generated role has already registered; use candidate
  // street step after a legitimate fresh anchor via original controlled owner.
  const playerWalk=advance(0,police,police.room+'/base-0');
  // The NPC initial anchor may be >2s old; do not catch up automatically.
  await delay(2100);const staleNpc=await act(1,'street-walk',clinic.plotId);assert.equal(staleNpc.ok,false);
  // Test-only root seed for second independent scenario is not a movement;
  // create an exact fresh current hold using original selected owner in source
  // below via explicit stationary renewal operation.
  const playerAt=await playerWalk;assert.deepEqual(playerAt.position,police.stations.find(s=>s.key==='base-0').position);
  externalOthers=[{room:police.room,position:[...playerAt.position]}];await delay(130);assert.equal((await act(0,'lease',police.plotId,police.room+'/base-0')).ok,false,'competing physical occupant denies lease');externalOthers=[];await ok(0,'lease',police.plotId,police.room+'/base-0');
  const proof=await owner.readOwnEvidence(own,env);assert.ok(proof);assert.equal(proof.formalMutationEligible,false);assert.equal(proof.ownerLeaseHeld,true);
  assert.equal(await owner.verifyIsolatedEvidence(proof,env),true);
  const fence=owner.makeIsolatedFence(proof,env);assert.equal((await getFixture(db,'SELECT 1 ok WHERE '+fence.sql,...fence.bind)).ok,1);
  assert.equal(await owner.verifyIsolatedEvidence({...proof},env),false);
  const reopened=open();assert.equal(await reopened.verifyIsolatedEvidence(proof,env),false);const recovered=await reopened.readOwnEvidence(own,env);assert.ok(recovered);assert.equal(recovered.receiptId,proof.receiptId);assert.equal(recovered.ownerLeaseId,proof.ownerLeaseId);assert.equal(await reopened.verifyIsolatedEvidence(recovered,env),true);
  assert.equal((await act(0,'walk',police.plotId,'exit')).ok,false,'held lease prevents travel');
  assert.equal(await owner.readOwnEvidence(other,env),null);
  topology='c'.repeat(64);assert.equal(await owner.verifyIsolatedEvidence(proof,env),false);topology=topologyHash;
  grant=false;assert.equal(await owner.verifyIsolatedEvidence(proof,env),false);grant=true;
  sql.exec('UPDATE society_world SET version=3');assert.equal((await getFixture(db,'SELECT 1 ok WHERE '+fence.sql,...fence.bind)),null);sql.exec('UPDATE society_world SET version=2');
  await delay(130);await ok(0,'release',police.plotId);assert.equal(await owner.verifyIsolatedEvidence(proof,env),false);
  await advance(0,police,'exit');await delay(100);const exited=await ok(0,'exit',police.plotId);assert.equal(exited.room,'street');assert.deepEqual(exited.position,police.entrance.position);
  assert.equal(sql.prepare("SELECT count(*) n FROM society_receipts").get().n,1,'no business or fare write');
  // NPC stale original scene anchor remains unqualified until an explicit
  // candidate stationary street hold, followed by actual short street traversal.
  await ok(1,'hold',clinic.plotId);await delay(950);await ok(1,'street-walk',clinic.plotId);await delay(130);await ok(1,'enter',clinic.plotId);
  await advance(1,clinic,clinic.room+'/base-0');await delay(130);await ok(1,'lease',clinic.plotId,clinic.room+'/base-0');
  const np=await owner.readNpcEvidence(scheduler,env,'1');assert.ok(np);assert.equal(np.formalMutationEligible,false);assert.equal(await owner.verifyIsolatedEvidence(np,env),true);
  sql.exec("UPDATE society_pop_members SET revision=2 WHERE ordinal=1");assert.equal(await owner.verifyIsolatedEvidence(np,env),false);
  sql.exec("UPDATE society_pop_members SET revision=1 WHERE ordinal=1");
  await delay(130);await ok(1,'release',clinic.plotId);await advance(1,clinic,'exit');await delay(130);assert.equal((await ok(1,'exit',clinic.plotId)).room,'street');
  assert.equal(sql.prepare("SELECT count(*) n FROM world63_formal_interior_frame_v1 f LEFT JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id) WHERE r.request_id IS NULL").get().n,0);
 }finally{sql.close()}
});
const getFixture=(db,s,...a)=>db.prepare(s).bind(...a).first();
