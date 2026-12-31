import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const backend=process.env.MINIFLARE_PACKAGE?'workerd-d1':'native-sqlite',oldFile=process.env.OLD_MOTION_RUNTIME,newFile=process.env.ATOMIC_MOTION_RUNTIME;
const old=await import(pathToFileURL(oldFile).href),latest=await import(pathToFileURL(newFile).href);
const sha=x=>createHash('sha256').update(x).digest('hex'),hash=x=>sha(JSON.stringify(x)),wait=ms=>new Promise(r=>setTimeout(r,ms));
const epochId='national-initial-world.formal.v2',epochAt=1802479753842,worldMs=1804703765608,version=3591,uid='fixture-authorized-user',cid='fixture-user-cid',npcCid='fixture-npc-cid',ordinal=18447435,manifestId='a'.repeat(64),origin=[7899625,8330276],target=[7899500,8330276],district='YD-XL-XLC-YX';
const works={},development={},topology=hash(['formal-motion-topology-v1',epochId,epochAt,works,development,[]]);
const schema=readFileSync(process.env.MOTION_SCHEMA,'utf8').replace(/^\s*--.*$/gm,''),marks=[...schema.matchAll(/^CREATE (?:TABLE|INDEX|VIEW|TRIGGER) /gm)].map(x=>x.index),statements=marks.map((p,i)=>schema.slice(p,marks[i+1]??schema.length).trim());
async function fixture(t){
 let db;if(backend==='workerd-d1'){
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated-only')}}",d1Databases:{DB:'atomic-motion-fixture'}});t.after(()=>mf.dispose());const native=await mf.getD1Database('DB');db={prepare:native.prepare.bind(native),batch:native.batch.bind(native)};
 }else{const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());db={prepare(s){function w(args){return {first:async()=>sql.prepare(s).get(...args)??null,all:async()=>({results:sql.prepare(s).all(...args)}),run:async()=>({success:true,meta:{changes:sql.prepare(s).run(...args).changes}})}}return {bind:(...args)=>w(args),...w([])}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};}
 const first=(s,...a)=>db.prepare(s).bind(...a).first(),run=(s,...a)=>db.prepare(s).bind(...a).run(),count=async(s,...a)=>(await first(s,...a)).n;
 const tables=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id))','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,PRIMARY KEY(epoch_id,epoch_at,ordinal))','CREATE TABLE society_pop_legacy_identity(epoch_id TEXT,epoch_at INTEGER,cid TEXT)','CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT)','CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER)','CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY)'];
 for(const s of tables)await run(s);
 await db.batch(statements.map(s=>db.prepare(s)));
 await run('INSERT INTO users VALUES(?)',uid);await run("INSERT INTO society_entities VALUES('people',?,?)",uid,JSON.stringify({cid,generation:1}));await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",epochId,epochAt);
 const writeWorld=async(dev=development)=>run('INSERT OR REPLACE INTO society_world VALUES(1,?,?)',version,JSON.stringify({format:2,now:worldMs-1000,works,development:dev}));
 await writeWorld();await run('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)',epochId,epochAt,JSON.stringify([[ordinal,ordinal]]));await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)',manifestId,epochId,epochAt);
 let historyDelay=0,sceneDelay=0;const admission={formalRangeAdmitted:true,registeredCid:npcCid,registeredGeneration:1,materialized:false,originDistrict:district,rangeApprovalId:'fixture-approved-range'},pop={readGeneratedAdmission:async()=>admission,generatedAdmissionAuthority:Symbol(),formalPopDurableAuthority:Symbol(),formalPopEventProofDescriptor:async()=>{throw Error('no event before processing')},appendFormalPopEvent:async()=>{throw Error('no event before processing')}};
 const c38={readFormalC38Bridge:async()=>({manifestId,bridge:{lookup:async()=>{if(historyDelay)await wait(historyDelay);return {admitted:true,formalCid:npcCid,sourceBirthMs:1790000000000}}}}),ensureC38GeneratedMember:async()=>{throw Error('no member before processing')},c38IdentityLifecycleAuthority:Symbol(),identityBridgeAuthority:Symbol(),ageFromC38Birth:()=>30};
 let blocked=false;const map={at(x,y){return {lake:blocked&&x<origin[0],water:false,network:{}}}},makeContext=()=>({uid,actorCid:cid,actorGeneration:1,epochId,epochAt,worldVersion:version,worldMs,processedMs:worldMs-1000,nowMs:Date.now(),topologyHash:topology,map,resolveDistrict:()=>district,resolveCity:()=>0,clockRunning:true});
 const candidate=async(env,q,{ordinal:which,previewOnly})=>({source:'explicit-new-generated-scene-spawn-candidate-v1',ordinal:which,cid:npcCid,generation:1,epochId,epochAt,worldVersion:q.worldVersion,worldMs:q.worldMs,topologyHash:topology,originDistrict:district,position:target,receiptId:'fixture-proposal',previewOnly:!!previewOnly,actualPresence:false});
 const scene={createFormalLocalSceneRuntime(){return {formalMotionContextAuthority:Symbol(),readFormalMotionContext:async()=>makeContext(),readFixedInitialSceneCandidate:candidate,readInitialSceneCandidate:async(...a)=>{if(sceneDelay)await wait(sceneDelay);return candidate(...a)},listInitialSceneCandidates:async()=>[],footGait:()=>({walking:80}),blocker:()=>false,pedestrianRoadPlace:()=>null}}};
 const auth={authorize:async(req)=>req.headers.get('cookie')==='fixture-approved'?uid:Response.json({error:'not-authorized'},{status:403}),readAuthority:async()=>({ok:true,uid,world:{version,processedMs:worldMs-1000},clock:{worldMs,paused:false}})};
 const env={XILE_DB:db,WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify({approvalId:'fixture-approval',uid,cid,generation:1,epochId,epochAt,anchorPosition:origin,topologyHash:topology,targetOrdinal:ordinal})};
 const make=m=>m.createFormalMotionEncounterRuntime(pop,c38,scene,auth),req=async(runtime,body,status=200)=>{const url='https://fixture.invalid/api/world/world63/society/formal-encounter',r=await runtime.fetchFormalEncounter(new Request(url,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63','cookie':'fixture-approved',...(body?{origin:'https://fixture.invalid','content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env),v=await r.json();assert.equal(r.status,status,JSON.stringify(v));return v};
 return {db,run,first,count,writeWorld,make,req,setBlocked:x=>blocked=x,setHistoryDelay:x=>historyDelay=x,setSceneDelay:x=>sceneDelay=x};
}

test(backend+' explicit real directional action under stale head / slow database, bounded walk, idempotency and strict order',async t=>{
 const f=await fixture(t),oldRuntime=f.make(old),r=f.make(latest);
 await f.req(r,{op:'start',requestId:'start'});
 await f.req(r,{op:'place-npc',requestId:'place',ordinal});
 let seq=(await f.req(r,null)).position.seq;
 await wait(2300);
 const stale=await f.req(oldRuntime,{op:'step',requestId:'old-stale',expectedSeq:seq,direction:'west'},409);assert.equal(stale.code,'hold-required');
 const savedBefore=await f.count('SELECT count(*) n FROM world63_formal_motion_receipts');
 const actualBatch=f.db.batch.bind(f.db);f.db.batch=async stmts=>{await wait(3500);return actualBatch(stmts)};
 const action={op:'step',requestId:'explicit-direction',expectedSeq:seq,direction:'west'};
 const moved=await f.req(r,action);assert.equal(moved.head.seq,seq+2);assert.deepEqual(moved.head.position,[origin[0]-64,origin[1]]);
 const rp=await f.first("SELECT p.real_ms hold_ms,w.real_ms walk_ms,w.source_receipt source,w.x0,w.y0,w.x,w.y FROM world63_formal_motion_receipts p,world63_formal_motion_receipts w WHERE p.expected_seq=? AND p.kind='hold' AND w.request_id='explicit-direction'",seq);
 const [,,start,end,duration,pace]=rp.source.split(':');assert.equal(+duration,800);assert.equal(+pace,80);assert.ok(+end-+start>=800&&+end-+start<=2000);assert.ok(rp.hold_ms>=+end&&rp.walk_ms>rp.hold_ms&&rp.walk_ms-rp.hold_ms<=2000);assert.equal(rp.x0-rp.x,64);assert.equal(await f.count('SELECT count(*) n FROM world63_formal_motion_receipts'),savedBefore+2);
 const replay=await f.req(r,action);assert.equal(replay.replayed,true);assert.equal(await f.count('SELECT count(*) n FROM world63_formal_motion_receipts'),savedBefore+2);
 const replayDifferent=await f.req(r,{...action,direction:'east'},409);assert.equal(replayDifferent.code,'request-conflict');
 await f.req(r,{...action,requestId:'wrong-seq'},409);
 seq=moved.head.seq;f.db.batch=actualBatch;
 const staleCount=await f.count('SELECT count(*) n FROM world63_formal_motion_receipts');
 await f.run("CREATE TRIGGER fixture_abort_walk BEFORE INSERT ON world63_formal_motion_receipts WHEN NEW.kind='walk' BEGIN SELECT RAISE(ABORT,'fixture walk abort'); END");
 const failed=await f.req(r,{op:'step',requestId:'rollback',expectedSeq:seq,direction:'west'},409);assert.equal(failed.code,'atomic-motion-conflict');assert.equal(await f.count('SELECT count(*) n FROM world63_formal_motion_receipts'),staleCount);await f.run('DROP TRIGGER fixture_abort_walk');
 // Deliberately make the latter statement time equal the immediately preceding
 // hold time; this is a negative fixture, never a production timestamp edit.
 const prepare=f.db.prepare.bind(f.db);f.db.prepare=s=>{const original=prepare(s);if(!s.startsWith('INSERT INTO world63_formal_motion_receipts')||!s.includes('CASE WHEN'))return original;return {bind(...args){if(args[8]!=='walk')return original.bind(...args);const modified=s.replace("CAST(unixepoch('subsec')*1000 AS INTEGER)","(SELECT real_ms FROM world63_formal_motion_heads WHERE subject_kind='player')");return prepare(modified).bind(...args)}}};
 const equal=await f.req(r,{op:'step',requestId:'equal-millis',expectedSeq:seq,direction:'west'},409);assert.equal(equal.code,'atomic-motion-conflict');assert.equal(await f.count('SELECT count(*) n FROM world63_formal_motion_receipts'),staleCount);f.db.prepare=prepare;
 const raceBatch=f.db.batch;f.db.batch=async stmts=>{await f.writeWorld({changed:true});return raceBatch(stmts)};const race=await f.req(r,{op:'step',requestId:'race',expectedSeq:seq,direction:'west'},409);assert.equal(race.code,'atomic-motion-conflict');assert.equal(await f.count('SELECT count(*) n FROM world63_formal_motion_receipts'),staleCount);f.db.batch=raceBatch;await f.writeWorld();
 const greet=await f.req(r,{op:'greet',requestId:'actual-approach-greet',ordinal},202);assert.equal(greet.receiptSaved,true);assert.equal(await f.count('SELECT count(*) n FROM world63_formal_encounter_receipts'),1);
 console.log(JSON.stringify({backend,oldStaleFailure:true,realInputDurationMs:+end-+start,pace:+pace,stepDistance:rp.x0-rp.x,queueMs:3500,dbCommitDeltaMs:rp.walk_ms-rp.hold_ms,actualApproachGreet:true,replay:true,wrongDirectionReplayDenied:true,wrongSeqDenied:true,secondStatementRollback:true,sameMillisecondRollback:true,topologyRaceRollback:true,productionWrites:0}));
});

test(backend+' explicit movement permission, invalid map, and actor change fail closed',async t=>{
 const f=await fixture(t),r=f.make(latest);await f.req(r,{op:'start',requestId:'start-auth'});
 const input={op:'step',requestId:'blocked',expectedSeq:0,direction:'west'};
 f.setBlocked(true);const blocked=await f.req(r,input,409);assert.equal(blocked.code,'illegal-foot-route');assert.equal(await f.count('SELECT count(*) n FROM world63_formal_motion_receipts'),1);f.setBlocked(false);
 const bad=await f.req(r,{...input,requestId:'client-coords',x:target[0]},400);assert.equal(bad.error,'invalid-action');
 const original=f.db.batch.bind(f.db);f.db.batch=async args=>{await f.run("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE kind='people' AND entity_id=?",uid);return original(args)};
 const changed=await f.req(r,{...input,requestId:'wrong-generation'},409);assert.equal(changed.code,'atomic-motion-conflict');assert.equal(await f.count('SELECT count(*) n FROM world63_formal_motion_receipts'),1);
 console.log(JSON.stringify({backend,blockedRouteDenied:true,clientCoordsDenied:true,concurrentGenerationChangeDenied:true,productionWrites:0}));
});
