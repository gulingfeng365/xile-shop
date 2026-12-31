import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createCompactIndividualProvenance as create,compactIndividualProvenanceAuthority as A} from './world63-pop-compact-individual-provenance.mjs';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {createFormalPopIdentityBatchReader,formalPopIdentityBatchAuthority} from './world63-formal-pop-identity-batch.mjs';
import {ageFromC38Birth} from './world63-c38-origin-identity-read.mjs';
import {compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {createCompactSimulationAdmission,compactSimulationAdmissionAuthority,compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash,ACTIVITY_POLICY} from './world63-pop-national-daily-activity.mjs';
const p={epochId:'national-initial-world.formal.v2',epochAt:1111111110000,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),
 allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const rangeHash='f'.repeat(64),bitmapRoot='9'.repeat(64),initialVersion=3,initialMs=p.epochAt+60000,nextMs=initialMs+3600000,cutoff=p.epochAt,realNow=Date.now();
const j=JSON.stringify,H=x=>createHash('sha256').update(x).digest('hex'),birth=Date.UTC(1975,0,1);
const ds=populationIndexInfo().districts.slice(0,2);
const schema=`
CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,plan_hash TEXT,generated_count INTEGER,linked_old_count INTEGER,world_version INTEGER);
CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,range_plan_hash TEXT,allocation_hash TEXT,district_ranges_hash TEXT,manifest_json TEXT);
CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY);
CREATE TABLE society_pop_append_tranche_scope(tranche_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,old_range_hash TEXT,c38_manifest_id TEXT,old_allocation_hash TEXT,old_range_plan_hash TEXT,scope_kind TEXT,selected_count INTEGER,total_admitted INTEGER,bitmap_root TEXT);
CREATE TABLE society_pop_append_tranche_approvals(approval_id TEXT PRIMARY KEY,tranche_id TEXT,expected_world_version INTEGER);
CREATE TABLE society_pop_append_tranche_activations(tranche_id TEXT,epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,world_version INTEGER,activation_id TEXT);
CREATE TABLE society_pop_append_tranche_revocations(approval_id TEXT PRIMARY KEY,tranche_id TEXT);
CREATE TABLE society_pop_append_tranche_shards(tranche_id TEXT,origin_district TEXT,ordinal_first INTEGER,ordinal_last INTEGER,selected_count INTEGER,bitmap_blob BLOB,PRIMARY KEY(tranche_id,origin_district));
CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT UNIQUE,generation INTEGER,source_kind TEXT,source_revision INTEGER,source_key TEXT,population_ref TEXT,revision INTEGER,state_hash TEXT,current_json TEXT,last_world_ms INTEGER,last_request TEXT,world_version INTEGER,PRIMARY KEY(epoch_id,epoch_at,ordinal));
CREATE TABLE world63_c38_alias_index(manifest_id TEXT,source_pn TEXT UNIQUE,source_ordinal INTEGER UNIQUE,formal_cid TEXT UNIQUE,formal_ordinal INTEGER UNIQUE,generation INTEGER,origin_district TEXT);
CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,request_id TEXT,revision INTEGER,next_state_hash TEXT,world_ms INTEGER);
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id));
CREATE TABLE society_pop_legacy_identity(epoch_id TEXT,epoch_at INTEGER,source_key TEXT,cid TEXT PRIMARY KEY,generation INTEGER);
CREATE VIEW society_pop_legacy_current AS SELECT * FROM society_pop_legacy_identity;
CREATE TABLE users(id TEXT PRIMARY KEY);
`;
const ddl=['world63-pop-compact-identity-review-candidate.sql','world63-pop-compact-simulation-admission-candidate.sql',
 'world63-pop-initial-simulation-state-candidate.sql','world63-pop-national-daily-activity-candidate.sql'];
const pn=n=>'PN'+String(n).padStart(9,'0');
async function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec(schema);
 const run=(s,...a)=>sql.prepare(s).run(...a),head=()=>sql.prepare('SELECT version,body FROM society_world').get();
 // D1-shaped API backed by real Node SQLite: transaction per batch; proof
 // tables and guards below are the exact existing Git candidate DDL.
 let reads=0,writes=0,writeAllowed=true;
 const db={prepare(s){let args=[];const stmt=sql.prepare(s);function call(mode){if(/^\s*(?:SELECT|WITH)\b/i.test(s)){reads++;return mode==='first'?stmt.get(...args):{results:stmt.all(...args),success:true};}
   if(!writeAllowed)throw Error('resolver write forbidden');writes++;const r=stmt.run(...args);return {success:true,meta:{changes:Number(r.changes)}};}
  const o={bind(...a){args=a;return o},first:async()=>call('first'),all:async()=>call('all'),run:async()=>call('run'),_batch:()=>call(/^\s*(?:SELECT|WITH)\b/i.test(s)?'all':'run')};return o},
  async batch(ss){sql.exec('BEGIN');try{const out=ss.map(s=>s._batch());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 const env={XILE_DB:db};
 run('INSERT INTO society_world VALUES(1,?,?)',initialVersion,j({format:2,now:initialMs}));
 run("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",p.epochId,p.epochAt);
 run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?)',p.epochId,p.epochAt,p.baseRangePlanHash,600000,0,2);
 run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?)',p.manifestId,p.epochId,p.epochAt,p.baseRangePlanHash,p.allocationHash,rangeHash,j({sourceIdentityRoot:p.sourceIdentityRoot}));
 run('INSERT INTO society_pop_append_tranche_scope VALUES(?,?,?,?,?,?,?,?,?,?,?)',p.appendTrancheId,p.epochId,p.epochAt,rangeHash,p.manifestId,p.allocationHash,p.baseRangePlanHash,'all-complement',24400000,25000000,bitmapRoot);
 run('INSERT INTO society_pop_append_tranche_approvals VALUES(?,?,2)','fixture-append-approval',p.appendTrancheId);
 run('INSERT INTO society_pop_append_tranche_activations VALUES(?,?,?,?,2,?)',p.appendTrancheId,p.epochId,p.epochAt,'fixture-append-approval','fixture-activation');
 for(const d of ds){const n=d.population,bitmap=new Uint8Array(Math.ceil(n/8)).fill(255);if(n%8)bitmap[bitmap.length-1]=(1<<(n%8))-1;
  bitmap[0]&=~7;run('INSERT INTO society_pop_append_tranche_shards VALUES(?,?,?,?,?,?)',p.appendTrancheId,d.district,d.ordinalFirst,d.ordinalLast,n-3,bitmap);}
 for(const f of ddl)sql.exec(readFileSync(new URL('./'+f,import.meta.url),'utf8'));
 let archiveRevoked=false,unknownSource=false,moveDuringSource=false;
 // Synthetic archive/verified manifest dependency (no C38 production data).
 // The actual canonical batch reader recomputes stable CID and checks real
 // SQLite range bitmap, current alias/member collisions and issued receipt.
 function mapOrdinal(n){const d=ds.find(x=>n>=x.ordinalFirst&&n<=x.ordinalLast);return d?{formalOrdinal:n,sourceOrdinal:n,originDistrict:d.district,admitted:n-d.ordinalFirst<3}:null}
 const reader=createFormalPopIdentityBatchReader({async resolveVerifiedContext(_env,q){
  const d=ds.find(x=>x.district===q.originDistrict);if(!d||archiveRevoked)return null;
  return {verified:true,manifestId:p.manifestId,baseRangePlanHash:p.baseRangePlanHash,allocationHash:p.allocationHash,districtRangesHash:rangeHash,sourceIdentityRoot:p.sourceIdentityRoot,
   sourceCutoffWorldMs:cutoff,firstRangeDistrictCount:3,clockWorldMs:JSON.parse(head().body).now,
   fromFormal:mapOrdinal,fromSource:mapOrdinal,async readSourceBatch(ordinals,worldMs){
    if(unknownSource)return null;
    if(moveDuringSource){moveDuringSource=false;run("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',json_extract(body,'$.now')+1)");}
    const age=ageFromC38Birth(birth,worldMs);
    return ordinals.map(n=>({ordinal:n,worldMs,total:25000000,schema:'c38-census-1',uid:pn(n),profile:{cid:pn(n),sourceIndex:n-1,birthMs:birth,age,adult:age>=18}}));},
   async readCurrentClock(){return {paused:false,worldMs:JSON.parse(head().body).now}},async recheckVerifiedSource(){return !archiveRevoked}};
 }});
 const identityBridgeAuthority=Symbol('isolated trusted synthetic manifest');
 const C={identityBridgeAuthority,formalPopIdentityBatchAuthority,readFormalPopIdentityBatch:reader,verifyFormalPopIdentityBatchReceipt:reader.verify,
 async readFormalC38Bridge(){if(archiveRevoked)return null;return {bridge:{async readVerifiedManifestSummary(a){return a===identityBridgeAuthority?{...p,rangePlanHash:p.baseRangePlanHash,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false}:null}}}}};
 // One existing explicit (verified canonical sparse member + alias) before
 // initialization, to verify its partition reserves rather than duplicates it.
 const explicit=ds[0].ordinalFirst,cid=await generatedFormalCidProposal({...p,ordinal:explicit}),pop=resolveGeneratedPopulation(explicit,p).populationReference;
 const active=j({lifeState:'active'}),sh=H(active);
 run('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?,?)',p.manifestId,pn(explicit),explicit,cid,explicit,1,ds[0].district);
 run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',p.epochId,p.epochAt,explicit,cid,1,'generated-npc',0,pop,pop,2,sh,active,initialMs,'fixture-life',initialVersion);
 run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?)',p.epochId,p.epochAt,explicit,'fixture-life',2,sh,initialMs);
 const campaigns=new Map(),approvals=new Map();
 for(const d of ds){const r={...p,campaignId:'fixture-review',originDistrict:d.district,firstOrdinal:d.ordinalFirst,lastOrdinal:d.ordinalFirst+3,approvalReceipt:'fixture-review-only'};
  r.campaignHash=await compactIdentityReviewCampaignHash(r);campaigns.set(d.district,{...r,verified:true});
  run('INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',r.campaignId,...Object.values(p),r.originDistrict,r.firstOrdinal,r.lastOrdinal,r.approvalReceipt,r.campaignHash);
  const a={...r,approvalId:'fixture-admission',approvalReceipt:'fixture-admit-only'};a.approvalHash=await compactSimulationAdmissionApprovalHash(a);approvals.set(d.district,{...a,verified:true});
  run('INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',a.approvalId,a.campaignId,a.campaignHash,a.originDistrict,a.firstOrdinal,a.lastOrdinal,a.approvalReceipt,...Object.values(p),a.approvalHash);
 }
 const admission=createCompactSimulationAdmission({c38:C,readApprovedReviewScope:async(_env,q)=>campaigns.get(q.originDistrict),
  readApprovedSimulationScope:async(_env,q)=>approvals.get(q.originDistrict)}),receiptIds=new Map();
 for(const d of ds){const a=await admission.admit(env,{...p,approvalId:'fixture-admission',campaignId:'fixture-review',
   originDistrict:d.district,firstOrdinal:d.ordinalFirst,count:4,worldVersion:initialVersion,worldMs:initialMs},compactSimulationAdmissionAuthority);
  assert.equal(a.ok,true,JSON.stringify(a));receiptIds.set(d.district,a.receiptId);}
 const initApprovals=new Map();
 for(const id of receiptIds.values()){const a={initializationApprovalId:'fixture-init',receiptId:id,approvalReceipt:'fixture-init-only',
  policyId:initialSimulationPolicyId,targetKind:'explicit-approved-national-range',selectionBitmapHex:'0f',selectedCount:4};
  a.approvalHash=await formalInitializationApprovalHash(a);initApprovals.set(id,{...a,verified:true});
  run('INSERT INTO world63_pop_initial_simulation_approval_v1 VALUES(?,?,?,?,?,?,?,?)',a.initializationApprovalId,id,a.approvalReceipt,a.policyId,a.targetKind,new Uint8Array([15]),a.selectedCount,a.approvalHash);}
 const state=createFormalPopulationStateInitializer({c38:C,readApprovedInitializationScope:async(_env,q)=>initApprovals.get(q.receiptId)});
 for(const id of receiptIds.values()){const r=await state.initialize(env,{...p,receiptId:id,initializationApprovalId:'fixture-init'},formalPopulationStateAuthority);assert.equal(r.ok,true,JSON.stringify(r))}
 run('UPDATE society_world SET version=?,body=?',4,j({format:2,now:nextMs}));
 const actApprovals=new Map();
 for(const d of ds){const a={activityApprovalId:'fixture-activity',initializationApprovalId:'fixture-init',approvalReceipt:'fixture-model-only',
  policyId:ACTIVITY_POLICY,...p,originDistrict:d.district,firstOrdinal:d.ordinalFirst,lastOrdinal:d.ordinalFirst+3,
  startWorldMs:initialMs,endWorldMs:nextMs+3600000,issuedRealMs:realNow-1000,expiresRealMs:realNow+3600000};
  a.approvalHash=await formalPopulationActivityApprovalHash(a);actApprovals.set(d.district,{...a,verified:true});
  run('INSERT INTO world63_pop_activity_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',a.activityApprovalId,a.initializationApprovalId,a.approvalReceipt,a.policyId,...Object.values(p),a.originDistrict,a.firstOrdinal,a.lastOrdinal,a.startWorldMs,a.endWorldMs,a.issuedRealMs,a.expiresRealMs,a.approvalHash);}
 const scheduler=createFormalPopulationActivityScheduler({readInitializedPartition:(e,q)=>state.readInitializedPartition(e,q,formalPopulationStateAuthority),
 readPopulationState:(e,q)=>state.readState(e,q,formalPopulationStateAuthority),readApprovedActivityScope:async(_e,q)=>actApprovals.get(q.originDistrict),
 readClock:async()=>({protocol:'world63-dual-phase-v1',worldMs:nextMs,motionMs:nextMs,paused:false,rate:1.5,revision:1}),now:()=>realNow});
 const tick=await scheduler.advanceWave(env,Array.from(receiptIds.values(),receiptId=>({...p,receiptId,activityApprovalId:'fixture-activity',expectedSequence:0})),formalPopulationActivityAuthority);
 assert.equal(tick.ok,true,JSON.stringify(tick));assert.equal(tick.confirmedDurableTicks,2);
 writeAllowed=false;
 const auth=async(_e,q)=>({verified:true,readOnly:true,scope:{...q}});
 const resolver=create({c38:C,authorizeIndividualRead:auth});
 const query=(ordinal,district=ds.find(d=>ordinal>=d.ordinalFirst&&ordinal<=d.ordinalLast)?.district)=>({...p,ordinal,originDistrict:district,worldVersion:head().version,processedWorldMs:JSON.parse(head().body).now});
 return {sql,env,C,resolver,query,explicit,reads:()=>reads,writes:()=>writes,
  revokeSource:()=>archiveRevoked=true,unknownSource:()=>unknownSource=true,advanceOnSource:()=>moveDuringSource=true};
}
test('actual native compact admission, initialization and committed activity return stable distinct CIDs across district/refresh, zero writes',async()=>{
 const x=await fixture(),n1=ds[0].ordinalFirst+1,n2=ds[1].ordinalFirst+1,w=x.writes(),before=x.sql.prepare('SELECT total_changes() n').get().n;
 const a=await x.resolver.resolve(x.env,x.query(n1),A),b=await x.resolver.resolve(x.env,x.query(n2),A);
 assert.equal(a.ok,true,JSON.stringify(a));assert.equal(b.ok,true,JSON.stringify(b));assert.equal(a.status,'compact-committed-model-activity');
 assert.equal(a.cid,await generatedFormalCidProposal({...p,ordinal:n1}));assert.notEqual(a.cid,b.cid);
 assert.equal(a.originDistrict,ds[0].district);assert.equal(b.originDistrict,ds[1].district);
 assert.equal(a.explicitMemberPresent,false);assert.equal(a.compactModelParticipationEligible,true);assert.equal(a.materializationOwnerRequired,true);assert.equal(a.actorAuthority,false);
 assert.equal(a.committedModelActivity.throughWorldMs,nextMs);assert.equal(a.committedModelActivity.coverageThroughCurrentProcessedWorld,true);
 assert.equal(a.actualActiveResident,null);assert.equal(a.authorizesMovement,false);assert.equal(JSON.stringify(a).includes(pn(n1)),false);
 assert.deepEqual(await x.resolver.resolve(x.env,x.query(n1),A),a);
 assert.equal(x.writes(),w);assert.equal(x.sql.prepare('SELECT total_changes() n').get().n,before);x.sql.close();
});
test('existing explicit actor is never duplicated by compact activity; reserved without current explicit actor remains unresolved',async()=>{
 const x=await fixture(),q=x.query(x.explicit),v=await x.resolver.resolve(x.env,q,A);
 assert.equal(v.ok,true,JSON.stringify(v));assert.equal(v.status,'explicit-existing-member-owner-review-required');
 assert.equal(v.explicitMemberPresent,true);assert.equal(v.compactModelParticipationEligible,false);assert.equal(v.reservedByCanonicalOwner,true);assert.equal(v.committedModelActivity,null);
 assert.equal(v.existingActorDomainOwnerCheckRequired,true);assert.equal(v.authorizesMovement,false);
 // Counterexample only: remove explicit fixture source after initialization;
 // the original reserved bit must still not become a compact simulated actor.
 x.sql.prepare('DELETE FROM society_pop_members WHERE ordinal=?').run(x.explicit);
 const r=await x.resolver.resolve(x.env,q,A);assert.equal(r.ok,true,JSON.stringify(r));
 assert.equal(r.status,'reserved-canonical-owner-required');assert.equal(r.committedModelActivity,null);assert.equal(r.explicitMemberPresent,false);
 x.sql.close();
});
test('wrong district/epoch/version or unauthorized request denied; unknown archive and duplicate legacy/native identity refuse',async()=>{
 const x=await fixture(),o=ds[0].ordinalFirst+1,q=x.query(o),reads=x.reads();
 assert.equal((await x.resolver.resolve(x.env,q,Symbol())).ok,false);
 assert.equal((await x.resolver.resolve(x.env,{...q,originDistrict:ds[1].district},A)).ok,false);
 assert.equal((await create({c38:x.C}).resolve(x.env,q,A)).ok,false);assert.equal(x.reads(),reads);
 assert.equal((await x.resolver.resolve(x.env,{...q,worldVersion:q.worldVersion-1},A)).ok,false);
 assert.equal((await x.resolver.resolve(x.env,{...q,epochAt:q.epochAt+1},A)).ok,false);
 let grant=0;const revoked=create({c38:x.C,authorizeIndividualRead:async(_env,thisQ)=>({verified:++grant===1,readOnly:true,scope:{...thisQ}})});
 assert.equal((await revoked.resolve(x.env,q,A)).code,'individual-read-authorization-changed');
 const cid=await generatedFormalCidProposal(q);
 x.sql.prepare('INSERT INTO society_entities VALUES(?,?,?)').run('npcs','fixture-native-collision',j({cid}));
 assert.equal((await x.resolver.resolve(x.env,q,A)).code,'canonical-current-identity-or-collision-unverified');
 x.sql.prepare('DELETE FROM society_entities').run();
 x.sql.prepare('INSERT INTO society_pop_legacy_identity VALUES(?,?,?,?,?)').run(p.epochId,p.epochAt,'fixture-legacy',cid,1);
 assert.equal((await x.resolver.resolve(x.env,q,A)).ok,false);x.sql.prepare('DELETE FROM society_pop_legacy_identity').run();
 x.unknownSource();assert.equal((await x.resolver.resolve(x.env,q,A)).ok,false);x.sql.close();
});
test('actual activity revocation removes only current committed activity; initialization revocation removes initialized projection; archive revocation denies identity',async()=>{
 const x=await fixture(),o=ds[0].ordinalFirst+1,q=x.query(o);
 x.sql.prepare('INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)').run('fixture-activity','fixture-revoked',realNow);
 const a=await x.resolver.resolve(x.env,q,A);assert.equal(a.ok,true,JSON.stringify(a));assert.equal(a.status,'compact-initialized-activity-unverified');assert.equal(a.committedModelActivity,null);
 x.sql.prepare('INSERT INTO world63_pop_initial_simulation_revocation_v1 VALUES(?,?,?)').run('fixture-init','fixture-revoked',realNow);
 const b=await x.resolver.resolve(x.env,q,A);assert.equal(b.ok,true,JSON.stringify(b));assert.equal(b.compactInitialized,null);assert.equal(b.committedModelActivity,null);
 x.sql.prepare('INSERT INTO world63_c38_allocation_revocations VALUES(?)').run(p.manifestId);
 assert.equal((await x.resolver.resolve(x.env,q,A)).ok,false);x.sql.close();
});
test('current head advanced during canonical source read denies stale version, no reported activity without exact coverage',async()=>{
 const x=await fixture(),o=ds[0].ordinalFirst+1,q=x.query(o);
 x.advanceOnSource();const stale=await x.resolver.resolve(x.env,q,A);assert.equal(stale.ok,false,JSON.stringify(stale));
 const v=await x.resolver.resolve(x.env,x.query(o),A);assert.equal(v.ok,true,JSON.stringify(v));
 assert.equal(v.committedModelActivity.throughWorldMs,nextMs);assert.equal(v.committedModelActivity.coverageThroughCurrentProcessedWorld,false);
 assert.equal(v.actualPresenceVerified,false);x.sql.close();
});
