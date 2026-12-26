import {test} from 'node:test'; import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,readGeneratedAdmissionCounts,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
const local=fileURLToPath(new URL('.',import.meta.url));
const dir=process.env.FORMAL_APPROVED_PLAN_DIR;
const first=(db,s,...a)=>db.prepare(s).bind(...a).first(),run=(db,s,...a)=>db.prepare(s).bind(...a).run();
const schemas=['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'].flatMap(f=>readFileSync(join(local,f),'utf8').match(/CREATE TRIGGER [\s\S]*?\nEND;|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g));
const fixture=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'];
test('private exact formal source snapshot mirrored into isolated native D1 atomic approval+policy batch',{skip:!dir?'requires independently authorized private manifest (not in repository)':false},async t=>{
 const planJson=readFileSync(join(dir,'plan.json'),'utf8'),receipt=JSON.parse(readFileSync(join(dir,'manifest-metadata.json'),'utf8')),plan=JSON.parse(planJson);
const snapshotHash=createHash('sha256').update(planJson).digest('hex');
assert.equal(receipt.sweepCompleted,true);assert.equal(snapshotHash,receipt.planSha);assert.equal(receipt.sweep.checkedGenerated,plan.generated);assert.equal(receipt.sweep.planSha,snapshotHash);
assert.equal(plan.occupied.length,0);
const q={epochId:plan.epochId,epochAt:plan.epochAt,worldVersion:receipt.worldVersion,operatorUid:'fixture-owner-authorized',approvalId:'fixture-exact-private-snapshot'};

 const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('local-only')}}",d1Databases:{DB:'private-pop-approval-mirror'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 for(const s of [...fixture,...schemas])await run(db,s);
 await run(db,'INSERT INTO users VALUES(?)',q.operatorUid);
 await run(db,'INSERT INTO society_world VALUES(1,?,?)',q.worldVersion,JSON.stringify({format:2,now:q.epochAt+1000}));
 await run(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',q.epochId,'initial-national-world',0,q.epochId.endsWith('v2')?2:1,q.epochAt);
 await run(db,'INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)',q.epochId,q.epochAt,receipt.baselineSha);
 if(plan.sourceIdentitySnapshot.some(x=>!['npcs','people'].includes(x[0])))throw Error('unexpected nonraw source snapshot shape');
 await run(db,`INSERT INTO society_entities(kind,entity_id,revision,body) SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),7,json_object('cid',json_extract(value,'$[2]'),'generation',json_extract(value,'$[3]')) FROM json_each(?)`,JSON.stringify(plan.sourceIdentitySnapshot));
 const d=await describeGeneratedAdmissionApproval(db,q,A);assert.ok(d);assert.equal(d.planHash,snapshotHash);assert.equal(d.planJson,planJson);
 const createBatch=()=>[
  db.prepare(`INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)`).bind(d.epochId,d.epochAt,d.approvalId,d.operatorUid,d.worldVersion,d.planJson,d.planHash,receipt.sweep.collisionSweepSha),
  db.prepare(`INSERT INTO society_pop_generated_policy(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,generated_count,linked_old_count) VALUES(?,?,?,?,?,?,?,?,?)`).bind(d.epochId,d.epochAt,d.approvalId,d.operatorUid,d.worldVersion,d.planJson,d.planHash,d.generated,d.verifiedLinkedOld)
 ];
 const checkEmpty=async()=>{
  await assert.rejects(db.batch(createBatch()));
  assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_approvals')).n,0);
  assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_policy')).n,0);
  assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_ranges')).n,0);
 };
 // Only the minimal private snapshot is mirrored, not production full bodies.
 // Test changes apply exclusively to this local fixture, never production.
 const [kind,key,cid,generation]=plan.sourceIdentitySnapshot.find(x=>x[0]==='npcs');
 await run(db,"UPDATE society_entities SET body=json_set(body,'$.generation',?) WHERE kind=? AND entity_id=?",Number(generation??0)+1,kind,key);
 await checkEmpty();
 await run(db,'UPDATE society_entities SET body=? WHERE kind=? AND entity_id=?',JSON.stringify({cid,generation}),kind,key);
 await run(db,'INSERT INTO society_entities VALUES(?,?,?,?)','npcs','fixture-unseen-source',1,JSON.stringify({cid:'fixture-new-cid',generation:1}));await checkEmpty();
 await run(db,"DELETE FROM society_entities WHERE entity_id='fixture-unseen-source'");
 await run(db,'UPDATE society_receipts SET world_ms=? WHERE request_id=?',q.epochAt+1,q.epochId);await checkEmpty();
 await run(db,'UPDATE society_receipts SET world_ms=? WHERE request_id=?',q.epochAt,q.epochId);
 await run(db,'UPDATE society_world SET version=? WHERE singleton=1',q.worldVersion-1);await checkEmpty();
 await run(db,'UPDATE society_world SET version=? WHERE singleton=1',q.worldVersion+1);
 const start=performance.now();const result=await db.batch(createBatch()),commitMs=Math.round(performance.now()-start);
 assert.equal(result.length,2);assert.equal(result.every(r=>r.success),true);
 const counts=await readGeneratedAdmissionCounts(db,plan,A);
 assert.equal(counts.generatedRangeAdmitted,600000);assert.equal(counts.verifiedLinkedOldAtApproval,0);assert.equal(counts.generatedStateMaterialized,0);
 assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_approvals')).n,1);
 assert.equal((await first(db,'SELECT consumed FROM society_pop_generated_approvals')).consumed,1);
 assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_policy')).n,1);
 assert.equal((await first(db,'SELECT count(*) n FROM society_pop_generated_ranges')).n,296);
 const ranges=flattenGeneratedAdmissionRanges(plan);for(const range of [ranges[0],ranges.at(-1)]){const p=await readGeneratedAdmission(db,{...plan,ordinal:range.first},A);assert.ok(p?.registeredCid);assert.equal(p.registeredGeneration,1);assert.equal(p.materialized,false)}
 const bytes=await first(db,`SELECT (SELECT sum(length(CAST(plan_json AS BLOB))) FROM society_pop_generated_approvals) approvalBytes,(SELECT sum(length(CAST(plan_json AS BLOB))) FROM society_pop_generated_policy) policyBytes,(SELECT sum(length(CAST(ranges_json AS BLOB))) FROM society_pop_generated_ranges) shardBytes`);
 console.log(JSON.stringify({localNativeD1:true,privateActualSnapshotMirrored:true,planSha:snapshotHash,sourceRows:plan.sourceIdentitySnapshot.length,knownCids:plan.knownCids.length,rawNpcRows:receipt.rawNpcRows,explicitAtomicBatch:true,failedCases:4,rollbackAllProofPolicyShards:true,successProofConsumed:true,generated:counts.generatedRangeAdmitted,population:counts.population,materialized:counts.generatedStateMaterialized,shards:296,commitMs,sqlMeta:result.map(x=>({changes:x.meta?.changes,rowsWritten:x.meta?.rows_written,duration:x.meta?.duration,sizeAfter:x.meta?.size_after})),bytes,productionWrites:0}));
});
