import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority,generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,readGeneratedAdmissionCounts,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldVersion=7,scope={epochId,epochAt},q={...scope,worldVersion,operatorUid:'fixture-authorized-owner',approvalId:'fixture-first-600k'};
const local=fileURLToPath(new URL('.',import.meta.url));
const schemas=['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'].flatMap(f=>readFileSync(join(local,f),'utf8').match(/CREATE TRIGGER [\s\S]*?\nEND;|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g));
const fixtures=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'];
const first=(db,s,...p)=>db.prepare(s).bind(...p).first(),run=(db,s,...p)=>db.prepare(s).bind(...p).run();
function sqliteAdapter(native){
 return {prepare(sql){const stmt=native.prepare(sql);function wrap(args){return {first:async()=>stmt.get(...args)??null,all:async()=>({success:true,results:stmt.all(...args)}),run:async()=>({success:true,meta:{changes:stmt.run(...args).changes}})}}return {bind:(...args)=>wrap(args),...wrap([])}}};
}
async function init(db){
 for(const sql of [...fixtures,...schemas])await run(db,sql);
 await run(db,'INSERT INTO users VALUES(?)',q.operatorUid);
 await run(db,'INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:epochAt+99999}));
 await run(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);
 await run(db,'INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
}
async function proof(db,d,sweep){
 assert.equal(d.planHash,sweep.planSha);
 await run(db,'INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)',d.epochId,d.epochAt,d.approvalId,d.operatorUid,d.worldVersion,d.planJson,d.planHash,sweep.collisionSweepSha);
}
async function addMember(db,{ordinal,cid,sourceKey,generation,sourceKind='legacy-npc'}){
 const version=(await first(db,'SELECT version FROM society_world WHERE singleton=1')).version;
 const p={...scope,ordinal,populationReference:resolveGeneratedPopulation(ordinal,scope).populationReference,sourceKind,sourceKey,sourceRevision:sourceKind==='generated-npc'?0:7,cid,generation,worldVersion:version,requestId:'admit-'+ordinal,proofId:'proof-'+ordinal};
 const a=await formalPopAdmissionProofDescriptor(p,formalPopDurableAuthority);assert.ok(a);
 await run(db,'INSERT OR IGNORE INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)',a.epochId,a.epochAt,a.proofId,a.kind,a.ordinal,a.cid,a.generation,a.expectedRevision,a.worldVersion,a.payloadHash,a.authorityDomain);
 return await materializeFormalPopMember(db,p,formalPopDurableAuthority);
}
function selectSample(plan){
 const ranges=flattenGeneratedAdmissionRanges(plan);
 return [...new Set([ranges[0].first,ranges[0].last,ranges.at(-1).first,ranges.at(-1).last,...ranges.filter((_,i)=>i%3999===0).map(x=>x.first)])];
}
async function checkAdmission(db,d){
 const plan=JSON.parse(d.planJson),ranges=flattenGeneratedAdmissionRanges(plan),sample=selectSample(plan);
 assert.equal(await readGeneratedAdmission(db,{...scope,ordinal:sample[0]},Symbol()),null);
 const start=performance.now();
 for(const ordinal of sample){
  const p=await readGeneratedAdmission(db,{...scope,ordinal},A);
  assert.ok(p,JSON.stringify({ordinal}));assert.equal(p.registeredCid,await generatedFormalCidProposal({...scope,ordinal}));assert.equal(p.registeredGeneration,1);
  assert.equal(p.materialized,false);assert.equal(p.current.occupation,null);assert.equal(p.current.attendance,null);assert.equal(p.addedPopulation,0);
 }
 const sampleLookupMs=performance.now()-start;
 const notAdmitted=ranges[0].first===1?ranges[0].last+1:1;
 assert.equal(await readGeneratedAdmission(db,{...scope,ordinal:notAdmitted},A),null);
 assert.equal(await readGeneratedAdmission(db,{...scope,ordinal:sample[0],epochAt:epochAt+1},A),null);
 return {sampleCount:sample.length,lookupMs:Math.round(sampleLookupMs)};
}
test('native Workerd D1: 600k real range identities, approval/replay, occupied exclusion, sparse lazy materialization and restart',async t=>{
 const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
 const dir=mkdtempSync(join(tmpdir(),'formal-pop-600k-d1-'));let mf;t.after(async()=>{await mf?.dispose();rmSync(dir,{recursive:true,force:true})});
 const config={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('fixture-only')}}",d1Databases:{DB:'pop-600k-isolated-fixture'},d1Persist:dir};
 mf=new Miniflare(config);let db=await mf.getD1Database('DB');await init(db);
 // Raw legacy source deliberately not linked: does not reduce the target.
 await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','11',7,JSON.stringify({cid:'verified-existing-unlinked-fixture',generation:3,funds:123}));
 const d=await describeGeneratedAdmissionApproval(db,q,A);assert.ok(d);assert.equal(d.generated,600000);assert.equal(d.verifiedLinkedOld,0);
 const plan=JSON.parse(d.planJson),ranges=flattenGeneratedAdmissionRanges(plan),ordinal=ranges[0].first;
 assert.equal(await readGeneratedAdmission(db,{...scope,ordinal},A),null);
 // Even with an ordinary durable proof, absent range refuses generated registration.
 const outOrdinal=ranges[0].first===1?ranges[0].last+1:1;
 const outCid=await generatedFormalCidProposal({...scope,ordinal:outOrdinal});
 assert.equal((await addMember(db,{ordinal:outOrdinal,cid:outCid,generation:1,sourceKind:'generated-npc',sourceKey:resolveGeneratedPopulation(outOrdinal,scope).populationReference})).ok,false);
 assert.equal((await activateGeneratedAdmission(db,{...q,planHash:d.planHash},A)).ok,false);
 const freshCid='npc-cid-'+('ab'.repeat(32));console.log('D1: starting full sweep',d.rangeCount);const sweep=await sweepGeneratedAdmission(d.planJson,{additionalKnownCids:[freshCid]});assert.equal(sweep.checkedGenerated,600000);
 await assert.rejects(sweepGeneratedAdmission(d.planJson,{additionalKnownCids:[await generatedFormalCidProposal({...scope,ordinal})]}),/existing CID collision/);
 console.log('D1: full sweep done',JSON.stringify(sweep));
 await proof(db,d,sweep);console.log('D1: proof saved');
 // A changed source, source generation, or world epoch after approval must
 // never leave any partially installed identity ranges.
 const expectEmpty=async()=>{assert.equal((await activateGeneratedAdmission(db,{...q,planHash:d.planHash},A)).ok,false);assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_policy')).n,0);assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_ranges')).n,0);assert.equal((await first(db,'SELECT consumed FROM society_pop_generated_approvals')).consumed,0)};
 await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','new-race',7,JSON.stringify({cid:'source-race-fixture',generation:1}));
 await expectEmpty();await run(db,"DELETE FROM society_entities WHERE entity_id='new-race'");
 await run(db,"UPDATE society_entities SET body=json_set(body,'$.generation',4) WHERE entity_id='11'");await expectEmpty();
 await run(db,"UPDATE society_entities SET body=json_set(body,'$.generation',3) WHERE entity_id='11'");
 await run(db,'UPDATE society_receipts SET world_ms=? WHERE request_id=?',epochAt+1,epochId);await expectEmpty();
 await run(db,'UPDATE society_receipts SET world_ms=? WHERE request_id=?',epochAt,epochId);
 assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_approvals')).n,1);
 // An unrelated world tick after the exact identity snapshot is harmless.
 await run(db,'UPDATE society_world SET version=version+1 WHERE singleton=1');
 const started=performance.now(),result=await activateGeneratedAdmission(db,{...q,planHash:d.planHash},A),installMs=performance.now()-started;
 console.log('D1: activation returned',JSON.stringify(result));assert.equal(result.ok,true,JSON.stringify(result));
 assert.equal((await activateGeneratedAdmission(db,{...q,planHash:d.planHash},A)).replayed,true);
 assert.equal((await activateGeneratedAdmission(db,{...q,planHash:'0'.repeat(64)},A)).ok,false);
 assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_ranges')).n,296);
 const textBytes=await first(db,`SELECT (SELECT sum(length(CAST(plan_json AS BLOB))) FROM society_pop_generated_approvals) approvalBytes,(SELECT sum(length(CAST(plan_json AS BLOB))) FROM society_pop_generated_policy) policyBytes,(SELECT sum(length(CAST(ranges_json AS BLOB))) FROM society_pop_generated_ranges) shardBytes`);
 let sqliteBytes=null;try{sqliteBytes=(await first(db,'PRAGMA page_count')).page_count*(await first(db,'PRAGMA page_size')).page_size}catch{}
 console.log('D1: durable text and database bytes',JSON.stringify({textBytes,sqliteBytes}));
 let counts=await readGeneratedAdmissionCounts(db,scope,A);assert.equal(counts.generatedRangeAdmitted,600000);assert.equal(counts.rawUnlinkedNpcSourceRows,1);assert.equal(counts.generatedStateMaterialized,0);assert.equal(counts.addedPopulation,0);
 const sample=await checkAdmission(db,d);
 // The independent durable state path consumes its own proof; no current
 // assignment or attendance is invented by a range lookup.
 const cid=await generatedFormalCidProposal({...scope,ordinal});
 const materialized=await addMember(db,{ordinal,cid,generation:1,sourceKind:'generated-npc',sourceKey:resolveGeneratedPopulation(ordinal,scope).populationReference});
 assert.equal(materialized.ok,true,JSON.stringify(materialized));
 const second=await readGeneratedAdmission(db,{...scope,ordinal},A);assert.equal(second.materialized,true);assert.equal(second.registeredCid,cid);
 // A conflicting future legacy source cannot authorize use of existing generated CID.
 const conflictOrdinal=ranges[1].first,conflictCid=await generatedFormalCidProposal({...scope,ordinal:conflictOrdinal});
 await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','99',7,JSON.stringify({cid:conflictCid,generation:1}));
 assert.equal(await readGeneratedAdmission(db,{...scope,ordinal:conflictOrdinal},A),null);
 // A real source with conflicting CID cannot be assigned to a new ordinal.
 let outside2=outOrdinal+1;while(ranges.some(r=>outside2>=r.first&&outside2<=r.last))outside2++;
 assert.equal((await addMember(db,{ordinal:outside2,cid:conflictCid,generation:1,sourceKey:'99'})).ok,false);
 await run(db,"DELETE FROM society_entities WHERE kind='npcs' AND entity_id='99'");
 await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','100',7,JSON.stringify({cid:freshCid,generation:3}));
 let outside3=outside2+1;while(ranges.some(r=>outside3>=r.first&&outside3<=r.last))outside3++;
 const legacyArgs={ordinal:outside3,cid:freshCid,generation:3,sourceKey:'100'};
 assert.equal((await addMember(db,legacyArgs)).ok,false);
 await run(db,'INSERT INTO society_pop_generated_cid_clearance(epoch_id,epoch_at,policy_hash,source_kind,source_key,cid,clearance_id,sweep_sha,additional_cids_sha,operator_uid) VALUES(?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,d.planHash,'legacy-npc','100',freshCid,'fixture-clearance-new-cid',sweep.collisionSweepSha,sweep.additionalCidListSha,q.operatorUid);
 assert.equal((await addMember(db,legacyArgs)).ok,true);
 assert.equal(await readGeneratedAdmission(db,{...scope,ordinal:outside3},A),null);
 assert.ok(await readGeneratedAdmission(db,{...scope,ordinal:conflictOrdinal},A));
 await mf.dispose();mf=new Miniflare(config);db=await mf.getD1Database('DB');
 const restored=await readGeneratedAdmission(db,{...scope,ordinal},A);assert.equal(restored.registeredCid,cid);assert.equal(restored.materialized,true);
 counts=await readGeneratedAdmissionCounts(db,scope,A);assert.equal(counts.generatedStateMaterialized,1);assert.equal(counts.population,25000000);
 assert.equal((await first(db,"SELECT json_extract(body,'$.funds') funds FROM society_entities WHERE kind='npcs' AND entity_id='11'")).funds,123);
 await assert.rejects(run(db,'UPDATE society_pop_generated_ranges SET ranges_json=? WHERE origin_district=?','[]',plan.districts[0].originDistrict));
 console.log(JSON.stringify({nativeWorkerdD1:true,restarted:true,installMs:Math.round(installMs),persistedDistrictRows:296,sourceFundPreserved:true,textBytes,sqliteBytes,counts,sample,sweep}));
});
test('native SQLite actual 4095 distinct legacy linked records + 595905 unique generated identities = exactly 600000',async t=>{
 const native=new DatabaseSync(':memory:'),db=sqliteAdapter(native);t.after(()=>native.close());await init(db);
 native.exec('BEGIN');
 for(let i=0;i<4095;i++){
  const ordinal=1+i*6001,sourceKey=String(i+100),cid='fixture-existing-cid-'+i,generation=3+(i%2);
  await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs',sourceKey,7,JSON.stringify({cid,generation,funds:123}));
  const member=await addMember(db,{ordinal,cid,sourceKey,generation});assert.equal(member.ok,true,JSON.stringify(member));
 }
 native.exec('COMMIT');console.log('SQLite: 4095 prior legacy links inserted');
 const d=await describeGeneratedAdmissionApproval(db,q,A);assert.ok(d);assert.equal(d.verifiedLinkedOld,4095);assert.equal(d.generated,595905);
 const plan=JSON.parse(d.planJson),ranges=flattenGeneratedAdmissionRanges(plan);console.log('SQLite: starting full sweep',d.rangeCount);const sweep=await sweepGeneratedAdmission(d.planJson);assert.equal(sweep.checkedGenerated,595905);console.log('SQLite: full sweep done',JSON.stringify(sweep));
 // preflight snapshot lock rejects stale approval after known CID change.
 await proof(db,d,sweep);
 await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','90000',7,JSON.stringify({cid:'new-after-approval',generation:1}));
 assert.equal((await activateGeneratedAdmission(db,{...q,planHash:d.planHash},A)).ok,false);
 await run(db,"DELETE FROM society_entities WHERE entity_id='90000'");
 const start=performance.now(),res=await activateGeneratedAdmission(db,{...q,planHash:d.planHash},A);assert.equal(res.ok,true,JSON.stringify(res));
 const installMs=performance.now()-start;
 const counts=await readGeneratedAdmissionCounts(db,scope,A);assert.equal(counts.generatedRangeAdmitted+counts.verifiedLinkedOldAtApproval,600000);
 assert.equal((await first(db,"SELECT count(*) n FROM society_pop_members WHERE source_kind='legacy-npc'")).n,4095);
 assert.equal((await first(db,"SELECT count(*) n FROM society_entities WHERE kind='npcs' AND json_extract(body,'$.funds')=123")).n,4095);
 for(const row of plan.occupied.filter((_,i)=>i%97===0))assert.equal(await readGeneratedAdmission(db,{...scope,ordinal:row.ordinal},A),null);
 assert.equal(counts.population,25000000);assert.equal(counts.generatedStateMaterialized,0);
 console.log(JSON.stringify({nativeSqlite:true,legacyLinked:4095,unchangedLegacySource:4095,installMs:Math.round(installMs),counts,sweep}));
});

