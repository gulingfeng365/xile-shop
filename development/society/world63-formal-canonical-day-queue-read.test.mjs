import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash,randomUUID} from 'node:crypto';
import {statisticsFixture} from './world63-statistics-fixture.mjs';
import {copyFixture} from './world63-statistics-d1-fixture.mjs';
import {planGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {readUnifiedGeneratedAdmission,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {createFormalCanonicalDayQueueRead,canonicalDayQueueReadAuthority} from './world63-formal-canonical-day-queue-read.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import * as R from './world63-residential-unit-registration.mjs';
import * as U from './world63-residential-urban-quota.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const unpack=n=>gunzipSync(Buffer.from(readFileSync(new URL(n,import.meta.url),'utf8').trim(),'base64')).toString();
const raw=unpack('./residential-registration/evidence/geometry-candidates.json.gz.b64');
const epoch={epochId:'national-initial-world.formal.v2',epochAt:1111111110000};
const plan=planGeneratedAdmission(epoch,[]);
const a=plan.districts.find(d=>d.ranges.some(([lo,hi])=>hi-lo>=5)).ranges.find(([lo,hi])=>hi-lo>=5)[0];
const ords=Array.from({length:6},(_,i)=>a+i);
async function setup(){
 const d=plan.districts.find(d=>d.ranges.some(([lo,hi])=>a>=lo&&a<=hi));
 const f=await statisticsFixture({sample:false,reserved:ords,partitions:1,windows:[{originDistrict:d.originDistrict,firstOrdinal:a,lastOrdinal:a+5,campaignId:'fixture-review',approvalId:'fixture-admit'}],secondTick:true});
 const {sqlite,scope}=f,{epochId,epochAt,worldVersion,worldMs}=scope,stamp=[epochId,epochAt];
 sqlite.exec("ALTER TABLE society_pop_generated_policy ADD COLUMN approval_id TEXT; UPDATE society_pop_generated_policy SET approval_id='fixture-range'; CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,origin_district TEXT,ranges_json TEXT,PRIMARY KEY(epoch_id,epoch_at,origin_district));");
 const district=plan.districts.find(d=>d.ranges.some(([lo,hi])=>a>=lo&&a<=hi));
 f.insert('society_pop_generated_ranges',...stamp,district.originDistrict,JSON.stringify(district.ranges));
 const cat=await R.openVerifiedResidentialGeometryCatalogue(raw,R.residentialRegistrationAuthority),quota=await U.openVerifiedUrbanQuotaCatalogue(unpack('./residential-registration/evidence/urban-quota-plan.json.gz.b64'),U.urbanQuotaAuthority);
 const sample=JSON.parse(raw).rows.find(x=>quota.classify(x[0]+'#'+x[4]+'01')?.kind==='main');
 const row=await cat.get(sample[0]+'#'+sample[4]+'01'),family='fixture-family',ordinal=ords[0];
 const initial=await readUnifiedGeneratedAdmission(f.db,{...scope,ordinal},unifiedGeneratedAdmissionAuthority);
 assert.ok(initial?.materialized,'real materialized range owner');
 await f.event(ordinal,'life-state',{lifeState:'active',age:31});
 await f.event(ordinal,'household',{householdId:family});
 const before=f.get(ordinal),members=[{ordinal,cid:before.cid,generation:1,revision:before.revision,stateHash:before.state_hash}];
 const hx='1'.repeat(64);
 // Isolated snapshots only; original guarded residence event consumes its actual proof.
 f.insert('world63_residential_unit_registration_v1',...stamp,row.homeId,row.door,row.floor,row.room,row.floorKey,row.legacyMarketUnit,row.legacyMarketFloor,1,row.city,row.district,'fixture-approval',worldVersion,R.residentialGeometryProofSha,row.geometrySha,'fixture-issuer','fixture-reg-decision','fixture-reg-grant',1,99,2,hx+hx,hash(['unit',ordinal]));
 f.insert('world63_residential_family_assignment_v1',...stamp,'fixture-assignment',row.homeId,family,1,JSON.stringify(members),hash(members),'fixture-available','fixture-approval','fixture-issuer','fixture-assignment-decision','fixture-assignment-grant',1,99,2,worldVersion,worldMs,hx+hx,hash(['assignment',ordinal]));
 await f.event(ordinal,'residence',{homeId:row.homeId,district:row.district});
 // Original guarded appointment event; existing selection snapshot itself has no work authority.
 const m=f.get(ordinal),start=worldMs+1000,end=worldMs+600000;
 f.insert('world63_formal_job_choice_receipts',...stamp,'fixture-job',ordinal,m.cid,1,m.revision,'first-batch-range-v1','fixture-range',worldVersion,worldMs,'402',worldVersion,33,6,0,'base:0','fixture-employer','fixture-post','fixture-site',start,end,'fixture-choice','apply','candidate-selected',12,100,'fixture-q','fixture-worksite','fixture-b',hx);
 await f.event(ordinal,'appointment',{assignmentId:'fixture-role',employerId:'fixture-employer',roleKey:'base:0',sector:6});
 const after=f.get(ordinal),s={epochId,epochAt,worldVersion,worldMs,ordinal,cid:after.cid,generation:1,populationReference:after.population_ref,memberRevision:after.revision,day:Math.floor((worldMs+28800000)/86400000),district:row.district,householdId:family,homeId:row.homeId};
 f.queries.length=0;return {...f,s,row};
}
function snapshot(sqlite){return sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(({name})=>[name,sqlite.prepare('SELECT * FROM '+name).all()])}

async function verify(f,db){
 const e={XILE_DB:db},q={...f.scope,receiptId:f.lanes[0].receiptId,processedWorldMs:f.scope.worldMs};
 const keys=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','receiptId'];
 const pinned=Object.fromEntries(keys.map(k=>[k,q[k]]));
 // Only the archive signature provider is synthetic; actual current initializer
 // validates original D1 admission/approval/state and overlay rows.
 const identityBridgeAuthority=Symbol('fixture-signature-provider'),c38={identityBridgeAuthority,async readFormalC38Bridge(){return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...pinned,rangePlanHash:pinned.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}}};
 const stateOwner=createFormalPopulationStateInitializer({c38});
 const activityReader=createFormalPopulationActivityScheduler({readInitializedPartition:(env,req)=>stateOwner.readInitializedPartition(env,req,formalPopulationStateAuthority)});
 const state=await stateOwner.readInitializedPartition(e,pinned,formalPopulationStateAuthority);
 assert.ok(state,'actual initializer must verify source');assert.deepEqual(state.currentOverlayOrdinals,ords);
 const h=await activityReader.readPartitionHead(e,pinned,formalPopulationActivityAuthority);
 assert.ok(h,'real committed activity read must verify the tick hash');assert.equal(h.sequence,2);assert.equal(h.activeCount,0);assert.equal(h.projectionCurrent,false,'member events after tick change overlay digest');
 const bridge=createFormalCanonicalDayQueueRead({stateOwner,activityReader,geometryCatalogueRaw:raw,readCurrentWorksite:async(_,p)=>({...p,source:'formal-worksite-shift-owner',committed:true,currentlyRevalidated:true,actualSiteVerified:true,slotReserved:true,legacyWindowClear:true})});
 const req={...q,mode:'compact-head-preview',tickHash:h.tickHash,sequence:h.sequence};
 assert.equal((await bridge.readAfterCommittedActivity(e,req,null)).code,'scope-required');
 const first=await bridge.readAfterCommittedActivity(e,req,null,canonicalDayQueueReadAuthority);
 assert.equal(first.ok,true,JSON.stringify(first));assert.equal(first.queueInputs.length,1);assert.equal(first.examined,4);assert.equal(first.unavailable,3);
 assert.equal(first.queueInputs[0].work.source,'formal-employment-shift-owner');assert.equal(first.queueInputs[0].school,null);assert.equal(first.queueInputs[0].actualWork,null);
 assert.equal(first.previewOnly,true);assert.equal(first.dispatchAllowed,false);
 const next=await bridge.readAfterCommittedActivity(e,req,first.nextCursor,canonicalDayQueueReadAuthority);
 assert.equal(next.ok,true);assert.equal(next.examined,2);assert.equal(next.queueInputs.length,0);assert.equal(next.nextCursor,null);
 const replay=await bridge.readAfterCommittedActivity(e,req,null,canonicalDayQueueReadAuthority);
 assert.equal(replay.queueInputs[0].request.requestId,first.queueInputs[0].request.requestId);
 assert.equal((await bridge.readAfterCommittedActivity(e,{...req,tickHash:'a'.repeat(64)},null,canonicalDayQueueReadAuthority)).code,'committed-head-unverified-or-historical');
 assert.equal((await bridge.readAfterCommittedActivity(e,{...req,mode:'continuous-queue-commit',jobId:'fixture-activity',claimId:'c'.repeat(64)},null,canonicalDayQueueReadAuthority)).code,'continuous-queue-outcome-unavailable','R850 has no continuous queue yet');
 assert.equal((await bridge.readAfterCommittedActivity(e,req,{...first.nextCursor,eventScope:'other'},canonicalDayQueueReadAuthority)).code,'event-cursor-changed');
 return {bridge,e,req,h};
}

 // Exact queue table shapes extracted from #1021 fa189dd (DDL only, no
 // trigger execution). For read-contract compatibility tests only: synthetic
 // acknowledged claim metadata is attached to the actual original compact
 // tick. Not a test of #1021 writes, nor a live queue approval or activation.
 const queueReadFixtureDDL=["CREATE TABLE world63_pop_activity_queue_job_v1(\n job_id TEXT PRIMARY KEY,scope_digest TEXT NOT NULL UNIQUE CHECK(length(scope_digest)=64),\n manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),\n origin_district TEXT NOT NULL,initialization_approval_id TEXT NOT NULL,\n approval_hash TEXT NOT NULL REFERENCES world63_pop_activity_approval_v1(approval_hash),\n approved_slots INTEGER NOT NULL CHECK(approved_slots BETWEEN 1 AND 24),\n approved_people INTEGER NOT NULL CHECK(approved_people BETWEEN 1 AND 12288),\n start_world_ms INTEGER NOT NULL,end_world_ms INTEGER NOT NULL CHECK(end_world_ms>start_world_ms),\n issued_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms),\n max_claims_hour INTEGER NOT NULL CHECK(max_claims_hour BETWEEN 3 AND 240)\n);","CREATE TABLE world63_pop_activity_queue_slot_v1(\n job_id TEXT NOT NULL REFERENCES world63_pop_activity_queue_job_v1(job_id),\n state_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_partition_v1(state_id),\n receipt_id TEXT NOT NULL,state_hash TEXT NOT NULL,first_ordinal INTEGER NOT NULL,last_ordinal INTEGER NOT NULL,\n sequence INTEGER NOT NULL CHECK(sequence>=1),cursor_hash TEXT NOT NULL,through_world_ms INTEGER NOT NULL,\n world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,\n due_world_ms INTEGER,status TEXT NOT NULL CHECK(status IN('ready','claimed','complete')),claim_id TEXT,\n PRIMARY KEY(job_id,state_id),UNIQUE(job_id,receipt_id),\n CHECK((status='claimed')=(claim_id IS NOT NULL)),CHECK((status='complete')=(due_world_ms IS NULL))\n);","CREATE TABLE world63_pop_activity_queue_claim_v1(\n claim_id TEXT PRIMARY KEY CHECK(length(claim_id)=64),wave_id TEXT NOT NULL CHECK(length(wave_id)=64),job_id TEXT NOT NULL,state_id TEXT NOT NULL,\n receipt_id TEXT NOT NULL,expected_sequence INTEGER NOT NULL,expected_hash TEXT NOT NULL,expected_from INTEGER NOT NULL,target_through INTEGER NOT NULL,\n world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,\n real_ms INTEGER NOT NULL,real_hour INTEGER NOT NULL CHECK(real_hour=CAST(real_ms/3600000 AS INTEGER)),\n FOREIGN KEY(job_id,state_id) REFERENCES world63_pop_activity_queue_slot_v1(job_id,state_id)\n);","CREATE TABLE world63_pop_activity_queue_claim_outcome_v1(\n claim_id TEXT PRIMARY KEY REFERENCES world63_pop_activity_queue_claim_v1(claim_id),\n disposition TEXT NOT NULL CHECK(disposition IN('durable','prewrite-aborted')),\n resulting_sequence INTEGER NOT NULL,resulting_hash TEXT NOT NULL,observed_real_ms INTEGER NOT NULL\n);"];
 async function verifyQueueReadShape(f,db,{bridge,e,req,h}){
  const run=(sql,...args)=>db.prepare(sql).bind(...args).run(),read=(sql,...args)=>db.prepare(sql).bind(...args).first();
  for(const ddl of queueReadFixtureDDL)await run(ddl);
  const t=await read('SELECT * FROM world63_pop_activity_tick_v1 WHERE state_id=? AND sequence=?',h.stateId,h.sequence);
  const a=await read('SELECT * FROM world63_pop_activity_approval_v1 WHERE activity_approval_id=?',t.activity_approval_id);
  assert.ok(a);
  const claimId='c'.repeat(64),jobId=t.activity_approval_id;
  const insert=(name,args)=>run('INSERT INTO '+name+' VALUES('+args.map(()=>'?').join(',')+')',...args);
  await insert('world63_pop_activity_queue_job_v1',[jobId,'1'.repeat(64),'{}',f.lanes[0].originDistrict,a.initialization_approval_id,t.approval_hash,1,6,a.start_world_ms,a.end_world_ms,a.issued_real_ms,a.expires_real_ms,3]);
  await insert('world63_pop_activity_queue_slot_v1',[jobId,h.stateId,h.receiptId,t.state_hash,f.lanes[0].firstOrdinal,f.lanes[0].lastOrdinal,t.sequence,t.tick_hash,t.through_world_ms,t.world_version,t.processed_world_ms,t.clock_revision,t.clock_world_ms,null,'complete',null]);
  await insert('world63_pop_activity_queue_claim_v1',[claimId,'2'.repeat(64),jobId,h.stateId,h.receiptId,t.sequence-1,t.previous_hash,t.from_world_ms,t.through_world_ms,t.world_version,t.processed_world_ms,t.clock_revision,t.clock_world_ms,a.issued_real_ms,Math.floor(a.issued_real_ms/3600000)]);
  await insert('world63_pop_activity_queue_claim_outcome_v1',[claimId,'durable',t.sequence,t.tick_hash,a.issued_real_ms]);
  const input={...req,mode:'continuous-queue-commit',jobId,claimId};
  const result=await bridge.readAfterCommittedActivity(e,input,null,canonicalDayQueueReadAuthority);
  assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.previewOnly,false);assert.equal(result.queueInputs.length,1);assert.equal(result.durableQueueWrite,false);assert.equal(result.dispatchAllowed,false);
  const before=await read('SELECT * FROM world63_pop_activity_queue_claim_outcome_v1 WHERE claim_id=?',claimId);assert.equal(before.disposition,'durable');
  assert.equal((await bridge.readAfterCommittedActivity(e,{...input,claimId:'7'.repeat(64)},null,canonicalDayQueueReadAuthority)).code,'continuous-queue-outcome-unavailable');
  await run("UPDATE world63_pop_activity_queue_claim_outcome_v1 SET disposition='prewrite-aborted' WHERE claim_id=?",claimId);
  assert.equal((await bridge.readAfterCommittedActivity(e,input,null,canonicalDayQueueReadAuthority)).code,'continuous-queue-outcome-unavailable');
  assert.equal((await read('SELECT * FROM world63_pop_activity_queue_claim_outcome_v1 WHERE claim_id=?',claimId)).disposition,'prewrite-aborted');
 }

