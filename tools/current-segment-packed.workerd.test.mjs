import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from '../development/society/world63-pop-initial-simulation-state.mjs';
import {buildCompactIdentityReviewCommitment,formalCompactIdentityReviewAuthority,compactIdentityReviewCampaignHash} from '../development/society/world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from '../development/society/world63-pop-compact-simulation-admission.mjs';
import {generatedFormalCidProposal} from '../development/society/world63-pop-formal-durable.mjs';
import {populationIndexInfo} from '../development/society/world63-pop-generated-index.mjs';
import {makeNationalInitializationRanges,initializationScopeDigest,makeInitializationPlan} from '../development/society/world63-pop-initial-simulation-control.mjs';
import {previousWindows,makeNationalQualificationRanges} from '../development/society/world63-pop-national-600k-ranges.mjs';
import {ACTIVITY_POLICY,createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash} from '../development/society/world63-pop-national-daily-activity.mjs';
import {CURRENT_SEGMENT_MODE,currentSegmentSigningBytes,currentSegmentScopeDigest} from '../development/society/world63-pop-current-activity-epoch.mjs';
import {composeCurrentSegmentPacked} from './compose-r896-current-segment-packed.mjs';
import {renderCurrentModelPrivateModule} from './compose-world63-current-model-segment-main.mjs';
import {performance} from 'node:perf_hooks';
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const rangeHash='f'.repeat(64),worldVersion=3,worldMs=p.epochAt+99999,dbHash='1'.repeat(64);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const defs=[
 'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
 'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)',
 'CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,plan_hash TEXT,generated_count INTEGER,linked_old_count INTEGER,world_version INTEGER)',
 'CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT,allocation_hash TEXT,district_ranges_hash TEXT,manifest_json TEXT)',
 'CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY)',
 'CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,old_range_hash TEXT,c38_manifest_id TEXT,old_allocation_hash TEXT,old_range_plan_hash TEXT,scope_kind TEXT,selected_count INTEGER,total_admitted INTEGER)',
 'CREATE TABLE society_pop_append_tranche_approvals(approval_id TEXT PRIMARY KEY,tranche_id TEXT,expected_world_version INTEGER)',
 'CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,world_version INTEGER)',
 'CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT PRIMARY KEY,tranche_id TEXT)',
 'CREATE TABLE society_pop_append_tranche_shards(tranche_id TEXT,origin_district TEXT,ordinal_first INTEGER,ordinal_last INTEGER,PRIMARY KEY(tranche_id,origin_district))',
 'CREATE TABLE society_pop_members(cid TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT)','CREATE TABLE world63_c38_alias_index(cid TEXT PRIMARY KEY)','CREATE TABLE society_pop_events(event_id TEXT PRIMARY KEY)','CREATE TABLE society_entities(kind TEXT,body TEXT)','CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_npc_economic_principals(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_housing(id TEXT PRIMARY KEY)','CREATE TABLE society_gameplay_assets(id TEXT PRIMARY KEY)'
];