test('native Workerd D1 exact approved source snapshot transaction race independently of JS preflight',async t=>{
 const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('fixture-only')}}",d1Databases:{DB:'pop-600k-race-fixture'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('DB');await init(db);
 await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','11',7,JSON.stringify({cid:'verified-existing-unlinked-fixture',generation:3,funds:123}));
 const d=await describeGeneratedAdmissionApproval(db,q,A);assert.ok(d);
 // Reuse actual exact manifest/sweep evidence from full 600k test above.
 // Fail if any bytes of the authorized identity snapshot/selection differ.
 assert.equal(d.planHash,'fcdfd113bbc1469abcaa21cb5fedb389bc6d523a82f74521eb05a15932740172');
 await proof(db,d,{planSha:d.planHash,collisionSweepSha:'69faeb3a6cc955b63bd0d3437ebfc4e3f1401db5e141a96e66c2d186fbb7b81a'});
 // Emulate a mutation in the scheduling gap after JS read and before SQL
 // commit. Direct insertion must meet the same real native SQL barrier.
 const rawCommit=()=>run(db,`INSERT INTO society_pop_generated_policy(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,generated_count,linked_old_count) VALUES(?,?,?,?,?,?,?,?,?)`,
  d.epochId,d.epochAt,d.approvalId,d.operatorUid,d.worldVersion,d.planJson,d.planHash,d.generated,d.verifiedLinkedOld);
 const assertEmpty=async()=>{
  await assert.rejects(rawCommit());
  assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_policy')).n,0);
  assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_ranges')).n,0);
  assert.equal((await first(db,'SELECT consumed FROM society_pop_generated_approvals')).consumed,0);
 };
 await run(db,"UPDATE society_entities SET body=json_set(body,'$.generation',4) WHERE entity_id='11'");await assertEmpty();
 await run(db,"UPDATE society_entities SET body=json_set(body,'$.generation',3) WHERE entity_id='11'");
 await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','race-2',1,JSON.stringify({cid:'raced-source-cid',generation:1}));await assertEmpty();
 await run(db,"DELETE FROM society_entities WHERE entity_id='race-2'");
 await run(db,'UPDATE society_receipts SET world_ms=? WHERE request_id=?',epochAt+1,epochId);await assertEmpty();
 await run(db,'UPDATE society_receipts SET world_ms=? WHERE request_id=?',epochAt,epochId);
 await run(db,'UPDATE society_world SET version=version-1 WHERE singleton=1');await assertEmpty();
 await run(db,'UPDATE society_world SET version=? WHERE singleton=1',worldVersion+1);
 const timer=performance.now();await rawCommit();const nativeCommitMs=Math.round(performance.now()-timer);
 assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_policy')).n,1);
 assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_ranges')).n,296);
 assert.equal((await first(db,'SELECT consumed FROM society_pop_generated_approvals')).consumed,1);
 console.log(JSON.stringify({nativeD1:true,exactPlanHash:d.planHash,directTransactionRaceCasesRejected:4,noPartialWrites:true,unrelatedTickCommitted:true,nativeCommitMs,rows:296}));
});
