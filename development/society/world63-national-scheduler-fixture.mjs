import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {populationIndexInfo,resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {ACTIVITY_POLICY,ACTIVITY_STATE_POLICY,ACTIVITY_MAX_STEP_MS as STEP,formalPopulationActivityApprovalHash,
 createFormalPopulationActivityScheduler,formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
import {formalPopDurableAuthority as owner,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,
 materializeFormalPopMember,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {readSchedulerClock} from './world63-national-scheduler.mjs';
import {createIsolatedNationalScheduler,isolatedSchedulerAuthority as isolated} from './world63-national-scheduler-isolated.mjs';

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pins={epochId:'national-initial-world.formal.v2',epochAt:1800000000000,manifestId:hash('archive'),sourceIdentityRoot:hash('source'),
 allocationHash:hash('allocation'),baseRangePlanHash:hash('base'),appendTrancheId:hash('append')};
const districts=populationIndexInfo().districts;
const init=pins.epochAt+10000,start=init+STEP,due=start+STEP;
const role={assignmentId:'existing-worker',employerId:'existing-unit',sector:6,roleKey:'base:0'};
const stamp={epochId:pins.epochId,epochAt:pins.epochAt};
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
async function member(f,ordinal,d,appointment=role){
 const {sql,env:{XILE_DB:db}}=f,ref=resolveGeneratedPopulation(ordinal,stamp).populationReference;
 const cid=await generatedFormalCidProposal({...stamp,ordinal});
 const p={...stamp,ordinal,cid,generation:1,populationReference:ref,worldVersion:4};
 const create={...p,sourceKind:'generated-npc',sourceRevision:0,sourceKey:ref,requestId:'admit'+ordinal,proofId:'id-proof'+ordinal};
 const grant=r=>sql.prepare('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)').run(
  r.epochId,r.epochAt,r.proofId,r.kind,r.ordinal,r.cid,r.generation,r.expectedRevision,r.worldVersion,r.payloadHash,r.authorityDomain);
 grant(await formalPopAdmissionProofDescriptor(create,owner));
 const a=await materializeFormalPopMember(db,create,owner);assert.ok(a.ok,a.code);
 let m=a.member;
 for(const [type,data] of Object.entries({'life-state':{age:33,lifeState:'active'},household:{householdId:'family'},residence:{homeId:'residence',district:d.district},appointment})){
  const q={...p,expectedRevision:m.overlayRevision,type,data,requestId:'event-'+ordinal+type,proofId:'proof-'+ordinal+type,worldMs:start};
  grant(await formalPopEventProofDescriptor(q,owner));
  const e=await appendFormalPopEvent(db,q,owner);assert.ok(e.ok,e.code);m=e.member;
 }
 sql.prepare('INSERT INTO world63_formal_npc_day_plans VALUES(?,?,?,?,?,?,?,?,?,?,?)')
  .run(p.epochId,p.epochAt,ordinal,cid,1,m.overlayRevision,Math.floor((due+28800000)/86400000),5,due,pins.manifestId,'day');
 return m;
}
async function setup(t,{people=1,beforeDue,site='counter',districtPeople=[people],byIndustry=false}={}){
 const queue=await import('./world63-pop-activity-incremental-queue.mjs'),directory=await import('./world63-pop-activity-incremental-directory.mjs');
 const real=Date.now(),groups=districtPeople.map((size,i)=>{
  // The default spread retains the original eight-district fixture.
  const d=districts.at(byIndustry?i:-1-36*i),last=d.ordinalLast,count=8*Math.ceil(size/8),first=last-count+1;
  const entry={receiptId:hash(['part',i]),approvalHash:hash(['init',i]),firstOrdinal:first,lastOrdinal:last};
  return {size,count,d,first,last,entry,jobId:'district-'+i,priorId:'prior-'+i,stateId:hash(['state',i]),stateHash:hash(['state-hash',i]),
   sourceDigest:hash(['source-digest',i]),full:new Uint8Array(count/8).fill(255),blank:new Uint8Array(count/8)};
 });
 // A distinct, pre-existing synthetic position for every industry.
 // The mock owner never consumes an unassigned opening index as a job.
 const roles=new Map(),siteFor=n=>byIndustry?'worksite-'+n:site;
 for(const [k,{d,last,size}] of groups.entries())for(let i=0;i<size;i++){
  const ordinal=last-i,sector=i%12;
  roles.set(ordinal,byIndustry?{assignmentId:'assignment-'+ordinal,
   employerId:'unit-'+d.district+'-'+sector,sector,roleKey:'base:'+(k%5)}:role);
 }
 const grants=new Map();
 let ms=init,version=3,paused=false,current=null,failReview=false;
 const clock=async()=>({worldMs:ms,motionMs:ms,protocol:'world63-dual-phase-v1',revision:12,rate:paused?0:1.5,paused});
 const readInitializedPartition=async(_env,q)=>{
  const {entry,stateId,stateHash,sourceDigest,d,count,first,last,full,blank}=groups.find(g=>g.entry.receiptId===q.receiptId);
  const rows=sql.prepare('SELECT ordinal,cid,generation,revision,state_hash FROM society_pop_members WHERE ordinal BETWEEN ? AND ? ORDER BY ordinal').all(first,last);
  const currentOverlayBitmap=blank.slice();
  for(const r of rows){const k=r.ordinal-first;currentOverlayBitmap[k>>3]|=1<<(k%8)}
  return {ok:true,...pins,...entry,stateId,stateHash,sourceDigest,initializationApprovalId:'init',
   initializationApprovalHash:entry.approvalHash,policyId:ACTIVITY_STATE_POLICY,originDistrict:d.district,baselineCity:d.city,count,
   initializedBitmap:full,adultBitmap:full,reservedOverlayBitmap:blank,currentOverlayBitmap,
   currentOverlayDigest:hash(['formal-initial-simulation-overlay-v1',entry.receiptId,rows.map(r=>Object.values(r))]),currentOverlayOrdinals:rows.map(r=>r.ordinal),initializationWorldMs:init,
   sourceObservedWorldMs:init,worldVersion:version,processedWorldMs:ms,rightsAuthority:false};
 };
 const readApprovedInitializationJob=async()=>({verified:true,...pins,jobId:'init',initializationApprovalId:'init',
  sourcePlanDigest:hash('plan'),slotProofs:groups.map(g=>({...g.entry,originDistrict:g.d.district}))});
 // Private archive batch and daily domain ports are fixtures. The queue,
 // directory, committed clock, durable member and work readers are real.
 const identityReaders={async readIdentityBatch(q){
  if(failReview)return null;
  const {first,last,count,size}=groups.find(g=>g.first===q.firstOrdinal);
  const rows=await Promise.all(Array.from({length:count},async(_,i)=>{
   const ordinal=first+i,materialized=!!current&&ordinal>last-size;
   return {ordinal,generation:1,registeredCid:await generatedFormalCidProposal({...pins,ordinal}),admissionSource:'append-only-tranche-v1',
    materialized,currentOccupation:materialized?roles.get(ordinal):null,lifeState:materialized?'active':'unknown',
    adultQualification:{adult:true,source:'verified-c38-current-birth',worldMs:ms}};
  }));
  return {ok:true,contract:'formal-pop-identity-batch-v1',scope:{...pins,worldVersion:version,worldMs:ms},rows,firstOrdinal:q.firstOrdinal,
   originDistrict:q.originDistrict,count:q.count,writes:0,actualEmploymentAdded:0,batchReceipt:hash(rows)};
 },verifyIdentityBatch:v=>v?{ok:true,batchReceipt:v.batchReceipt}:null};
 const daily={formalDailyPlanAuthority:Symbol(),scheduleFormalNpcDay:async(_e,q)=>({
  ok:true,replayed:true,identitySnapshotCurrent:true,writes:0,dispatchAllowed:false,planId:q.requestId,worldVersion:version,memberRevision:current.overlayRevision,
  day:Math.floor((ms+28800000)/86400000),plan:{tasks:[{kind:'work-check-in',from:due,to:due+60000,target:siteFor(q.ordinal),
   sourceReceipt:'shift',status:'pending',requiresFreshDomainRevalidation:true}]}})};
 const workOwners={identityReaders,
  readVerifiedHome:s=>({...s,source:'formal-residence-household-owner',committed:true,receiptId:'home',currentHomeVerified:true,siteId:'door'}),
  readVerifiedWorkShift:s=>({...s,...roles.get(s.ordinal),source:'formal-employment-shift-owner',committed:true,receiptId:'shift',from:due,to:due+60000,siteId:siteFor(s.ordinal),canSchedule:true})};
 const options={enabled:true,readFixtureClock:clock,readInitializedPartition,readApprovedInitializationJob,readApprovedDistrict:async hint=>grants.get(hint.jobId),workOwners};
 const f=createIsolatedNationalScheduler({queue,directory,daily},options,isolated);
 t.after(f.close);
 const {sql,env}=f;schema(sql);
 const insert=(table,...a)=>sql.prepare('INSERT INTO '+table+' VALUES('+a.map(()=>'?').join(',')+')').run(...a);
 function move(v,at){ms=at;version=v;sql.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)').run(v,JSON.stringify({format:2,now:at,tick:Math.floor(at/14400000)}))}
 move(3,init);
 const {epochId:id,epochAt:at,manifestId,allocationHash,baseRangePlanHash:plan,appendTrancheId:tranche}=pins;
 const fields=Object.values(pins),rangeHash=hash('range');
 insert('society_receipts','',id,'initial-national-world',0,2,at);
 insert('society_pop_registry_meta',id,at,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,0,0,0);
 insert('society_pop_generated_policy',id,at,plan,600000,0,2);
 insert('world63_c38_allocation_manifest',manifestId,id,at,plan,allocationHash,rangeHash,JSON.stringify({sourceIdentityRoot:pins.sourceIdentityRoot}));
 insert('society_pop_append_tranche_scope',tranche,id,at,rangeHash,manifestId,allocationHash,plan,'all-complement',24400000,25000000);
 insert('society_pop_append_tranche_approvals','append',tranche,2);
 insert('society_pop_append_tranche_activations',tranche,id,at,'append',2);
 for(const g of groups){
 const {jobId,priorId,d,first,last,stateId,stateHash,entry,sourceDigest,full,blank,count}=g;
 const campaign=hash(['campaign',jobId]),admission=hash(['admission',jobId]),rc='rc-'+jobId,permit='permit-'+jobId;
 insert('society_pop_append_tranche_shards',tranche,d.district,d.ordinalFirst,d.ordinalLast);
 insert('world63_pop_compact_review_campaign_v1',rc,...fields,d.district,first,last,'review',campaign);
 insert('world63_pop_compact_identity_review_v1',entry.receiptId,rc,campaign,hash('scope'),...fields,d.district,first,last,count,full,3,init,hash('batch'),hash('root'));
 insert('world63_pop_simulation_admission_approval_v1',permit,rc,campaign,d.district,first,last,'approval',...fields,admission);
 insert('world63_pop_simulation_admission_v1',entry.receiptId,permit,admission,3,init);
 insert('world63_pop_initial_simulation_approval_v1','init',entry.receiptId,'init-ok',ACTIVITY_STATE_POLICY,'explicit-approved-national-range',full,count,entry.approvalHash);
 insert('world63_pop_initial_simulation_partition_v1',stateId,entry.receiptId,'init',entry.approvalHash,ACTIVITY_STATE_POLICY,sourceDigest,stateHash,3,init,3,init,full,full,blank,count,count,0);
 async function approve(job,from,to){
  const a={activityApprovalId:job,initializationApprovalId:'init',approvalReceipt:'receipt-'+job,policyId:ACTIVITY_POLICY,...pins,originDistrict:d.district,
   firstOrdinal:first,lastOrdinal:last,startWorldMs:from,endWorldMs:to,issuedRealMs:real-1000,expiresRealMs:real+3600000};
  a.approvalHash=await formalPopulationActivityApprovalHash(a);
  insert('world63_pop_activity_approval_v1',...Object.values(a));return {...a,verified:true};
 }
 g.prior=await approve(priorId,init,start);g.app=await approve(jobId,start,due+STEP);
 }

 move(4,start);
 for(const {jobId,priorId,d,entry,prior,app,count} of groups){
 const previous=createFormalPopulationActivityScheduler({readInitializedPartition,readClock:clock,readApprovedActivityScope:async()=>prior,firstCycleMaxMs:STEP});
 const frozen=await previous.advanceWave(env,[{...pins,receiptId:entry.receiptId,activityApprovalId:priorId,expectedSequence:0}],formalPopulationActivityAuthority);
 assert.ok(frozen.ok,frozen.code);
 const manifest={mode:'formal-pop-activity-incremental-queue-v1',jobId,priorActivityApprovalId:priorId,initializationJobId:'init',initializationApprovalId:'init',
  formalDatabaseHash:hash('db'),sourcePlanDigest:hash('plan'),migrationApprovalReceipt:'schema',activityApprovalReceipt:app.approvalReceipt,
  originDistrict:d.district,startWorldMs:start,endWorldMs:due+STEP,issuedRealMs:app.issuedRealMs,expiresRealMs:app.expiresRealMs,
  maxClaimsHour:5,approvedCount:count,...pins,entries:[entry]};
 manifest.scopeDigest=await queue.incrementalActivityScopeDigest(manifest);
 const deploymentApproval=Object.freeze({verified:true,verifiedFormalDatabase:true,...Object.fromEntries(
  ['scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,manifest[k]]))});
 const grant={rawScope:JSON.stringify(manifest),deploymentApproval};grants.set(jobId,grant);
 const controller=queue.createIncrementalActivityQueue({deploymentApproval,readClock:clock,readProcessedClock:readSchedulerClock,readApprovedInitializationJob,readInitializedPartition});
 const registered=await controller.register({...env,WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE:grant.rawScope},queue.formalIncrementalActivityQueueAuthority);
 assert.ok(registered.ok,registered.code);
 }
 assert.deepEqual((await f.scheduler.readDue()).hints,[]);
 for(const {size,last,d} of groups)for(let i=0;i<size;i++)current=await member(f,last-i,d,roles.get(last-i));
 await beforeDue?.(f,current);
 move(5,due);
 return {...f,move,pause:x=>paused=x,breakReview:x=>failReview=x,revoke:(job=groups[0].jobId)=>insert('world63_pop_activity_revocation_v1',job,'stop-'+job,Date.now())};
}

export {setup,hash,due,start,role};
