import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createFormalMotionEncounterRuntime} from './pop-formal-motion-encounter-runtime.mjs';
import {createFormalSceneEvidenceReader,createFormalSceneEvidenceReaderFromOwners} from './world63-formal-scene-evidence.mjs';

// Native SQLite original motion schema and real motion owner. The map, clock,
// session credential and unrelated C38/pop entry points are synthetic fixture
// capabilities; this is not a production location or occupational arrival.
test('existing motion receipt and authenticated exact test scope, never a formal arrival or lease',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions(token TEXT PRIMARY KEY,uid TEXT,valid INTEGER);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,world_ms INTEGER,version INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER);
 CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);
 CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT);
 CREATE TABLE society_presence(uid TEXT,x INTEGER,y INTEGER);`);
 sql.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 const epochId='national-initial-world.formal.v2',epochAt=1700000000000,uid='fixture-actor',cid='fixture-cid',generation=1,topologyHash='a'.repeat(64),anchor=[100,100];
 const role={cid,generation};
 sql.prepare("INSERT INTO users VALUES(?),(?)").run(uid,'other');
 sql.prepare('INSERT INTO sessions VALUES(?,?,1),(?,?,1)').run('test-session',uid,'other-session','other');
 sql.prepare("INSERT INTO society_entities VALUES('people',?,?)").run(uid,JSON.stringify(role));
 sql.prepare("INSERT INTO society_world VALUES(1,2,?)").run(JSON.stringify({format:2,now:epochAt}));
 sql.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,?,2)").run(epochId,epochAt);
 sql.prepare("INSERT INTO society_presence VALUES(?,?,?)").run(uid,200,200);
 const db={prepare(s){const t=sql.prepare(s);return {bind(...a){return {async first(){return t.get(...a)??null},async run(){return {meta:{changes:t.run(...a).changes}}}}}}}};
 const active=Object.freeze({approvalId:'fixture-approval',uid,cid,generation,epochId,epochAt,anchorPosition:anchor,topologyHash,targetOrdinal:1});
 const env={XILE_DB:db,WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify(active)};
 const map={at(x,y){return x>0&&y>0&&x<1000&&y<1000?{}:null}};
 let topo=topologyHash,clockRunning=true,extra={};
 const context=async(_env,actor)=>({uid:actor,actorCid:cid,actorGeneration:generation,epochId,epochAt,worldVersion:sql.prepare('SELECT version FROM society_world').get().version,processedMs:epochAt,worldMs:epochAt,nowMs:Date.now(),topologyHash:topo,map,clockRunning,source:'formal-motion-context-v1',resolveCity:()=>0,...extra});
 const authorize=async(request,_env)=>sql.prepare('SELECT uid FROM sessions WHERE token=? AND valid=1').get(request.headers.get('X-Fixture-Session'))?.uid??null;
 const scene={readFormalMotionContext:context,formalMotionContextAuthority:Symbol('fixture'),staticMotionReleaseRuntime:{check:async(_db,q)=>q.staticMotionFence===undefined},footGait:()=>({walking:30}),blocker:()=>false,pedestrianRoadPlace:()=>null};
 const pop={appendFormalPopEvent(){throw Error('unused') }},c38={ensureC38GeneratedMember(){throw Error('unused')}};
 const motion=createFormalMotionEncounterRuntime(pop,c38,scene,{authorize,readAuthority:async()=>null});
 const reader=createFormalSceneEvidenceReaderFromOwners({motionRuntime:motion,sceneModule:scene,authorize,readAuthority:async()=>null});
 const req=token=>new Request('https://fixture.invalid/',{headers:{'X-Fixture-Session':token}});
 const own=req('test-session'),other=req('other-session'),read=()=>reader.readOwnStreetEvidence(own,env);
 const changes=()=>sql.prepare('SELECT total_changes() n').get().n;
 const roleUpdate=p=>sql.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),uid);
 try{
  assert.equal(await read(),null,'visual presence is not authoritative');
  assert.equal(await reader.readOwnStreetEvidence(other,env),null);
  const started=await motion.initializeFormalPlayerMotion(env,{uid,requestId:'anchor'},await context(env,uid),{readApprovedAnchor:async a=>({...a,kind:'approved-test-anchor',receiptId:active.approvalId,position:anchor,topologyHash})},motion.formalMotionEncounterAuthority);
  assert.equal(started.ok,true,JSON.stringify(started));
  const initial=await read();assert.ok(initial);assert.equal(initial.receiptKind,'approved-test-anchor');
  assert.equal(initial.formalMutationEligible,false);assert.equal(initial.ownerLeaseHeld,false);assert.equal(initial.arrivalVerified,false);
  assert.equal(initial.staticMapRevision,null);assert.deepEqual(initial.position,anchor);
  assert.equal(await reader.verifyEvidence({...initial},own,env),false,'copied evidence cannot forge brand');
  assert.equal(await reader.verifyEvidence(initial,other,env),false);
  assert.equal(await reader.readOwnStreetEvidence(own,{...env,WORLD63_FORMAL_ENCOUNTER_ACTIVE:''}),null);
  await new Promise(resolve=>setTimeout(resolve,130));
  const step=await motion.stepFormalPlayerMotion(env,uid,{requestId:'step',expectedSeq:0,direction:'east'},await context(env,uid),motion.formalMotionEncounterAuthority);
  assert.equal(step.ok,true,JSON.stringify(step));
  const before=changes(),walk=await read();assert.ok(walk);assert.equal(walk.receiptKind,'walk');assert.ok(walk.position[0]>anchor[0]);assert.equal(walk.arrivalVerified,false);
  assert.equal(await reader.verifyEvidence(initial,own,env),false,'old head no longer current');
  assert.equal(await reader.verifyEvidence(walk,own,env),true);
  assert.equal(changes(),before,'read and revalidation have no writes');
  // Existing ordinary transport, role change, world/epoch/map drift and expired
  // sessions must not turn a past street observation into current evidence.
  roleUpdate({...role,busRide:{route:'fixture-existing'}});assert.equal(await read(),null);assert.equal(await reader.verifyEvidence(walk,own,env),false);roleUpdate(role);
  roleUpdate({...role,generation:2});assert.equal(await read(),null);roleUpdate(role);
  roleUpdate({...role,armory:{case:{stage:'custody'}}});assert.equal(await read(),null);roleUpdate(role);
  topo='b'.repeat(64);assert.equal(await read(),null);topo=topologyHash;
  clockRunning=false;assert.equal(await read(),null);clockRunning=true;
  extra={staticMapRevision:'b'.repeat(64),source:'formal-motion-context-v2'};assert.equal(await reader.verifyEvidence(walk,own,env),false);extra={};
  sql.exec('UPDATE society_world SET version=3');assert.equal(await reader.verifyEvidence(walk,own,env),false);sql.exec('UPDATE society_world SET version=2');
  sql.exec("UPDATE sessions SET valid=0 WHERE token='test-session'");assert.equal(await read(),null);sql.exec("UPDATE sessions SET valid=1 WHERE token='test-session'");
  const notApproved={...env,WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify({...active,approvalId:'wrong'})};assert.equal(await reader.readOwnStreetEvidence(own,notApproved),null);
  const otherReader=createFormalSceneEvidenceReader({motionRuntime:motion,readMotionContext:context,authorize});assert.equal(await otherReader.verifyEvidence(walk,own,env),false);
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,walk.expiresAt-Date.now()+15)));assert.equal(await read(),null);assert.equal(await reader.verifyEvidence(walk,own,env),false);
 }finally{sql.close()}
});