test('R850 real initializer and immutable tick read; canonical planning inputs are separate from compact activity',async()=>{
 const f=await setup();try{const before=snapshot(f.sqlite);const checked=await verify(f,f.db);assert.deepEqual(snapshot(f.sqlite),before);await verifyQueueReadShape(f,f.db,checked)}finally{f.sqlite.close()}
});
test('Workerd D1 verifies exact initializer and compact tick then reads pending canonical planning inputs',async()=>{
 const f=await setup(),{Miniflare,convertV4MiniflareOptions}=await import('miniflare');
 const opts={modules:true,script:'export default {fetch(){return new Response("ok")}}',d1Databases:{DB:randomUUID()},compatibilityDate:'2026-12-17'};
 const mf=new Miniflare(typeof convertV4MiniflareOptions==='function'?convertV4MiniflareOptions(opts):opts);
 try{const db=await mf.getD1Database('DB');await copyFixture(f.sqlite,db);
 const before=(await db.prepare("SELECT count(*) n FROM society_pop_events").first()).n;const checked=await verify(f,db);assert.equal((await db.prepare("SELECT count(*) n FROM society_pop_events").first()).n,before);await verifyQueueReadShape(f,db,checked);assert.equal((await db.prepare("SELECT count(*) n FROM society_pop_events").first()).n,before)}finally{await mf.dispose();f.sqlite.close()}
});