const source=n=>readFileSync(new URL('../development/society/'+n,import.meta.url),'utf8');
const split=filename=>{const s=source(filename).replace(/^\s*--.*$/gm,''),starts=[...s.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);return starts.map((x,i)=>s.slice(x,starts[i+1]??s.length).trim())};
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const packed=process.env.R896_PACKED_DIR;
test('actual Workerd/D1 current owner private module + original packed R896 dependencies, DDL and true verified partition',{skip:!packed,timeout:120000},async t=>{
 const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(resolve(process.env.MINIFLARE_MODULE)).href):await import('miniflare');
 const work=mkdtempSync(join(tmpdir(),'r896-current-writer-'));t.after(()=>rmSync(work,{recursive:true,force:true}));
 const owner='fixture-only-owner',d1Persist=join(work,'d1'),runtime='pop-formal-current-activity-owner-runtime.mjs',privateFile='pop-formal-current-activity-private.mjs',largePrivateFile='fixture-large-private.mjs',workerFile=join(work,'worker.mjs');
 const pg='pop-formal-national-activity-owner-runtime.mjs';
 const pack=composeCurrentSegmentPacked(readFileSync(join(packed,pg),'utf8'));
 const dependencyHashes={"world63-pop-historical-national-due-directory.mjs":"df0dbb30fc89c52c2af517afeed866dd475059c896bc8688ba964161e97a5b44","world63-pop-national-continuous-owner-host.mjs":"bbf7d68ec8761323518e64902a730ba64b53f2337e3184e01d70c54b1f1514da","world63-pop-frozen-continuation-preflight.mjs":"2e69e7278351a32f1c2225a27194a6f73987f9239eb956aee70a65a0ae213478","world63-pop-post-pilot-remaining-plan.mjs":"9bbe5b889c57a06002bc2ef40d6e13ddea73b888d2e10435b0a731dfb60995d3","world63-pop-first-pilot-completion-read.mjs":"6644ab522623390b2e78f4211df6c24d33420cf51c14780d8e43a6334b6126c9","world63-pop-national-historical-clock-fence.mjs":"118b90763187a89bfb3b254808df21f100366ce68e88ae2ba169b77f3b5c3fc3","world63-pop-approved-national-jobset.mjs":"04abe67f8a998e3f92a1f1ac0d446a7a8ca2f3db3c7aee61777b9975e4dc4eed","world63-pop-first-continuous-national-plan.mjs":"44e70c08fe2af72c18f6152025e28462939871682bea7a9534357b90f3c6dcba"};for(const [f,sha] of Object.entries(dependencyHashes)){const bytes=readFileSync(join(packed,f));assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,'exact R896 external module '+f);writeFileSync(join(work,f),bytes);}
 writeFileSync(join(work,runtime),pack.source);writeFileSync(workerFile,"export default {fetch(){return new Response('fixture setup')}}");
 const options={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,scriptPath:workerFile,modulesRoot:work,d1Databases:{XILE_DB:'fixture-r896-current-writer'},d1Persist};
 const mf=new Miniflare(options);t.after(async()=>mf.dispose().catch(()=>{}));
 let db=await mf.getD1Database('XILE_DB');
 const run=(s,...a)=>db.prepare(s).bind(...a).run(),all=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
 await db.batch(defs.map(s=>db.prepare(s)));
 const apply=async filename=>{const stmts=split(filename);await db.batch(stmts.map(s=>db.prepare(s)));return stmts.length};
 const now=Date.now(),m={mode:'formal-pop-initialization-control-v1',jobId:'fixture-protected-init-national',formalDatabaseHash:dbHash,migrationApprovalReceipt:'fixture-state-schema',initializationApprovalReceipt:'fixture-owner-init',issuedRealMs:now-100,expiresRealMs:now+1200000,...p,approvedCount:600000,ranges:makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges())};m.scopeDigest=await initializationScopeDigest(m);
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 const fullPlan=await makeInitializationPlan(m);assert.equal(fullPlan.length,1322);
 const slot=fullPlan.find(s=>s.count===512&&s.campaignId===null),d=populationIndexInfo().districts.find(x=>x.district===slot.originDistrict);assert.ok(d);const extraSlots=fullPlan.filter(x=>x.originDistrict===slot.originDistrict&&x.count===512&&x.campaignId===null&&x.receiptId!==slot.receiptId).slice(0,2);assert.equal(extraSlots.length,2);
 
 await run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs}));
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",p.epochId,p.epochAt);
 await run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?)',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?)',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 await run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?)',p.appendTrancheId,p.epochId,p.epochAt,rangeHash,p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 await run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,2)','synthetic-authority',p.appendTrancheId);
 await run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,2)',p.appendTrancheId,p.epochId,p.epochAt,'synthetic-authority');
 await run('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast);
 await apply('world63-pop-compact-identity-review-candidate.sql');await apply('world63-pop-compact-simulation-admission-candidate.sql');
 
 await run("INSERT INTO society_pop_members(cid) VALUES('fixture-existing')");await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 let groupReads=0,bridgeReads=0,activeGroups=0,maxActive=0;const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
 const C={formalPopIdentityBatchAuthority,identityBridgeAuthority,
  async readFormalC38Bridge(){bridgeReads++;return {bridge:{async readVerifiedManifestSummary(a){assert.equal(a,identityBridgeAuthority);return {...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}},
  async readFormalPopIdentityBatch(_env,q,a){assert.equal(a,formalPopIdentityBatchAuthority);return makeSource(q)},
  async readFormalPopIdentityBatches(_env,qs,a){assert.equal(a,formalPopIdentityBatchAuthority);groupReads++;activeGroups++;maxActive=Math.max(maxActive,activeGroups);try{return await Promise.all(qs.map(makeSource))}finally{activeGroups--}},
  async verifyFormalPopIdentityBatchReceipt(v,q,a){assert.equal(a,formalPopIdentityBatchAuthority);const x=opaque.get(v);assert.deepEqual(x?.q,q);return x?{ok:true,batchReceipt:x.receipt}:null}
 };
 let alreadyMaterialized=null,singleReads=0;
 async function makeSource(q){
  const rows=await Promise.all(Array.from({length:q.count},async(_,i)=>{const ordinal=q.firstOrdinal+i;return {ordinal,registeredCid:await generatedFormalCidProposal({...q,ordinal}),generation:1,materialized:ordinal===alreadyMaterialized,lifeState:ordinal===alreadyMaterialized?'active':'unknown',adultQualification:{adult:ordinal%4!==0,source:'verified-c38-current-birth',worldMs:q.worldMs},admissionSource:'append-only-tranche-v1'}}));
  const v={ok:true,scope:{...p,worldVersion:q.worldVersion,worldMs:q.worldMs},originDistrict:q.originDistrict,firstOrdinal:q.firstOrdinal,count:q.count,writes:0,actualEmploymentAdded:0,rows};opaque.set(v,{q,receipt:hash(['fixture-bulk-source',q.originDistrict,q.firstOrdinal,q.count])});singleReads++;return v;
 }
 const e={XILE_DB:db};
 const q={...p,worldVersion,worldMs,originDistrict:d.district,firstOrdinal:slot.firstOrdinal,count:512},campaignId='fixture-direct-review',approvalId='fixture-direct-admit',approvalReceipt='fixture-direct-approved',lastOrdinal=q.firstOrdinal+q.count-1;
 
 const sourceValue=await makeSource(q),proof=await buildCompactIdentityReviewCommitment(C,sourceValue,q,formalCompactIdentityReviewAuthority);assert.ok(proof);
 const c={...q,campaignId,firstOrdinal:q.firstOrdinal,lastOrdinal,approvalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
 const a={...c,campaignHash,approvalId,approvalReceipt:'fixture-direct-admission'},approvalHash=await compactSimulationAdmissionApprovalHash(a);
 assert.ok(campaignHash&&approvalHash);
 await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,approvalReceipt,campaignHash);
 await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approvalId,campaignId,campaignHash,q.originDistrict,q.firstOrdinal,lastOrdinal,a.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,approvalHash);
 await run('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',proof.receiptId,campaignId,campaignHash,proof.scopeHash,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,q.count,proof.reviewedBitmap,worldVersion,worldMs,proof.sourceBatchReceipt,proof.merkleRoot);
 await run('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',proof.receiptId,approvalId,approvalHash,worldVersion,worldMs);

 assert.equal(proof.receiptId,slot.receiptId);
 alreadyMaterialized=q.firstOrdinal;const existingCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',existingCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');
 await apply('world63-pop-initial-simulation-state-candidate.sql');await apply('world63-pop-initial-simulation-control-candidate.sql');
 await run('INSERT INTO world63_pop_initial_simulation_job_v1 VALUES(?,?,?,?,?)',m.jobId,m.scopeDigest,JSON.stringify(m),600000,now);
 await run('INSERT INTO world63_pop_initial_simulation_approval_v1 VALUES(?,?,?,?,?,?,?,?)',m.jobId,slot.receiptId,slot.approvalReceipt,slot.policyId,slot.targetKind,slot.mask,slot.selectedCount,slot.approvalHash);
 const state=createFormalPopulationStateInitializer({c38:C,readApprovedInitializationScope:async(_env,q)=>[slot,...extraSlots].find(x=>x.receiptId===q.receiptId)});
 const init=await state.initialize(e,{...p,receiptId:slot.receiptId,initializationApprovalId:m.jobId},formalPopulationStateAuthority);assert.equal(init.ok,true,JSON.stringify(init));assert.equal(init.newInitializedSimulationActors,511);
 const readPartition=(env,q)=>state.readInitializedPartition(env,q,formalPopulationStateAuthority);
 const part=await readPartition(e,{...p,receiptId:slot.receiptId});assert.ok(part);
 const extraParts=[];
 for(const [i,x] of extraSlots.entries()){
  const q1={...p,worldVersion,worldMs,originDistrict:x.originDistrict,firstOrdinal:x.firstOrdinal,count:x.count},last=q1.firstOrdinal+q1.count-1,campaign='fixture-extra-review-'+i,admit='fixture-extra-admit-'+i;
  const src=await makeSource(q1),pr=await buildCompactIdentityReviewCommitment(C,src,q1,formalCompactIdentityReviewAuthority);assert.ok(pr);assert.equal(pr.receiptId,x.receiptId);
  const c1={...q1,campaignId:campaign,lastOrdinal:last,approvalReceipt:'fixture-extra-review-approved'},ch=await compactIdentityReviewCampaignHash(c1);
  const a1={...c1,campaignHash:ch,approvalId:admit,approvalReceipt:'fixture-extra-admission'},ah=await compactSimulationAdmissionApprovalHash(a1);assert.ok(ch&&ah);
  await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaign,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q1.originDistrict,q1.firstOrdinal,last,c1.approvalReceipt,ch);
  await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',admit,campaign,ch,q1.originDistrict,q1.firstOrdinal,last,a1.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,ah);
  await run('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',pr.receiptId,campaign,ch,pr.scopeHash,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q1.originDistrict,q1.firstOrdinal,last,q1.count,pr.reviewedBitmap,worldVersion,worldMs,pr.sourceBatchReceipt,pr.merkleRoot);
  await run('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',pr.receiptId,admit,ah,worldVersion,worldMs);
  await run('INSERT INTO world63_pop_initial_simulation_approval_v1 VALUES(?,?,?,?,?,?,?,?)',m.jobId,x.receiptId,x.approvalReceipt,x.policyId,x.targetKind,x.mask,x.selectedCount,x.approvalHash);
  const created=await state.initialize(e,{...p,receiptId:x.receiptId,initializationApprovalId:m.jobId},formalPopulationStateAuthority);assert.equal(created.ok,true,JSON.stringify(created));assert.equal(created.newInitializedSimulationActors,512);
  const actual=await readPartition(e,{...p,receiptId:x.receiptId});assert.ok(actual);extraParts.push(actual);
 }
 await apply('world63-pop-national-daily-activity-candidate.sql');
 
const oldJobSchema="CREATE TABLE world63_pop_activity_queue_job_v1(\n job_id TEXT PRIMARY KEY,scope_digest TEXT NOT NULL UNIQUE CHECK(length(scope_digest)=64),\n manifest_json TEXT NOT NULL CHECK(json_valid(manifest_json)),\n origin_district TEXT NOT NULL,initialization_approval_id TEXT NOT NULL,\n approval_hash TEXT NOT NULL REFERENCES world63_pop_activity_approval_v1(approval_hash),\n approved_slots INTEGER NOT NULL CHECK(approved_slots BETWEEN 1 AND 24),\n approved_people INTEGER NOT NULL CHECK(approved_people BETWEEN 1 AND 12288),\n start_world_ms INTEGER NOT NULL,end_world_ms INTEGER NOT NULL CHECK(end_world_ms>start_world_ms),\n issued_real_ms INTEGER NOT NULL,expires_real_ms INTEGER NOT NULL CHECK(expires_real_ms>issued_real_ms),\n max_claims_hour INTEGER NOT NULL CHECK(max_claims_hour BETWEEN 3 AND 240)\n)",oldSlotSchema="CREATE TABLE world63_pop_activity_queue_slot_v1(\n job_id TEXT NOT NULL REFERENCES world63_pop_activity_queue_job_v1(job_id),\n state_id TEXT NOT NULL REFERENCES world63_pop_initial_simulation_partition_v1(state_id),\n receipt_id TEXT NOT NULL,state_hash TEXT NOT NULL,first_ordinal INTEGER NOT NULL,last_ordinal INTEGER NOT NULL,\n sequence INTEGER NOT NULL CHECK(sequence>=1),cursor_hash TEXT NOT NULL,through_world_ms INTEGER NOT NULL,\n world_version INTEGER NOT NULL,processed_world_ms INTEGER NOT NULL,clock_revision INTEGER NOT NULL,clock_world_ms INTEGER NOT NULL,\n due_world_ms INTEGER,status TEXT NOT NULL CHECK(status IN('ready','claimed','complete')),claim_id TEXT,\n PRIMARY KEY(job_id,state_id),UNIQUE(job_id,receipt_id),\n CHECK((status='claimed')=(claim_id IS NOT NULL)),CHECK((status='complete')=(due_world_ms IS NULL))\n)";

 await db.prepare(oldJobSchema).run();await db.prepare(oldSlotSchema).run();
 const oldThrough=worldMs+7200000,start=oldThrough+4*86400000;
 const old={activityApprovalId:'fixture-old',initializationApprovalId:m.jobId,approvalReceipt:'fixture-old-policy',policyId:ACTIVITY_POLICY,...p,originDistrict:d.district,firstOrdinal:slot.firstOrdinal,lastOrdinal:extraSlots.at(-1).lastOrdinal,startWorldMs:worldMs,endWorldMs:oldThrough+86400000,issuedRealMs:now-1000,expiresRealMs:now+3600000};old.approvalHash=await formalPopulationActivityApprovalHash(old);old.verified=true;
 await run('INSERT INTO world63_pop_activity_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',old.activityApprovalId,old.initializationApprovalId,old.approvalReceipt,old.policyId,...Object.values(p),old.originDistrict,old.firstOrdinal,old.lastOrdinal,old.startWorldMs,old.endWorldMs,old.issuedRealMs,old.expiresRealMs,old.approvalHash);
 const setWorld=(version,time)=>run('UPDATE society_world SET version=?,body=? WHERE singleton=1',version,JSON.stringify({format:2,now:time}));
 await setWorld(4,oldThrough);
 const oldScheduler=createFormalPopulationActivityScheduler({readInitializedPartition:readPartition,readApprovedActivityScope:async()=>old,readClock:async()=>({protocol:'world63-dual-phase-v1',worldMs:oldThrough,motionMs:oldThrough,revision:2,paused:false,rate:1.5}),now:()=>now});
 const oldOutcome=await oldScheduler.advanceWave(e,[slot,...extraSlots].map(x=>({...p,receiptId:x.receiptId,activityApprovalId:old.activityApprovalId,expectedSequence:0})),formalPopulationActivityAuthority);
 assert.equal(oldOutcome.ok,true,JSON.stringify(oldOutcome));assert.equal(oldOutcome.confirmedNewTicks,3);
 const oldRows=await all('SELECT * FROM world63_pop_activity_tick_v1'),ot=oldRows.find(x=>x.receipt_id===part.receiptId);assert.equal(oldRows.length,3);
 await run('INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)',old.activityApprovalId,'fixture-old-revoked',now);
 const ddlCount=await apply('world63-pop-current-activity-epoch-candidate.sql');assert.equal(ddlCount,12);
 await setWorld(5,start);
 const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),pub=hex(await crypto.subtle.exportKey('raw',key.publicKey));
 const entry={stateId:part.stateId,receiptId:part.receiptId,stateHash:part.stateHash,initializationApprovalId:part.initializationApprovalId,initializationApprovalHash:part.initializationApprovalHash,originDistrict:part.originDistrict,firstOrdinal:part.firstOrdinal,lastOrdinal:part.lastOrdinal,initializedCount:part.initializedSimulationActors,oldSequence:ot.sequence,oldHash:ot.tick_hash,oldThroughWorldMs:ot.through_world_ms,previousScopeId:null,currentSequence:0,currentHash:null,currentThroughWorldMs:start};
 const sign=async(entries,scopeId,patch={})=>{const v={mode:CURRENT_SEGMENT_MODE,scopeId,databaseHash:dbHash,migrationApprovalReceipt:'fixture-new-ddl',approvalReceipt:'fixture-current-owner',...p,baselineWorldVersion:5,baselineWorldMs:start,baselineClockRevision:3,baselineClockWorldMs:start+1000,endWorldMs:start+86400000,issuedRealMs:now-1000,expiresRealMs:now+3600000,simulationOnly:true,authorizesActualActivity:false,historicalGapPolicy:'not-simulated',approvedPartitionCount:entries.length,approvedInitializedCount:entries.reduce((n,e)=>n+e.initializedCount,0),entries,...patch};v.scopeDigest=await currentSegmentScopeDigest(v);v.signatureHex=hex(await crypto.subtle.sign('Ed25519',key.privateKey,currentSegmentSigningBytes(v)));return v};
 const scopeEntries=[entry,...extraParts.map(z=>{const prior=oldRows.find(x=>x.receipt_id===z.receiptId);return {stateId:z.stateId,receiptId:z.receiptId,stateHash:z.stateHash,initializationApprovalId:z.initializationApprovalId,initializationApprovalHash:z.initializationApprovalHash,originDistrict:z.originDistrict,firstOrdinal:z.firstOrdinal,lastOrdinal:z.lastOrdinal,initializedCount:z.initializedSimulationActors,oldSequence:prior.sequence,oldHash:prior.tick_hash,oldThroughWorldMs:prior.through_world_ms,previousScopeId:null,currentSequence:0,currentHash:null,currentThroughWorldMs:start}})].sort((a,b)=>a.firstOrdinal-b.firstOrdinal);const scope=await sign(scopeEntries,'fixture-current-new-epoch'),approval={mode:CURRENT_SEGMENT_MODE,verifiedFormalDatabase:true,scopeDigest:scope.scopeDigest,databaseHash:dbHash,publicKeyHex:pub},physical={verified:true,bindingName:'XILE_DB',databaseHash:dbHash};
 // Measure actual D1 large bind + JSON enumeration using a synthetic 1291
 // entry exact shape. No large scope is inserted without actual full proofs.
 const largeEntries=fullPlan.slice(0,1291).map((x,i)=>({...entry,stateId:hash(['large-state',i]),receiptId:x.receiptId,stateHash:hash(['large-statehash',i]),initializationApprovalHash:x.approvalHash,originDistrict:x.originDistrict,firstOrdinal:x.firstOrdinal,lastOrdinal:x.lastOrdinal,initializedCount:x.count,oldHash:hash(['large-old',i])})).sort((a,b)=>a.firstOrdinal-b.firstOrdinal);
 const large=await sign(largeEntries,'fixture-large-scope'),largeJson=JSON.stringify(large),largeArtifact=renderCurrentModelPrivateModule(largeJson,{...approval,scopeDigest:large.scopeDigest},physical);assert.ok(largeJson.length>700000);
 const bindStart=performance.now();const largeD1=await db.prepare("SELECT length(?1) bytes,json_valid(?1) valid,(SELECT count(*) FROM json_each(?1,'$.entries')) entries").bind(largeJson).first();const bindMs=Math.round(performance.now()-bindStart);assert.equal(largeD1.bytes,largeJson.length);assert.equal(largeD1.valid,1);assert.equal(largeD1.entries,1291);t.diagnostic(JSON.stringify({actualD1LargeJsonBind:largeJson.length,largeArtifactBytes:Buffer.byteLength(largeArtifact.source),largeEntries:largeD1.entries,bindMs}));writeFileSync(join(work,largePrivateFile),largeArtifact.source);
 const actualPrivate=renderCurrentModelPrivateModule(JSON.stringify(scope),approval,physical);writeFileSync(join(work,privateFile),actualPrivate.source);
 const fixtureWorker=`
 import {createCurrentModelSegmentRuntime} from './${runtime}';
 import {scopeJson,deploymentApproval,physicalBindingProof} from './${privateFile}';
 import * as largePrivate from './${largePrivateFile}';
 const pins=${JSON.stringify(p)},pin=Object.freeze(${JSON.stringify(pin)});let fixtureExpired=false,fixtureRace=false,fixtureBadSource=false,fixturePaused=false,fixtureLagged=false,fixtureDb=null,sourceBridgeReads=0;const now=()=>fixtureExpired?${now+3600001}:${now};
 const identityBridgeAuthority=Symbol('fixture-C38'),C={identityBridgeAuthority,async readFormalC38Bridge(){return {bridge:{async readVerifiedManifestSummary(a){if(a!==identityBridgeAuthority)throw Error('wrong synthetic C38 brand');sourceBridgeReads++;if(fixtureBadSource)return null;if(fixtureRace){fixtureRace=false;const w=await readWorld({XILE_DB:fixtureDb});await fixtureDb.prepare('UPDATE society_world SET version=?,body=? WHERE singleton=1').bind(w.version+1,JSON.stringify({format:2,now:w.worldMs+1000})).run()}return {...pins,rangePlanHash:pins.baseRangePlanHash,aliasOnly:true,authorizesEmployment:false,authorizesAssets:false}}}}}};
 const readWorld=async e=>{const r=await e.XILE_DB.prepare("SELECT version,json_extract(body,'$.now') at FROM society_world WHERE singleton=1").first();return {version:r.version,worldMs:r.at}};
 const readClock=async e=>{const w=await readWorld(e);return {protocol:'world63-dual-phase-v1',worldMs:w.worldMs+(fixtureLagged?600000:1000),motionMs:w.worldMs+1000,revision:3,paused:fixturePaused,rate:fixturePaused?0:1.5}};
 const readProcessedClock=async e=>{const w=await readWorld(e);return {ok:true,source:'formal-committed-processed-clock-v1',epochId:pins.epochId,epochAt:pins.epochAt,worldVersion:w.version,processedWorldMs:w.worldMs,authoritativeWorldMs:w.worldMs+(fixtureLagged?600000:1000),clockRevision:3,paused:fixturePaused,readyForActualActivities:!fixturePaused&&!fixtureLagged,lagMs:fixtureLagged?600000:1000,maxActualEventWorldMs:w.worldMs,writes:0,clockWrites:0}};
 const create=a=>createCurrentModelSegmentRuntime({authorize:async r=>r.headers.get('X-Fixture-Owner'),c38:C,readClock,readProcessedClock,initializationDeploymentApproval:pin,privateScopeJson:a.scopeJson,deploymentApproval:a.deploymentApproval,physicalBindingProof:a.physicalBindingProof,now});
 const h=create({scopeJson,deploymentApproval,physicalBindingProof}),largeH=create(largePrivate);
 if(!h||!largeH)throw Error('synthetic verified private artifact rejected');
 export default {async fetch(req,env){fixtureExpired=req.headers.get('X-Fixture-Expired')==='yes';fixtureRace=req.headers.get('X-Fixture-Race')==='yes';fixtureBadSource=req.headers.get('X-Fixture-BadSource')==='yes';fixturePaused=req.headers.get('X-Fixture-Paused')==='yes';fixtureLagged=req.headers.get('X-Fixture-Lagged')==='yes';sourceBridgeReads=0;fixtureDb=env.XILE_DB;const u=new URL(req.url);u.protocol='https:';u.host='xn--fjqs1p.shop';const d=env.XILE_DB,proxy={prepare:s=>d.prepare(s),batch:async ss=>{try{return await d.batch(ss)}catch(e){console.error('isolated D1 batch failure',String(e?.message??e),String(e?.cause?.message??''));throw e}}};const result=await (req.headers.get('X-Fixture-Large')?largeH:h)(new Request(u,req),{...env,XILE_DB:proxy,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_OWNER_UID:'${owner}',...(req.headers.get('X-Fixture-OldScope')?{WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE:'fixture-open'}:{})});const headers=new Headers(result.headers);headers.set('X-Fixture-Bridge-Reads',String(sourceBridgeReads));return new Response(result.body,{status:result.status,headers})}};
 `;
 writeFileSync(workerFile,fixtureWorker);
 await mf.setOptions(options);db=await mf.getD1Database('XILE_DB');
 const origin='https://xn--fjqs1p.shop',route='/api/world/world63/society?feed=formal-national-pop-continuous-activity-national-owner-v1';
 const call=async({method='GET',who=owner,from=origin,body={op:'open'},url=route,old=false,largeScope=false,expired=false,race=false,badSource=false,paused=false,lagged=false,site='same-origin'}={})=>{
 const r=await mf.dispatchFetch('http://localhost'+url,{method,headers:{'X-Fixture-Owner':who,'Origin':from,'X-Xile-Map-Mode':'national-63','Sec-Fetch-Site':site,'Content-Type':'application/json',...(old?{'X-Fixture-OldScope':'yes'}:{}),...(largeScope?{'X-Fixture-Large':'yes'}:{}),...(expired?{'X-Fixture-Expired':'yes'}:{}),...(race?{'X-Fixture-Race':'yes'}:{}),...(badSource?{'X-Fixture-BadSource':'yes'}:{}),...(paused?{'X-Fixture-Paused':'yes'}:{}),...(lagged?{'X-Fixture-Lagged':'yes'}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json(),bridgeReads:Number(r.headers.get('X-Fixture-Bridge-Reads'))}};
 const keep=()=>Promise.all([...domainTables.filter(x=>x!=='society_world'),'world63_pop_activity_tick_v1','world63_pop_activity_approval_v1','world63_pop_activity_queue_slot_v1'].map(s=>all('SELECT * FROM '+s)));
 const pageCall=async(who=owner,site='same-origin')=>mf.dispatchFetch('http://localhost'+route,{headers:{'X-Fixture-Owner':who,'Sec-Fetch-Site':site,Accept:'text/html'}});
 let page=await pageCall('nonowner');assert.equal(page.status,403);assert.match(page.headers.get('Content-Type'),/application\/json/);
 page=await pageCall(owner,'cross-site');assert.equal(page.status,400);assert.match(page.headers.get('Content-Type'),/application\/json/);
 page=await pageCall();assert.equal(page.status,200);assert.match(page.headers.get('Content-Type'),/text\/html/);assert.equal(page.headers.get('Cache-Control'),'private, no-store');assert.match(page.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
 const html=await page.text();assert.match(html,/登记一次当前模型基线/);assert.match(html,/推进当前模型（最多108请求）/);assert.match(html,/id=open disabled/);assert.match(html,/id=advance disabled/);
 const script=html.match(/<script nonce="([^"]+)">([\s\S]+)<\/script>/);assert.ok(script);assert.ok(page.headers.get('Content-Security-Policy').includes("'nonce-"+script[1]+"'"));assert.ok(!html.includes(scope.signatureHex)&&!html.includes(entry.stateHash));
 const vm=await import('node:vm');const controls=Object.fromEntries(['status','out','refresh','open','advance','stop'].map(id=>[id,{disabled:false,textContent:''}]));let posts=[],expiredUI=false,raceUI=false,uiResults=[];
 const fetchUI=async(_url,opt)=>{const q=opt.body?JSON.parse(opt.body):null;if(q)posts.push(q.op);const racing=q?.op==='advance'&&raceUI;if(racing)raceUI=false;const r=q?await call({method:'POST',body:q,expired:expiredUI,race:racing}):await call({expired:expiredUI});uiResults.push({op:q?.op??'status',code:r.body.code,bridgeReads:r.bridgeReads,worldVersion:r.body.worldVersion??null,confirmedNewTicks:r.body.confirmedNewTicks??null});return {ok:r.status>=200&&r.status<300,json:async()=>r.body}};
 vm.runInNewContext(script[2],{document:{getElementById:id=>controls[id]},location:{pathname:'/api/world/world63/society',search:'?feed=formal-national-pop-continuous-activity-national-owner-v1'},fetch:fetchUI,setTimeout,Number,JSON,Promise,Error});
 for(let i=0;controls.refresh.disabled&&i<80;i++)await new Promise(r=>setTimeout(r,25));assert.equal(controls.open.disabled,false);assert.equal(controls.advance.disabled,true);assert.deepEqual(posts,[]);
 // Verify the same real Workerd route is exposed only through the intended buttons.
 // Positive POST and advancement checks below remain exact HTTP controls.
 t.diagnostic('protected owner HTML, same-origin CSP, private payload excluded, initial read-only button state verified in an isolated DOM fixture');
 const before=await keep();assert.equal((await call({who:'nonowner'})).status,403);assert.equal((await call({old:true})).status,404);assert.equal((await call({site:'cross-site'})).status,400);assert.equal((await call({method:'POST',from:'https://unrelated.invalid'})).status,400);assert.equal((await call({method:'POST',body:{op:'open',scope:'forged'}})).status,400);assert.equal((await call({url:route+'&extra=1'})).status,404);
 let v=await call({largeScope:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.approvedPartitions,1291);assert.equal(v.body.scopeOpened,false);assert.equal(v.body.modelCurrentPartitionsWithReceipts,0);
 v=await call({largeScope:true,method:'POST'});assert.equal(v.status,409,JSON.stringify(v));assert.equal((await all('SELECT * FROM world63_pop_current_activity_epoch_v1')).length,0,'unproven large scope must not write');
 v=await call();assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.scopeOpened,false);
 await controls.open.onclick();assert.deepEqual(posts,['open']);assert.equal(controls.open.disabled,true);assert.equal(controls.advance.disabled,false);const openedStatus=JSON.parse(controls.out.textContent);assert.equal(openedStatus.scopeOpened,true);assert.equal(openedStatus.modelCurrentPartitionsWithReceipts,0);assert.equal((await all('SELECT * FROM world63_pop_current_activity_epoch_v1')).length,1);
 // Same browser button on an already opened baseline is disabled and cannot issue a second POST.
 await controls.open.onclick();assert.deepEqual(posts,['open']);
 await controls.advance.onclick();assert.deepEqual(posts,['open','advance']);assert.match(controls.status.textContent,/无自动重试/);assert.equal(controls.advance.disabled,true);
 await controls.refresh.onclick();assert.equal(controls.advance.disabled,false);assert.deepEqual(posts,['open','advance']);
 v=await call({method:'POST'});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.confirmedNewBaselines,0);assert.equal(v.body.confirmedNewTicks,0);
 await setWorld(6,start+3600000);
 v=await call({method:'POST',body:{op:'advance'},race:true});assert.equal(v.status,409,JSON.stringify(v));assert.equal(v.body.code,'current-source-head-changed-before-write');assert.equal(v.body.preWriteHeadChanged,true);assert.equal(v.body.expectedWorldVersion,6);assert.equal(v.body.observedWorldVersion,7);assert.equal(v.body.confirmedNewTicks,0);assert.equal(v.body.confirmedDurableTicks,0);assert.equal(v.bridgeReads,1);assert.equal((await all('SELECT * FROM world63_pop_current_activity_tick_v1')).length,0);
 await setWorld(6,start+3600000);v=await call({method:'POST',body:{op:'advance'},badSource:true});assert.equal(v.status,409,JSON.stringify(v));assert.equal(v.body.code,'initialized-source-unverified');assert.equal(v.body.preWriteHeadChanged,false);assert.equal(v.body.confirmedNewTicks,0);assert.equal(v.bridgeReads,1);assert.equal((await all('SELECT * FROM world63_pop_current_activity_tick_v1')).length,0);
 await controls.refresh.onclick();raceUI=true;const beforeUI=uiResults.length;
 await controls.advance.onclick();const runUI=uiResults.slice(beforeUI);
 assert.deepEqual(runUI.map(x=>[x.op,x.code]),[['advance','current-source-head-changed-before-write'],['status','read-only-model-status'],['advance','current-wave-committed'],['advance','no-positive-current-interval-due']]);
 assert.equal(runUI[0].bridgeReads,1);assert.equal(runUI[1].worldVersion,7);assert.equal(runUI[2].confirmedNewTicks,3);assert.equal(runUI[2].bridgeReads,1,'three exact source partitions require only one original grouped archive check');
 assert.deepEqual(posts,['open','advance','advance','advance','advance']);
 assert.match(controls.status.textContent,/无自动重试/);assert.equal(controls.advance.disabled,true);
 const ticks=await all('SELECT * FROM world63_pop_current_activity_tick_v1');assert.equal(ticks.length,3);assert.ok(ticks.every(x=>x.from_world_ms===start&&x.through_world_ms===start+3601000));assert.equal(ticks.reduce((n,x)=>n+x.active_count,0),1535);
 v=await call();assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.modelCurrentPartitionsWithReceipts,3);assert.equal(v.body.modelActorsAtLastReceipts,1535);
 // Expiry must leave durable evidence readable only, even if current clock is no longer ready.
 v=await call({expired:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.code,'read-only-expired-model-status');assert.equal(v.body.expired,true);assert.equal(v.body.readOnly,true);assert.equal(v.body.modelCurrentPartitionsWithReceipts,3);assert.equal(v.body.modelActorsAtLastReceipts,1535);assert.equal(v.body.scopeOpened,true);
 assert.equal((await call({expired:true,method:'POST'})).status,409);assert.equal((await call({expired:true,method:'POST',body:{op:'advance'}})).status,409);assert.equal((await call({expired:true,largeScope:true})).status,409);
 assert.equal((await call({expired:true,who:'nonowner'})).status,403);
 expiredUI=true;await controls.refresh.onclick();assert.equal(controls.open.disabled,true);assert.equal(controls.advance.disabled,true);assert.match(controls.status.textContent,/授权期限已结束/);await controls.advance.onclick();await controls.open.onclick();assert.deepEqual(posts,['open','advance','advance','advance','advance']);
 assert.equal((await all('SELECT * FROM world63_pop_current_activity_tick_v1')).length,3);assert.equal((await all('SELECT * FROM world63_pop_current_activity_epoch_v1')).length,1);
 assert.deepEqual(await keep(),before);

 // Independent durable renewal after actual original 3-lane ticks. This is
 // synthetic fixture revocation only; no live clock or economy writes on open.
 const priorCurrent=await all('SELECT * FROM world63_pop_current_activity_tick_v1 ORDER BY state_id,sequence');
 await run('INSERT INTO world63_pop_current_activity_revocation_v1 VALUES(?,?,?)',scope.scopeId,'fixture-only-revocation',now+1);
 const renewedWorld=start+3602000;
 await setWorld(8,renewedWorld);
 const renewedEntries=scopeEntries.map(e=>{const tick=priorCurrent.find(x=>x.state_id===e.stateId);assert.ok(tick);return {...e,previousScopeId:scope.scopeId,currentSequence:tick.sequence,currentHash:tick.tick_hash,currentThroughWorldMs:tick.through_world_ms}});
 const renewal=await sign(renewedEntries,'fixture-committed-renewal',{registrationClockPolicy:'committed-head-only',baselineWorldVersion:8,baselineWorldMs:renewedWorld,baselineClockWorldMs:renewedWorld});
 const renewArtifact=renderCurrentModelPrivateModule(JSON.stringify(renewal),{...approval,scopeDigest:renewal.scopeDigest},physical);
 writeFileSync(join(work,privateFile),renewArtifact.source);
 writeFileSync(workerFile,fixtureWorker+'\n// synthetic committed-only renewal runtime\n');
 await mf.setOptions(options);db=await mf.getD1Database('XILE_DB');
 v=await call({paused:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.registrationReady,true);assert.equal(v.body.activityReady,false);assert.equal(v.body.scopeOpened,false);
 v=await call({lagged:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.registrationReady,true);assert.equal(v.body.activityReady,false);
 const frozenPage=await mf.dispatchFetch('http://localhost'+route,{headers:{'X-Fixture-Owner':owner,'Sec-Fetch-Site':'same-origin','X-Fixture-Paused':'yes',Accept:'text/html'}});assert.equal(frozenPage.status,200);assert.match(await frozenPage.text(),/活动推进暂停/);
 v=await call({method:'POST',paused:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.confirmedNewBaselines,1);assert.equal(v.body.confirmedNewTicks,0);
 assert.equal((await all('SELECT * FROM world63_pop_current_activity_epoch_v1')).length,2);
 assert.deepEqual(await all('SELECT * FROM world63_pop_current_activity_tick_v1 ORDER BY state_id,sequence'),priorCurrent);
 v=await call({paused:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.scopeOpened,true);assert.equal(v.body.modelCurrentPartitionsWithReceipts,3);assert.equal(v.body.modelActorsAtLastReceipts,1535);
 for(const flags of [{paused:true},{lagged:true}]){v=await call({method:'POST',body:{op:'advance'},...flags});assert.equal(v.status,409,JSON.stringify(v))}
 assert.deepEqual(await all('SELECT * FROM world63_pop_current_activity_tick_v1 ORDER BY state_id,sequence'),priorCurrent);
 await setWorld(9,renewedWorld+60000);
 v=await call({method:'POST',body:{op:'advance'}});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.confirmedNewTicks,3);
 const afterRenewal=await all('SELECT * FROM world63_pop_current_activity_tick_v1 WHERE activity_approval_id=?',renewal.scopeId);assert.equal(afterRenewal.length,3);
 assert.ok(afterRenewal.every(x=>x.sequence===2&&x.from_world_ms===start+3601000&&x.through_world_ms===renewedWorld+60000));
 assert.deepEqual(await all('SELECT * FROM world63_pop_current_activity_tick_v1 WHERE activity_approval_id=? ORDER BY state_id,sequence',scope.scopeId),priorCurrent);
 assert.deepEqual(await keep(),before);
 t.diagnostic(JSON.stringify({isolatedActualWorkerdD1:true,committedOnlyRenewal:true,retainedOldCurrentTicks:3,newTicksOnRegistration:0,pausedAndLaggedRead200:true,pausedAndLaggedAdvance409:true,resumedCurrentTicks:3,originalOldHistoryUnchanged:true,productionWrites:0}));


 // Isolated durable snapshot regression: production already proved the large
 // real scope was committed; seed only synthetic immutable snapshot rows here.
 // These are not claimed to have passed full 1291-partition admission guards.
 const entryKeys=['stateId','receiptId','stateHash','initializationApprovalId','initializationApprovalHash','originDistrict','firstOrdinal','lastOrdinal','initializedCount','oldSequence','oldHash','oldThroughWorldMs','previousScopeId','currentSequence','currentHash','currentThroughWorldMs'];
 const fieldKeys=['mode','scopeId','databaseHash','migrationApprovalReceipt','approvalReceipt','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','baselineWorldVersion','baselineWorldMs','baselineClockRevision','baselineClockWorldMs','endWorldMs','issuedRealMs','expiresRealMs','simulationOnly','authorizesActualActivity','historicalGapPolicy','approvedPartitionCount','approvedInitializedCount','entries','registrationClockPolicy','scopeDigest','signatureHex'];
 const largeRenewEntries=largeEntries.map((e,i)=>({...e,previousScopeId:'fixture-prior-current-renewal-with-exact-durable-cursors',currentSequence:1,currentHash:hash(['prior-current-tick',i]),currentThroughWorldMs:renewedWorld}));
 const fixtureAt=renewedWorld+60000;
 const bigScope=await sign(largeRenewEntries,'fixture-big-durable-read',{registrationClockPolicy:'committed-head-only',baselineWorldVersion:9,baselineWorldMs:fixtureAt,baselineClockWorldMs:fixtureAt});
 const badBig=await sign(largeRenewEntries,'fixture-big-tampered-durable-read',{registrationClockPolicy:'committed-head-only',baselineWorldVersion:9,baselineWorldMs:fixtureAt,baselineClockWorldMs:fixtureAt});
 const canonical=s=>JSON.stringify(Object.fromEntries(fieldKeys.map(k=>[k,k==='entries'?s.entries.map(e=>Object.fromEntries(entryKeys.map(j=>[j,e[j]]))):s[k]])));
 const bigJson=canonical(bigScope),badJson=canonical(badBig)+' ';assert.ok(Buffer.byteLength(bigJson)>1048576);assert.ok(Buffer.byteLength(badJson)>1048576);
 const originalGuard=split('world63-pop-current-activity-epoch-candidate.sql').find(q=>q.startsWith('CREATE TRIGGER world63_pop_current_epoch_guard_v1 '));assert.ok(originalGuard);
 // A preexisting snapshot is fixture input; the exact original gate is
 // immediately restored before protected GET/no-resubmit checks.
 await run('DROP TRIGGER world63_pop_current_epoch_guard_v1');
 const snapshotSQL='INSERT INTO world63_pop_current_activity_epoch_v1(scope_id,scope_digest,scope_json,signature_hex,epoch_id,epoch_at,manifest_id,source_identity_root,allocation_hash,base_range_plan_hash,append_tranche_id,baseline_world_version,baseline_world_ms,baseline_clock_revision,baseline_clock_world_ms,end_world_ms,issued_real_ms,expires_real_ms,opened_real_ms,approved_partition_count,approved_initialized_count) VALUES('+Array(21).fill('?').join(',')+')';
 const insertSnapshot=async(s,json)=>run(snapshotSQL,s.scopeId,s.scopeDigest,json,s.signatureHex,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,s.baselineWorldVersion,s.baselineWorldMs,s.baselineClockRevision,s.baselineClockWorldMs,s.endWorldMs,s.issuedRealMs,s.expiresRealMs,now,s.approvedPartitionCount,s.approvedInitializedCount);
 await insertSnapshot(bigScope,bigJson);await insertSnapshot(badBig,badJson);await run(originalGuard);
 const installPrivate=async(s,label)=>{const artifact=renderCurrentModelPrivateModule(JSON.stringify(s),{...approval,scopeDigest:s.scopeDigest},physical);writeFileSync(join(work,largePrivateFile),artifact.source);writeFileSync(workerFile,fixtureWorker+'\n// '+label+'\n');await mf.setOptions(options);db=await mf.getD1Database('XILE_DB')};
 const countBaselines=async()=>Number((await db.prepare('SELECT count(*) n FROM world63_pop_current_activity_epoch_v1').first()).n);
 const countTicks=async()=>Number((await db.prepare('SELECT count(*) n FROM world63_pop_current_activity_tick_v1').first()).n);
 const beforeLargeCount=await countBaselines(),beforeLargeTicks=await countTicks();
 await installPrivate(bigScope,'positive large durable snapshot');
 v=await call({largeScope:true,paused:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.scopeOpened,true);assert.equal(v.body.approvedPartitions,1291);assert.equal(v.body.activityReady,false);
 v=await call({largeScope:true,method:'POST',paused:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.code,'baseline-already-durable-no-resubmit');assert.equal(v.body.confirmedNewBaselines,0);assert.equal(v.body.confirmedNewTicks,0);
 v=await call({largeScope:true,expired:true});assert.equal(v.status,200,JSON.stringify(v));assert.equal(v.body.scopeOpened,true);assert.equal(v.body.readOnly,true);
 assert.equal(await countBaselines(),beforeLargeCount);assert.equal(await countTicks(),beforeLargeTicks);
 await installPrivate(badBig,'negative large snapshot canonical mismatch');
 v=await call({largeScope:true,paused:true});assert.equal(v.status,409,JSON.stringify(v));assert.equal(v.body.code,'baseline-collision');
 v=await call({largeScope:true,method:'POST',paused:true});assert.equal(v.status,409,JSON.stringify(v));assert.equal(v.body.code,'baseline-collision');
 assert.equal(await countBaselines(),beforeLargeCount);assert.equal(await countTicks(),beforeLargeTicks);
 t.diagnostic(JSON.stringify({isolatedActualWorkerdD1:true,largeExactDurableRead:true,canonicalScopeBytes:Buffer.byteLength(bigJson),largeTamperedBytes:Buffer.byteLength(badJson),durableGet200:true,expiredGet200:true,alreadyDurableNoResubmit:true,tamperedGet409:true,baselineCountUnchanged:true,currentTickCountUnchanged:true,productionWrites:0}));

 t.diagnostic(JSON.stringify({packedSHA:pack.sha256,ddlObjects:ddlCount,largeFixtureScopeBytes:largeJson.length,largePrivateArtifactBytes:Buffer.byteLength(largeArtifact.source),largeBindMs:bindMs,largeJSONEntries:largeD1.entries,actualWorkerdD1:true,actualPackedOriginalAuthority:true,syntheticSource:true,actualPersistedModelTicks:3,initializedActors:1535,groupedOriginalBridgeReads:1,preWriteHeadChangeDistinguished:true,oldTicksUnchanged:true,historicalGapModeledPersonMs:0,productionWrites:0}));
});
