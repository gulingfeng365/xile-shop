import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {composeFormalEncounterGetRecheck} from '../../tools/world63-formal-encounter-get-recheck-packed.mjs';
const packedDir=process.env.R797_FORMAL_MOTION_PACKED_DIR;
const futurePackedDir=process.env.R797_STATIC_MOTION_PACKED_DIR;
const sha=s=>createHash('sha256').update(s).digest('hex');
const pins={motion:'4746f1ff240592f00a2d818ad584ca44727923d908251f1bd464fd3b0cd0962f',candidate:'de80b21473f52d1f573e222ec3d28e2eda2660631bb455f1e9fe56a6b6cd8066',scene:'5715b38922dab82f2e61c9579ccdab21ec47c655aea6134021692647fea93748'};
const url='https://fixture.invalid/api/world/world63/society/formal-encounter';
const req=()=>new Request(url,{headers:{'X-Xile-Map-Mode':'national-63','Cookie':'__Host-xile_session=fixture-token'}});
async function exactPacked(){
 const source=readFileSync(resolve(packedDir,'pop-formal-motion-encounter-runtime.mjs'),'utf8');assert.equal(sha(source),pins.motion);
 const candidate=await composeFormalEncounterGetRecheck(source);assert.equal(candidate.inverse,true);assert.equal(candidate.after,pins.candidate);
 const include=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
 return {old:await include(source),next:await include(candidate.module)};
}
const uid='fixture-owner',cid='fixture-role',epochId='national-initial-world.formal.v2',epochAt=1000000000000,generation=1,worldMs=epochAt+100000,processedMs=worldMs-100,topologyHash='a'.repeat(64);
function scope(q={topologyHash,anchorPosition:[10,10]}){return JSON.stringify({approvalId:'fixture',uid,cid,generation,epochId,epochAt,anchorPosition:q.anchorPosition,topologyHash:q.topologyHash,targetOrdinal:1})}
const pop={appendFormalPopEvent:async()=>{throw Error('unexpected business write')}},c38={ensureC38GeneratedMember:async()=>{throw Error('unexpected population write')}};
async function controlledReplay(module,scenario,future=false){
 let state={session:true,cid,generation,version:3,worldMs,processedMs,paused:false,revision:1};let injected=0,authCalls=0,sceneReads=0;
 const now=Date.now(),mutate=()=>{injected++;if(scenario==='session')state.session=false;if(scenario==='generation'){state.generation=2;state.cid='fixture-role-successor'}if(scenario==='pause')state.paused=true;if(scenario==='frame'){state.version++;state.processedMs++;state.worldMs++}if(scenario==='staticRevision')state.revision++};
 const historicalHash='d'.repeat(64);
 const db={prepare(sql){return{bind(...args){return{async first(){
  if(sql.includes('FROM world63_formal_encounter_receipts e WHERE')){mutate();return {request_id:'private-fixture-encounter',ordinal:1,world_ms:worldMs,complete:1,prior_state:1}}
  if(sql.includes('FROM world63_formal_motion_heads h WHERE')){const historical=future&&args[2]==='generated-npc';return{epoch_id:epochId,epoch_at:epochAt,subject_kind:historical?'generated-npc':'player',subject_key:historical?'1':uid,cid:historical?'fixture-historical':cid,generation,seq:1,x:10,y:10,world_version:3,world_ms:worldMs,real_ms:now-100,topology_hash:historical?historicalHash:topologyHash,last_request:historical?'fixture-historical-receipt':'fixture-head'}};
  if(sql.includes('FROM users u JOIN society_entities'))return{uid,cid:state.cid,generation:state.generation,version:state.version,processedMs:state.processedMs,epochId,epochAt};
  if(sql.includes('FROM world63_formal_motion_receipts WHERE')){const historical=future&&args[2]==='generated-npc';return{cid:historical?'fixture-historical':cid,generation,expected_seq:0,x:10,y:10,topology_hash:historical?historicalHash:topologyHash}};
  throw Error('unexpected query '+sql.slice(0,100));
 },async all(){if(sql.includes('world63_formal_motion_scene_index'))return{results:[]};throw Error('unexpected query')},async run(){throw Error('GET must never write')}}}}}};
 const env={XILE_DB:db,WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',WORLD63_FORMAL_ENCOUNTER_SCOPE:scope()};
 const authorize=async()=>{authCalls++;return state.session?uid:Response.json({error:'sign-in-required'},{status:401})};
 const readAuthority=async()=>({uid,ok:true,world:{version:state.version,processedMs:state.processedMs},clock:{worldMs:state.worldMs,paused:state.paused}});
 const scene={footGait:()=>1,blocker:()=>false,pedestrianRoadPlace:()=>null,formalMotionContextAuthority:Symbol('fixture'),staticMotionReleaseRuntime:{check:async()=>true},
  readFormalMotionContext:async(_,u,a)=>{sceneReads++;return{source:(future||scenario==='staticRevision')?'formal-motion-context-v2':'formal-motion-context-v1',uid:u,actorCid:state.cid,actorGeneration:state.generation,epochId,epochAt,worldVersion:a.world.version,processedMs:a.world.processedMs,worldMs:a.clock.worldMs,nowMs:Date.now(),clockRunning:!a.clock.paused,topologyHash,topologyRevision:'fixture-static',map:{at:()=>({network:{}})},resolveCity:()=>0,...((future||scenario==='staticRevision')?{staticMotionFence:{phase:'active',epochId,epochAt,topologyHash,staticMapRevision:'b'.repeat(64),revision:state.revision,releaseProof:'c'.repeat(64)}}:{})}},
  readFixedInitialSceneCandidate:async()=>null,readInitialSceneCandidate:async()=>null,listInitialSceneCandidates:async()=>[]};
 const runtime=module.createFormalMotionEncounterRuntime(pop,c38,scene,{authorize,readAuthority});
 const response=await runtime.fetchFormalEncounter(req(),env);return{status:response.status,body:await response.json(),injected,authCalls,sceneReads};
}
test('Exact R797 packed GET: 5 changes between initial scene and final response cannot disclose a stale private read',{skip:!packedDir},async()=>{
 const p=await exactPacked();
 for(const change of ['none','session','generation','pause','frame','staticRevision']){
  const old=await controlledReplay(p.old,change),next=await controlledReplay(p.next,change);
  assert.equal(old.injected,1);assert.equal(next.injected,1);
  assert.equal(old.status,200,change);assert.ok(old.body.position);assert.ok(old.body.pendingEncounter);
  assert.equal(old.authCalls,1);assert.equal(next.authCalls,2);assert.equal(next.sceneReads,2);
  if(change==='none'){assert.equal(next.status,200);assert.deepEqual(next.body,old.body)}
  else{assert.equal(next.status,change==='session'?401:409,change);assert.equal(Object.hasOwn(next.body,'position'),false);assert.equal(Object.hasOwn(next.body,'pendingEncounter'),false)}
 }
});

test('Exact #1209 future compiled motion: historical label is preserved, same-hash revision or session change closes GET',{skip:!futurePackedDir},async()=>{
 const source=readFileSync(resolve(futurePackedDir,'pop-formal-motion-encounter-runtime.mjs'),'utf8');
 assert.equal(sha(source),'6e53d8bf24866563d46c088a53b0e945e6cc97415656931cb869ca686d3d91e3');
 const patch=await composeFormalEncounterGetRecheck(source);assert.equal(patch.after,'770e7464d54a6b35817dc7015464609f2c65cdb4ea65d97b8c2ffad7d5d93106');
 const include=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64')),old=await include(source),next=await include(patch.module);
 for(const kind of ['none','session','staticRevision']){
  const a=await controlledReplay(old,kind,true),b=await controlledReplay(next,kind,true);assert.equal(a.status,200);
  const historical={status:'historical-position-reverification-required',historicalOnly:true,formalPresence:false,authorizesMotion:false};assert.deepEqual(a.body.historicalNpc,historical);
  if(kind==='none'){assert.equal(b.status,200);assert.deepEqual(b.body.historicalNpc,historical);assert.deepEqual(b.body,a.body)}
  else{assert.equal(b.status,kind==='session'?401:409);assert.equal(Object.hasOwn(b.body,'position'),false);assert.equal(Object.hasOwn(b.body,'historicalNpc'),false);assert.equal(Object.hasOwn(b.body,'pendingEncounter'),false)}
 }
});

// Optional actual Workerd D1 regression. This test's source is provided but
// its execution awaits cloud computer recovery; synthetic controlled replay
// above is not evidence that this native test ran.
test('Exact R797 scene+motion native Workerd D1 refuses revoked session, successor, pause and frame races',{skip:!packedDir||process.env.R797_FORMAL_MOTION_NATIVE!=='1',timeout:120000},async t=>{
 const p=await exactPacked(),path=resolve(packedDir,'pop-formal-local-scene-runtime.mjs');assert.equal(sha(readFileSync(path)),pins.scene);
 const scene=await import(pathToFileURL(path).href);
 const {Miniflare,convertV4MiniflareOptions}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(process.env.MINIFLARE_MODULE).href):await import('miniflare');
 const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("isolated")}}',d1Databases:{DB:'g10-r797-read-fixture'}};
 const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);t.after(()=>mf.dispose());
 const native=await mf.getD1Database('DB'),run=(s,...a)=>native.prepare(s).bind(...a).run(),first=(s,...a)=>native.prepare(s).bind(...a).first();
 const body=(now=worldMs)=>JSON.stringify({format:2,now}),person=(c=cid,g=generation)=>JSON.stringify({cid:c,generation:g});
 const tokenHash=sha('fixture-token'),point=[13561084,5643640];
 const sql=readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8').replace(/^\s*--.*$/gm,'');
 const offsets=[...sql.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);
 const motionSchema=offsets.map((x,i)=>sql.slice(x,offsets[i+1]??sql.length).trim());
 const baseTables=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id))','CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,current_json TEXT)','CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,request_id TEXT,ordinal INTEGER,cid TEXT)','CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id INTEGER,epoch_at INTEGER)','CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT)','CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)'];
 await native.batch([...baseTables,...motionSchema].map(s=>native.prepare(s)));
 await run('INSERT INTO users VALUES(?)',uid);await run('INSERT INTO society_world VALUES(1,?,?)',3,body());await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);
 await run('INSERT INTO society_entities VALUES(?,?,?)','people',uid,person());await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)','fixture-manifest',epochId,epochAt);await run('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)',epochId,epochAt,'[[1,2]]');
 let clock={worldMs,paused:false},fault=null,faults=0;
 const db={prepare(s){const stmt=native.prepare(s);if(!s.includes('FROM world63_formal_encounter_receipts e WHERE'))return stmt;return{bind(...args){const q=stmt.bind(...args);return{async first(...f){const got=await q.first(...f);if(fault){const mutate=fault;fault=null;faults++;await mutate()}return got}}}}},batch:s=>native.batch(s)};
 const env={XILE_DB:db,WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1'};
 const readAuthority=async(_e,u)=>{const r=await first("SELECT version,json_extract(body,'$.now') processedMs FROM society_world WHERE singleton=1");return{ok:true,uid:u,world:r,clock:{...clock}}};
 const authorize=async(r)=>{const token=r.headers.get('Cookie')?.slice('__Host-xile_session='.length);const x=await first('SELECT s.user_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?',sha(token??''),new Date().toISOString());return x?.user_id??Response.json({error:'sign-in-required'},{status:401})};
 const oldScene=scene.createFormalLocalSceneRuntime(),q=await oldScene.readFormalMotionContext(env,uid,await readAuthority(env,uid),oldScene.formalMotionContextAuthority);assert.ok(q);env.WORLD63_FORMAL_ENCOUNTER_SCOPE=scope({topologyHash:q.topologyHash,anchorPosition:point});
 await run('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,'player',uid,cid,generation,'fixture-head',-1,'verified-arrival-anchor',3,worldMs,Date.now()-10,q.topologyHash,...point,...point,'fixture-anchor','a'.repeat(64));
 const entry=module=>module.createFormalMotionEncounterRuntime(pop,c38,scene,{authorize,readAuthority}).fetchFormalEncounter;
 async function exercise(module,kind){
  await run('INSERT OR REPLACE INTO sessions VALUES(?,?,?)',tokenHash,uid,'2099-01-01T00:00:00.000Z');
  await run('UPDATE society_entities SET body=? WHERE kind=? AND entity_id=?',person(),'people',uid);await run('UPDATE society_world SET version=3,body=? WHERE singleton=1',body());clock={worldMs,paused:false};const previous=faults;
  fault=async()=>{if(kind==='session')await run('DELETE FROM sessions WHERE token_hash=?',tokenHash);if(kind==='generation')await run('UPDATE society_entities SET body=? WHERE kind=? AND entity_id=?',person('fixture-role-successor',2),'people',uid);if(kind==='pause')clock={worldMs,paused:true};if(kind==='frame'){await run('UPDATE society_world SET version=4,body=? WHERE singleton=1',body(worldMs+1));clock={worldMs:worldMs+1,paused:false}}};
  const res=await entry(module)(req(),env);assert.equal(faults,previous+1);assert.equal((await first('SELECT count(*) n FROM world63_formal_motion_receipts')).n,1);assert.equal((await first('SELECT count(*) n FROM world63_formal_encounter_receipts')).n,0);
  return{status:res.status,body:await res.json()};
 }
 for(const kind of ['none','session','generation','pause','frame']){
  const old=await exercise(p.old,kind),next=await exercise(p.next,kind);
  assert.equal(old.status,200,kind);assert.ok(old.body.position);
  if(kind==='none'){assert.equal(next.status,200);assert.ok(next.body.position)}
  else{assert.equal(next.status,kind==='session'?401:409,kind);assert.equal(Object.hasOwn(next.body,'position'),false);assert.equal(Object.hasOwn(next.body,'pendingEncounter'),false)}
 }
});
