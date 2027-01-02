import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from '../../society/world63-pop-initial-simulation-state.mjs';
import {buildCompactIdentityReviewCommitment,formalCompactIdentityReviewAuthority,compactIdentityReviewCampaignHash} from '../../society/world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from '../../society/world63-pop-compact-simulation-admission.mjs';
import {generatedFormalCidProposal} from '../../society/world63-pop-formal-durable.mjs';
import {populationIndexInfo} from '../../society/world63-pop-generated-index.mjs';
import {DatabaseSync} from 'node:sqlite';
import {createCurrentCompactModelProjection,currentProjectionAuthority} from './current-model-projection.mjs';
import {modelDailyActivity,formalPopulationActivityApprovalHash,ACTIVITY_POLICY} from '../../society/world63-pop-national-daily-activity.mjs';
import {performance} from 'node:perf_hooks';
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const rangeHash='f'.repeat(64),worldVersion=3,worldMs=p.epochAt+99999;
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

test('actual SQLite original initializer, bounded present intent, old claims, revocations and no writes',async t=>{
 const native=new DatabaseSync(':memory:');t.after(()=>native.close());
 for(const q of defs)native.exec(q);
 const ddl=f=>native.exec(readFileSync(new URL('../../society/'+f,import.meta.url),'utf8'));
 const run=async(s,...a)=>native.prepare(s).run(...a),all=async(s,...a)=>native.prepare(s).all(...a).map(v=>({...v}));
 let readOnly=false, beforeBatch=null;
 const db={prepare(s){let args=[];return {bind(...a){args=a;return this},first:async()=>native.prepare(s).get(...args),all:async()=>({results:native.prepare(s).all(...args)}),run:async()=>{assert.equal(readOnly,false,'projection may not write');const {changes}=native.prepare(s).run(...args);return {success:true,meta:{changes}}}}},async batch(stmts){if(beforeBatch){const cb=beforeBatch;beforeBatch=null;cb()}native.exec('BEGIN');try{const rows=[];for(const x of stmts)rows.push(await (/^\s*(?:SELECT|WITH)\b/i.test(x.sql??'')?x.all():x.run()));native.exec('COMMIT');return rows}catch(e){native.exec('ROLLBACK');throw e}}};
 // Classify batches from actual prepared SQL; preserve atomic native SQLite.
 const prepare=db.prepare;db.prepare=function(s){return {...prepare.call(this,s),sql:s}};

 await run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs}));
 await run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",p.epochId,p.epochAt);
 await run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?)',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 await run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?)',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:p.sourceIdentityRoot}));
 await run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?)',p.appendTrancheId,p.epochId,p.epochAt,rangeHash,p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000);
 await run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,2)','synthetic-authority',p.appendTrancheId);
 await run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,2)',p.appendTrancheId,p.epochId,p.epochAt,'synthetic-authority');
 const ds=populationIndexInfo().districts.filter(v=>v.ordinalLast-v.ordinalFirst>9000).slice(0,24);assert.equal(ds.length,24);
 await db.batch(ds.map(v=>db.prepare('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?)').bind(p.appendTrancheId,v.district,v.ordinalFirst,v.ordinalLast)));
 ddl('world63-pop-compact-identity-review-candidate.sql');ddl('world63-pop-compact-simulation-admission-candidate.sql');
 await run("INSERT INTO society_pop_members(cid) VALUES('fixture-existing')");await run("INSERT INTO world63_c38_alias_index VALUES('fixture-existing')");await run("INSERT INTO society_pop_events VALUES('fixture-event')");await run("INSERT INTO society_entities VALUES('npcs','fixture-entity')");await run("INSERT INTO users VALUES('fixture-user')");
 const domainTables=['society_world','society_receipts','society_pop_members','world63_c38_alias_index','society_pop_events','society_entities','users','society_npc_economic_principals','society_gameplay_housing','society_gameplay_assets'];
 const original=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 let now=1000000,groupReads=0,bridgeReads=0,activeGroups=0,maxActive=0;const opaque=new WeakMap(),formalPopIdentityBatchAuthority=Symbol('synthetic-group-proof'),identityBridgeAuthority=Symbol('synthetic-archive-proof');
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
 const d=ds[0],q={...p,worldVersion,worldMs,originDistrict:d.district,firstOrdinal:d.ordinalFirst+1024,count:512},campaignId='fixture-direct-review',approvalId='fixture-direct-admit',approvalReceipt='fixture-direct-approved',lastOrdinal=q.firstOrdinal+q.count-1;
 const sourceValue=await makeSource(q),proof=await buildCompactIdentityReviewCommitment(C,sourceValue,q,formalCompactIdentityReviewAuthority);assert.ok(proof);
 const c={...q,campaignId,firstOrdinal:q.firstOrdinal,lastOrdinal,approvalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
 const a={...c,campaignHash,approvalId,approvalReceipt:'fixture-direct-admission'},approvalHash=await compactSimulationAdmissionApprovalHash(a);
 assert.ok(campaignHash&&approvalHash);
 await run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',campaignId,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,approvalReceipt,campaignHash);
 await run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',approvalId,campaignId,campaignHash,q.originDistrict,q.firstOrdinal,lastOrdinal,a.approvalReceipt,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,approvalHash);
 await run('INSERT INTO world63_pop_compact_identity_review_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',proof.receiptId,campaignId,campaignHash,proof.scopeHash,p.epochId,p.epochAt,p.manifestId,p.sourceIdentityRoot,p.allocationHash,p.baseRangePlanHash,p.appendTrancheId,q.originDistrict,q.firstOrdinal,lastOrdinal,q.count,proof.reviewedBitmap,worldVersion,worldMs,proof.sourceBatchReceipt,proof.merkleRoot);
 await run('INSERT INTO world63_pop_simulation_admission_v1 VALUES(?,?,?,?,?)',proof.receiptId,approvalId,approvalHash,worldVersion,worldMs);
 const receipts=await all('SELECT * FROM world63_pop_compact_identity_review_v1 ORDER BY first_ordinal');
 alreadyMaterialized=receipts[0].first_ordinal;const existingCid=await generatedFormalCidProposal({...p,ordinal:alreadyMaterialized});
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',existingCid,p.epochId,p.epochAt,alreadyMaterialized,1,2,'9'.repeat(64),'generated-npc');
 const before=await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s)));
 ddl('world63-pop-initial-simulation-state-candidate.sql');
 const approvals=new Map();for(const r of receipts){const a={initializationApprovalId:'fixture-init',receiptId:r.receipt_id,approvalReceipt:'fixture-only-exact-init',policyId:initialSimulationPolicyId,targetKind:'explicit-approved-national-range',selectionBitmapHex:'ff'.repeat(64),selectedCount:512};a.approvalHash=await formalInitializationApprovalHash(a);approvals.set(r.receipt_id,{verified:true,...a})}
 await db.batch(receipts.map(r=>{const a=approvals.get(r.receipt_id);return db.prepare('INSERT INTO world63_pop_initial_simulation_approval_v1 VALUES(?,?,?,?,?,?,?,?)').bind(a.initializationApprovalId,a.receiptId,a.approvalReceipt,a.policyId,a.targetKind,new Uint8Array(64).fill(255),a.selectedCount,a.approvalHash)}));
 const state=createFormalPopulationStateInitializer({c38:C,readApprovedInitializationScope:async(_e,q)=>approvals.get(q.receiptId)}),que=r=>({...p,receiptId:r.receipt_id,initializationApprovalId:'fixture-init'});
 assert.equal((await state.initialize(e,que(receipts[0]),Symbol())).ok,false);
 assert.equal((await state.initialize(e,{...que(receipts[0]),initializationApprovalId:'forged'},formalPopulationStateAuthority)).ok,false);
 const starting=performance.now();let initialized=0,reserved=0;
 for(let i=0;i<receipts.length;i+=4){const v=await Promise.all(receipts.slice(i,i+4).map(r=>state.initialize(e,que(r),formalPopulationStateAuthority)));for(const a of v){assert.equal(a.ok,true,JSON.stringify(a));initialized+=a.newInitializedSimulationActors;reserved+=a.canonicalOverlayReserved}}
 assert.equal(initialized,511);assert.equal(reserved,1);
 const replay=await state.initialize(e,que(receipts[0]),formalPopulationStateAuthority);assert.equal(replay.ok,true,JSON.stringify(replay));assert.equal(replay.newInitializedSimulationActors,0);
 assert.deepEqual(await all('SELECT count(*) n,sum(initialized_count) nActors,sum(reserved_count) nReserved FROM world63_pop_initial_simulation_partition_v1'),[{n:1,nActors:511,nReserved:1}]);
 const part=await state.readInitializedPartition(e,que(receipts[0]),formalPopulationStateAuthority);assert.ok(part, 'trusted state partition read');assert.deepEqual(part.currentOverlayOrdinals,[alreadyMaterialized]);assert.equal(part.activeSimulatedActors,511);
 const ordinal=alreadyMaterialized+1,person=await state.readState(e,{...p,ordinal},formalPopulationStateAuthority);assert.ok(person);assert.equal(person.cid,await generatedFormalCidProposal({...p,ordinal}));assert.equal(person.allowActivityPlanning,true);assert.equal(person.simulationState.age,null);assert.equal(person.simulationState.actualEmployment,null);assert.equal(person.simulationState.household.actualHome,null);
 assert.deepEqual(await Promise.all(domainTables.map(s=>all('SELECT * FROM '+s))),before);

 ddl('world63-pop-national-daily-activity-candidate.sql');
 // Minimal existing official queue-slot key/status read schema for this isolated test.
 native.exec("CREATE TABLE world63_pop_activity_queue_slot_v1(job_id TEXT,state_id TEXT,receipt_id TEXT,status TEXT CHECK(status IN ('ready','claimed','complete')),PRIMARY KEY(job_id,state_id))");
 const current=worldMs+3*86400000;await run('UPDATE society_world SET version=4,body=?',JSON.stringify({format:2,now:current}));
 const fresh=()=>({ok:true,source:'formal-committed-processed-clock-v1',epochId:p.epochId,epochAt:p.epochAt,worldVersion:4,processedWorldMs:current,authoritativeWorldMs:current+100,lagMs:100,clockRevision:20,paused:false,maxActualEventWorldMs:current,readyForActualActivities:true,writes:0,clockWrites:0});
 let clocks=0,clockMode='live';
 const read=createCurrentCompactModelProjection({stateInitializer:state,now:()=>now,readProcessedClock:async()=>{clocks++;const c=fresh();if(clockMode==='stale'){c.authoritativeWorldMs=current+900000;c.lagMs=900000;c.readyForActualActivities=false;}if(clockMode==='paused')c.paused=true;if(clockMode==='race'&&clocks%2===0)c.clockRevision++;return c}});
 const ref={...p,receiptId:receipts[0].receipt_id},call=(refs=[ref],authority=currentProjectionAuthority)=>read(e,refs,authority);
 const snapshot=()=>Promise.all([...domainTables,'world63_pop_initial_simulation_partition_v1','world63_pop_activity_tick_v1','world63_pop_activity_approval_v1','world63_pop_activity_queue_slot_v1'].map(s=>all('SELECT * FROM '+s)));
 const initial=await snapshot();readOnly=true;
 assert.equal((await call([ref],Symbol())).code,'invalid-internal-scope');
 assert.equal((await call([{...ref,receiptId:'z'.repeat(64)}])).code,'invalid-internal-scope');
 assert.equal((await call([ref,ref])).code,'invalid-internal-scope');
 let v=await call();assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.eligibleModelPeople,511);assert.equal(v.initializedPeopleInScope,511);assert.equal(v.asOfWorldMs,current);assert.equal(v.currentToAuthorityClock,true);assert.equal(v.writes,0);assert.equal(v.formalPresence,false);assert.equal(v.currentActivityPersisted,false);assert.equal(v.historicalWindowComputed,false);assert.equal(v.actualAttendanceAdded,0);assert.ok(v.cohortCount<=16);
 const naive={};for(let i=0;i<part.count;i++)if((part.initializedBitmap[i>>3]&(1<<(i%8)))!==0){const m=modelDailyActivity(part.firstOrdinal+i,(part.adultBitmap[i>>3]&(1<<(i%8)))!==0,part.sourceObservedWorldMs,current);naive[m.modelIntent]=(naive[m.modelIntent]??0)+1;}
 for(const [k,n] of Object.entries(v.modelIntentCounts))assert.equal(n,naive[k]??0);
 assert.deepEqual(await snapshot(),initial);assert.equal(JSON.stringify(v).includes(existingCid),false);assert.equal(JSON.stringify(v).includes(ref.receiptId),false);
 clockMode='stale';v=await call();assert.equal(v.ok,true);assert.equal(v.currentToAuthorityClock,false);assert.equal(v.asOfWorldMs,current);
 clockMode='paused';assert.equal((await call()).code,'clock-unverified-or-paused');
 clockMode='race';clocks=0;assert.equal((await call()).code,'current-head-changed');clockMode='live';
 // Older claims remain unresolved even if no longer actively approved.
 await run('INSERT INTO world63_pop_activity_queue_slot_v1 VALUES(?,?,?,?)','expired-job',part.stateId,ref.receiptId,'claimed');
 const claimedBefore=await snapshot();v=await call();assert.equal(v.ok,true);assert.equal(v.eligibleModelPeople,0);assert.equal(v.excludedUnresolvedPartitions,1);assert.equal(v.excludedModelPeople,511);assert.deepEqual(await snapshot(),claimedBefore);
 await run("UPDATE world63_pop_activity_queue_slot_v1 SET status='complete'");
 // Active historical owner remains exclusive even without unresolved claims.
 const old={activityApprovalId:'fixture-old-active',initializationApprovalId:'fixture-init',approvalReceipt:'fixture-active-only',policyId:ACTIVITY_POLICY,...p,originDistrict:part.originDistrict,firstOrdinal:part.firstOrdinal,lastOrdinal:part.lastOrdinal,startWorldMs:worldMs,endWorldMs:current,issuedRealMs:now-1000,expiresRealMs:now+3600000};
 const oldHash=await formalPopulationActivityApprovalHash(old);
 await run('INSERT INTO world63_pop_activity_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',old.activityApprovalId,old.initializationApprovalId,old.approvalReceipt,old.policyId,...Object.values(p),old.originDistrict,old.firstOrdinal,old.lastOrdinal,old.startWorldMs,old.endWorldMs,old.issuedRealMs,old.expiresRealMs,oldHash);
 v=await call();assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.eligibleModelPeople,0);assert.equal(v.excludedActiveOwnerPartitions,1);
 now+=3600001;v=await call();assert.equal(v.ok,true);assert.equal(v.eligibleModelPeople,511);
 // Current overlay changes are excluded rather than double-counted.
 const nextOrdinal=part.firstOrdinal+1,nextCid=await generatedFormalCidProposal({...p,ordinal:nextOrdinal});await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)',nextCid,p.epochId,p.epochAt,nextOrdinal,1,1,'8'.repeat(64),'generated-npc');
 v=await call();assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.eligibleModelPeople,510);assert.equal(v.canonicalOverlayExcluded,1);
 // Revoke between genuine initializer proof and final source fence.
 const race=createCurrentCompactModelProjection({stateInitializer:{readInitializedPartition:async(...args)=>{const p=await state.readInitializedPartition(...args);beforeBatch=()=>native.prepare('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)').run('fixture-init','fixture-revoked',999);return p;}},now:()=>now,readProcessedClock:async()=>fresh()});
 assert.equal((await race(e,[ref],currentProjectionAuthority)).code,'source-fence-changed');
 assert.equal((await call()).code,'initialized-source-unverified');
 assert.equal(native.prepare('SELECT count(*) n FROM world63_pop_activity_tick_v1').get().n,0);
 t.diagnostic('original C38/state proof + SQLite; 511 current synthetic model actors, 510 with dynamic overlay; stale/paused/clock race/claim/revoked all separated; zero activity ticks and no projection writes');
});
