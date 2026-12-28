import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,ACTIVITY_STATE_POLICY,ACTIVITY_MAX_STEP_MS as STEP,formalPopulationActivityApprovalHash,
 createFormalPopulationActivityScheduler,formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
import {formalPopDurableAuthority as owner,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,
 materializeFormalPopMember,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {createNationalScheduler,nationalSchedulerAuthority,readSchedulerClock} from './world63-national-scheduler.mjs';
import {createIsolatedNationalScheduler,isolatedSchedulerAuthority as isolated} from './world63-national-scheduler-isolated.mjs';

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pins={epochId:'national-initial-world.formal.v2',epochAt:1800000000000,manifestId:hash('archive'),sourceIdentityRoot:hash('source'),
 allocationHash:hash('allocation'),baseRangePlanHash:hash('base'),appendTrancheId:hash('append')};
const d=populationIndexInfo().districts.at(-1),first=d.ordinalLast-7,last=d.ordinalLast;
const init=pins.epochAt+10000,start=init+STEP,due=start+STEP;
const role={assignmentId:'existing-worker',employerId:'existing-unit',sector:1,roleKey:'base:0'};
const stamp={epochId:pins.epochId,epochAt:pins.epochAt};
test('scheduler is disabled by default and no optional imports are required',()=>{
 assert.equal(createNationalScheduler({}, {},{},nationalSchedulerAuthority),null);
 assert.equal(createIsolatedNationalScheduler({}, {enabled:true},isolated),null);
 assert.equal(createNationalScheduler({XILE_DB:{}},{queue:{},directory:{}},{enabled:true}),null);
});
function schema(sql){
 sql.exec(`CREATE TABLE society_world(singleton PRIMARY KEY,version,body);
 CREATE TABLE society_receipts(actor,request_id,command,delta,version,world_ms);
 CREATE TABLE society_pop_generated_policy(epoch_id,epoch_at,plan_hash,generated_count,linked_old_count,world_version);
 CREATE TABLE world63_c38_allocation_manifest(manifest_id PRIMARY KEY,epoch_id,epoch_at,range_plan_hash,allocation_hash,district_ranges_hash,manifest_json);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id PRIMARY KEY);
 CREATE TABLE society_pop_append_tranche_scope(tranche_id PRIMARY KEY,epoch_id,epoch_at,old_range_hash,c38_manifest_id,old_allocation_hash,old_range_plan_hash,scope_kind,selected_count,total_admitted);
 CREATE TABLE society_pop_append_tranche_approvals(approval_id PRIMARY KEY,tranche_id,expected_world_version);
 CREATE TABLE society_pop_append_tranche_activations(tranche_id,epoch_id,epoch_at,approval_id,world_version);
 CREATE TABLE society_pop_append_tranche_revocations(approval_id PRIMARY KEY,tranche_id);
 CREATE TABLE society_pop_append_tranche_shards(tranche_id,origin_district,ordinal_first,ordinal_last);
 CREATE TABLE users(id PRIMARY KEY);
 CREATE TABLE society_entities(kind,entity_id,revision,body);
 CREATE TABLE world63_formal_npc_day_plans(epoch_id,epoch_at,ordinal,cid,generation,member_revision,day_index,world_version,world_ms,manifest_id,request_id);`);
 for(const name of ['formal-durable','compact-identity-review','compact-simulation-admission','initial-simulation-state','national-daily-activity','activity-incremental','activity-incremental-directory'])
  sql.exec(readFileSync(new URL('./world63-pop-'+name+'-candidate.sql',import.meta.url),'utf8'));
}
async function member(f){
 const {sql,env:{XILE_DB:db}}=f,ordinal=last,ref=resolveGeneratedPopulation(ordinal,stamp).populationReference;
 const cid=await generatedFormalCidProposal({...stamp,ordinal});
 const p={...stamp,ordinal,cid,generation:1,populationReference:ref,worldVersion:5};
 const create={...p,sourceKind:'generated-npc',sourceRevision:0,sourceKey:ref,requestId:'admit',proofId:'id-proof'};
 const grant=r=>sql.prepare('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)').run(
  r.epochId,r.epochAt,r.proofId,r.kind,r.ordinal,r.cid,r.generation,r.expectedRevision,r.worldVersion,r.payloadHash,r.authorityDomain);
 grant(await formalPopAdmissionProofDescriptor(create,owner));
 const a=await materializeFormalPopMember(db,create,owner);assert.ok(a.ok,a.code);
 let m=a.member;
 for(const [type,data] of Object.entries({'life-state':{age:33,lifeState:'active'},household:{householdId:'family'},residence:{homeId:'residence',district:d.district},appointment:role})){
  const q={...p,expectedRevision:m.overlayRevision,type,data,requestId:'event-'+type,proofId:'proof-'+type,worldMs:due};
  grant(await formalPopEventProofDescriptor(q,owner));
  const e=await appendFormalPopEvent(db,q,owner);assert.ok(e.ok,e.code);m=e.member;
 }
 sql.prepare('INSERT INTO world63_formal_npc_day_plans VALUES(?,?,?,?,?,?,?,?,?,?,?)')
  .run(p.epochId,p.epochAt,last,cid,1,m.overlayRevision,Math.floor((due+28800000)/86400000),5,due,pins.manifestId,'day');
 return m;
}
async function setup(t){
 const queue=await import('./world63-pop-activity-incremental-queue.mjs'),directory=await import('./world63-pop-activity-incremental-directory.mjs');
 const real=Date.now(),entry={receiptId:hash('part'),approvalHash:hash('init'),firstOrdinal:first,lastOrdinal:last};
 const stateId=hash('state'),stateHash=hash('state-hash'),sourceDigest=hash('source-digest');
 const full=Uint8Array.of(255),blank=Uint8Array.of(0);
 let ms=init,version=3,paused=false,current=null,grant=null,manifest=null,failReview=false;
 const clock=async()=>({worldMs:ms,motionMs:ms,protocol:'world63-dual-phase-v1',revision:12,rate:paused?0:1.5,paused});
 const readInitializedPartition=async()=>({ok:true,...pins,...entry,stateId,stateHash,sourceDigest,initializationApprovalId:'init',
  initializationApprovalHash:entry.approvalHash,policyId:ACTIVITY_STATE_POLICY,originDistrict:d.district,baselineCity:d.city,count:8,
  initializedBitmap:full,adultBitmap:full,reservedOverlayBitmap:blank,currentOverlayBitmap:current?Uint8Array.of(128):blank,
  currentOverlayDigest:hash(current?.overlayRevision??0),currentOverlayOrdinals:current?[last]:[],initializationWorldMs:init,
  sourceObservedWorldMs:init,worldVersion:version,processedWorldMs:ms,rightsAuthority:false});
 const readApprovedInitializationJob=async()=>({verified:true,...pins,jobId:'init',initializationApprovalId:'init',
  sourcePlanDigest:hash('plan'),slotProofs:[{...entry,originDistrict:d.district}]});
 // Private archive batch and daily domain ports are fixtures. The queue,
 // directory, committed clock, durable member and work readers are real.
 const identityReaders={async readIdentityBatch(q){
  if(failReview)return null;
  const rows=await Promise.all(Array.from({length:8},async(_,i)=>{
   const ordinal=first+i,materialized=!!current&&ordinal===last;
   return {ordinal,generation:1,registeredCid:await generatedFormalCidProposal({...pins,ordinal}),admissionSource:'append-only-tranche-v1',
    materialized,currentOccupation:materialized?role:null,lifeState:materialized?'active':'unknown',
    adultQualification:{adult:true,source:'verified-c38-current-birth',worldMs:ms}};
  }));
  return {ok:true,contract:'formal-pop-identity-batch-v1',scope:{...pins,worldVersion:version,worldMs:ms},rows,firstOrdinal:q.firstOrdinal,
   originDistrict:q.originDistrict,count:q.count,writes:0,actualEmploymentAdded:0,batchReceipt:hash(rows)};
 },verifyIdentityBatch:v=>v?{ok:true,batchReceipt:v.batchReceipt}:null};
 const daily={formalDailyPlanAuthority:Symbol(),scheduleFormalNpcDay:async(_e,q)=>({
  ok:true,replayed:true,identitySnapshotCurrent:true,writes:0,dispatchAllowed:false,planId:q.requestId,worldVersion:version,memberRevision:current.overlayRevision,
  day:Math.floor((ms+28800000)/86400000),plan:{tasks:[{kind:'work-check-in',from:due,to:due+60000,target:'counter',
   sourceReceipt:'shift',status:'pending',requiresFreshDomainRevalidation:true}]}})};
 const workOwners={identityReaders,
  readVerifiedHome:s=>({...s,source:'formal-residence-household-owner',committed:true,receiptId:'home',currentHomeVerified:true,siteId:'door'}),
  readVerifiedWorkShift:s=>({...s,...role,source:'formal-employment-shift-owner',committed:true,receiptId:'shift',from:due,to:due+60000,siteId:'counter',canSchedule:true})};
 const options={enabled:true,readFixtureClock:clock,readInitializedPartition,readApprovedInitializationJob,readApprovedDistrict:async()=>grant,workOwners};
 const f=createIsolatedNationalScheduler({queue,directory,daily},options,isolated);
 t.after(f.close);
 const {sql,env}=f;schema(sql);
 const insert=(table,...a)=>sql.prepare('INSERT INTO '+table+' VALUES('+a.map(()=>'?').join(',')+')').run(...a);
 function move(v,at){ms=at;version=v;sql.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(v,JSON.stringify({format:2,now:at,tick:Math.floor(at/14400000)}))}
 move(3,init);
 const {epochId:id,epochAt:at,manifestId,allocationHash,baseRangePlanHash:plan,appendTrancheId:tranche}=pins;
 const fields=Object.values(pins),rangeHash=hash('range'),campaign=hash('campaign'),admission=hash('admission');
 insert('society_receipts','',id,'initial-national-world',0,2,at);
 insert('society_pop_registry_meta',id,at,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,0,0,0);
 insert('society_pop_generated_policy',id,at,plan,600000,0,2);
 insert('world63_c38_allocation_manifest',manifestId,id,at,plan,allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:pins.sourceIdentityRoot}));
 insert('society_pop_append_tranche_scope',tranche,id,at,rangeHash,manifestId,allocationHash,plan,'all-complement',24400000,25000000);
 insert('society_pop_append_tranche_approvals','append',tranche,2);
 insert('society_pop_append_tranche_activations',tranche,id,at,'append',2);
 insert('society_pop_append_tranche_shards',tranche,d.district,d.ordinalFirst,d.ordinalLast);
 insert('world63_pop_compact_review_campaign_v1','rc',...fields,d.district,first,last,'review',campaign);
 insert('world63_pop_compact_identity_review_v1',entry.receiptId,'rc',campaign,hash('scope'),...fields,d.district,first,last,8,full,3,init,hash('batch'),hash('root'));
 insert('world63_pop_simulation_admission_approval_v1','permit','rc',campaign,d.district,first,last,'approval',...fields,admission);
 insert('world63_pop_simulation_admission_v1',entry.receiptId,'permit',admission,3,init);
 insert('world63_pop_initial_simulation_approval_v1','init',entry.receiptId,'init-ok',ACTIVITY_STATE_POLICY,'explicit-approved-national-range',full,8,entry.approvalHash);
 insert('world63_pop_initial_simulation_partition_v1',stateId,entry.receiptId,'init',entry.approvalHash,ACTIVITY_STATE_POLICY,sourceDigest,stateHash,3,init,3,init,full,full,blank,8,8,0);
 async function approve(job,from,to){
  const a={activityApprovalId:job,initializationApprovalId:'init',approvalReceipt:'receipt-'+job,policyId:ACTIVITY_POLICY,...pins,originDistrict:d.district,
   firstOrdinal:first,lastOrdinal:last,startWorldMs:from,endWorldMs:to,issuedRealMs:real-1000,expiresRealMs:real+3600000};
  a.approvalHash=await formalPopulationActivityApprovalHash(a);
  insert('world63_pop_activity_approval_v1',...Object.values(a));return {...a,verified:true};
 }
 const prior=await approve('prior',init,start),app=await approve('district',start,due+STEP);
 move(4,start);
 const previous=createFormalPopulationActivityScheduler({readInitializedPartition,readClock:clock,readApprovedActivityScope:async()=>prior,firstCycleMaxMs:STEP});
 const frozen=await previous.advanceWave(env,[{...pins,receiptId:entry.receiptId,activityApprovalId:'prior',expectedSequence:0}],formalPopulationActivityAuthority);
 assert.ok(frozen.ok,frozen.code);
 manifest={mode:'formal-pop-activity-incremental-queue-v1',jobId:'district',priorActivityApprovalId:'prior',initializationJobId:'init',initializationApprovalId:'init',
  formalDatabaseHash:hash('db'),sourcePlanDigest:hash('plan'),migrationApprovalReceipt:'schema',activityApprovalReceipt:app.approvalReceipt,
  originDistrict:d.district,startWorldMs:start,endWorldMs:due+STEP,issuedRealMs:app.issuedRealMs,expiresRealMs:app.expiresRealMs,
  maxClaimsHour:5,approvedCount:8,...pins,entries:[entry]};
 manifest.scopeDigest=await queue.incrementalActivityScopeDigest(manifest);
 const deploymentApproval=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(
  ['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,manifest[k]]))});
 grant={rawScope:JSON.stringify(manifest),deploymentApproval};
 const controller=queue.createIncrementalActivityQueue({deploymentApproval,readClock:clock,readProcessedClock:readSchedulerClock,readApprovedInitializationJob,readInitializedPartition});
 const registered=await controller.register({...env,WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE:grant.rawScope},queue.formalIncrementalActivityQueueAuthority);
 assert.ok(registered.ok,registered.code);
 assert.deepEqual((await f.scheduler.readDue()).hints,[]);
 move(5,due);current=await member(f);
 return {...f,move,pause:x=>paused=x,breakReview:x=>failReview=x,revoke:()=>insert('world63_pop_activity_revocation_v1','district','stop',Date.now())};
}

const integrated={skip:process.env.NATIONAL_SCHEDULER_UPSTREAM!=='1'};
test('native approved wave: only a current formal shift is due, retries never advance twice',integrated,async t=>{
 const f=await setup(t);
 const r=await f.scheduler.readDue();assert.ok(r.ok,r.code);assert.equal(r.hints.length,1);
 const p=await f.scheduler.prepareWave(r.hints[0]);assert.ok(p.ok,p.code);
 assert.equal((await f.scheduler.readCommitted(p.wave)).ok,false);
 const result=await f.advance(p.wave,isolated);assert.ok(result.ok,JSON.stringify(result));
 assert.equal(result.partitions[0].simulationOnlyCount,7);assert.deepEqual(result.dueWork.map(x=>x.ordinal),[25000000]);
 const again=await f.advance(p.wave,isolated);assert.equal(again.replayed,true);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM world63_pop_activity_queue_claim_v1').get().n,1);
 f.revoke();assert.equal((await f.scheduler.readCommitted(p.wave)).ok,false);
});
test('committed tick with failed plan read resumes from the receipt even after the hint disappears',integrated,async t=>{
 const f=await setup(t),{hints}=await f.scheduler.readDue(),{wave}=await f.scheduler.prepareWave(hints[0]);
 f.breakReview(true);
 const denied=await f.advance(wave,isolated);
 assert.equal(denied.ok,false);assert.equal(denied.confirmedDurableTicks,1);assert.equal(denied.dueWork,undefined);
 assert.deepEqual((await f.scheduler.readDue()).hints,[]);
 f.breakReview(false);
 const retry=await f.advance(structuredClone(wave),isolated);
 assert.ok(retry.ok);assert.equal(retry.replayed,true);assert.equal(retry.dueWork.length,1);
 assert.equal((await f.scheduler.readCommitted({...wave,slots:[{...wave.slots[0],hash:hash('stale')}]})).ok,false);
 f.move(6,due+STEP);
 assert.equal((await f.scheduler.readCommitted(wave)).ok,false);
 const next=await f.scheduler.prepareWave((await f.scheduler.readDue()).hints[0]);
 const second=await f.advance(next.wave,isolated);
 assert.ok(second.ok,JSON.stringify(second));assert.deepEqual(second.dueWork,[]);
 assert.equal(second.partitions[0].plans[0].status,'already-employed');
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1').get().n,2);
});
test('unconfirmed claim stays quarantined through retry and never yields any plans',integrated,async t=>{
 const f=await setup(t),{hints}=await f.scheduler.readDue(),{wave}=await f.scheduler.prepareWave(hints[0]);
 f.sql.exec("CREATE TRIGGER fail_tick BEFORE INSERT ON world63_pop_activity_tick_v1 BEGIN SELECT RAISE(ABORT,'fixture interruption'); END;");
 assert.equal((await f.advance(wave,isolated)).ok,false);
 f.sql.exec('DROP TRIGGER fail_tick');
 assert.equal((await f.advance(wave,isolated)).ok,false);
 assert.equal(f.sql.prepare('SELECT status FROM world63_pop_activity_queue_slot_v1').get().status,'claimed');
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1').get().n,1);
 assert.deepEqual((await f.scheduler.readDue()).hints,[]);
});
test('paused, wrong district, unapproved, revoked or old clock cannot claim',integrated,async t=>{
 const f=await setup(t),r=await f.scheduler.readDue(),h=r.hints[0],{wave}=await f.scheduler.prepareWave(h);
 assert.equal((await f.scheduler.prepareWave({...h,originDistrict:'wrong'})).ok,false);
 assert.equal((await f.scheduler.prepareWave({...h,scopeDigest:hash('wrong')})).ok,false);
 assert.equal((await f.advance(wave,Symbol())).ok,false);
 f.pause(true);
 assert.equal((await f.scheduler.readDue()).ok,false);assert.equal((await f.advance(wave,isolated)).ok,false);
 f.pause(false);f.move(6,due+1);
 assert.equal((await f.advance(wave,isolated)).ok,false);
 const fresh=await f.scheduler.readDue(r.cursor);assert.ok(fresh.reset);
 const next=await f.scheduler.prepareWave(fresh.hints[0]);
 f.revoke();
 assert.equal((await f.advance(next.wave,isolated)).ok,false);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM world63_pop_activity_queue_claim_v1').get().n,0);
});
