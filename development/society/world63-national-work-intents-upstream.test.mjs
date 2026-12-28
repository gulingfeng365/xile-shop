import {installReview,holdReview} from './world63-national-employment-review-fixture.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {address,shiftMs} from '../../site/city2d-jobs.js';
import {identity,routinePhase,delayAt} from '../../site/city2d-routine.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {guest} from './preview.mjs';
import {generatedAdmissionAuthority as ranges,describeGeneratedAdmissionApproval,activateGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {buildC38Allocation} from './world63-c38-compact-allocation.mjs';
import {bridgeHash,bridgeManifestBytes} from './world63-c38-identity-bridge.mjs';
import {C38_CATALOG_MANIFEST,createC38OriginIdentityRead,ageFromC38Birth} from './world63-c38-origin-identity-read.mjs';
import {commitFormalC38AllocationApproval,c38AllocationApprovalAuthority,ensureC38GeneratedMember,c38IdentityLifecycleAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {appendFormalPopEvent,formalPopEventProofDescriptor,formalPopDurableAuthority as eventOwner} from './world63-pop-formal-durable.mjs';
import {createIsolatedDayFixture,isolatedDayAuthority} from './world63-national-work-intents-isolated.mjs';
import {createNationalWorkIntents,nationalWorkIntentAuthority} from './world63-national-work-intents.mjs';

const epochId='national-initial-world.formal.v2',epochAt=1800000000000,worldMs=epochAt+1000,worldVersion=7;
const stamp={epochId,epochAt,worldVersion},hex=b=>Buffer.from(b).toString('hex');
async function signedResident(env){
 const {db,XILE_DB:d1}=env,operatorUid=(await guest(db)).id,approvalId='work-intents-fixture';
 for(const part of ['pop-formal-durable','pop-formal-generated-admission','c38-formal-allocation','pop-append-tranche','formal-npc-day-plan'])
  db.exec(readFileSync(new URL('./world63-'+part+'-candidate.sql',import.meta.url),'utf8'));
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(1,JSON.stringify({now:worldMs,format:2,tick:20}));
 db.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)").run(epochId,epochAt);
 db.exec("UPDATE society_world SET version=2");
 db.prepare("INSERT INTO society_receipts VALUES(?,?,?,-8,3,?)").run(operatorUid,'sale',JSON.stringify({type:'shop',request:'sale',firm:402,price:8}),worldMs-100);
 db.exec("UPDATE society_world SET version=7");
 db.prepare("INSERT INTO society_entities VALUES('npcs','2010',7,?)").run(JSON.stringify({coverUntil:0}));
 db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)')
  .run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const admission={...stamp,operatorUid,approvalId},plan=await describeGeneratedAdmissionApproval(d1,admission,ranges);
 assert.ok(plan);
 const sweep=await sweepGeneratedAdmission(plan.planJson);
 db.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)')
  .run(epochId,epochAt,approvalId,operatorUid,worldVersion,plan.planJson,plan.planHash,sweep.collisionSweepSha);
 const start=await activateGeneratedAdmission(d1,{...admission,planHash:plan.planHash},ranges);
 assert.ok(start.ok,start.code);
 const input=JSON.parse(plan.planJson),ordinal=flattenGeneratedAdmissionRanges(input).find(r=>r.originDistrict===populationIndexInfo().districts.find(d=>d.city===33).district).first;
 const allocation=buildC38Allocation({districts:input.districts,readHousehold:i=>i-1});
 const archive={verified:true,active:true,permanent:true,namespace:'political-cid',scope:'nationwide-referendum-only',
  manifest:'3'.repeat(64),identityRoot:'4'.repeat(64),catalogManifest:C38_CATALOG_MANIFEST,cutoffWorldMs:1799643629042,
  population:25000000,registered:19176433,fence:{rule:'c38-adult-resident/2',eventHighWater:0,birthHighWater:0,districts:[0,1,2,3,4,5,6,7]}};
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const pub=await crypto.subtle.exportKey('raw',pair.publicKey),publicKeyRawHex=hex(pub);
 const ownerKeyId='formal-c38-allocation-v1-'+createHash('sha256').update(Buffer.from(pub)).digest('hex').slice(0,32);
 const pins={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',sourceArchiveManifest:archive.manifest,
  sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:archive.cutoffWorldMs};
 const manifest={...pins,epochId,epochAt,rangePlanHash:plan.planHash,allocationHash:await bridgeHash(allocation),population:25000000,
  admitted:600000,geography:'new-authorized-world63-assignment-not-historical-voting-geography',ownerKeyId,approvalId:'fixture-work-alias',issuedAt:Date.now()-500};
 const signature=hex(await crypto.subtle.sign('Ed25519',pair.privateKey,bridgeManifestBytes(manifest)));
 const result=await commitFormalC38AllocationApproval(d1,{manifest,signature,publicKeyRawHex,allocation,operatorUid,
  approvedWorldVersion:worldVersion,nowMs:Date.now(),readVerifiedArchive:async()=>archive},c38AllocationApprovalAuthority);
 assert.ok(result.ok,result.code);
 const {manifestId}=result;
 const source={pins:{schema:'c38-census-1',total:25000000,sourceCount:37881356,manifestDigest:C38_CATALOG_MANIFEST,
  adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',purpose:'signed-fictional-census-baseline-only',officialVoting:false,liveState:false},
  read(n,at){
   const uid='PN'+String(n).padStart(9,'0'),birthMs=Date.UTC(1990,0,1);
   return {ordinal:n,worldMs:at,uid,total:25000000,schema:'c38-census-1',profile:{cid:uid,sourceIndex:n-1,householdIndex:n-1,
    birthMs,age:ageFromC38Birth(birthMs,at),adult:true,aliveInBaseline:true,district:n%8,occupation:'prior job',education:'unknown'}};
  }};
 const origin=createC38OriginIdentityRead({source,approvedScope:{...pins,manifestId}});
 env.C38_FORMAL_ORIGIN={readIdentity:origin.readIdentity,readArchiveReceipt:async()=>archive};
 env.WORLD63_C38_ALIAS_SCOPE=JSON.stringify({manifestId,ownerKeyId,publicKeyRawHex});
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs,rate:50,paused:false,revision:2})};
 const init=await ensureC38GeneratedMember(env,{...stamp,ordinal,rangeApprovalId:approvalId},c38IdentityLifecycleAuthority);
 assert.ok(init.ok,init.code);
 let m=init.member;
 const p={...stamp,worldMs,ordinal,cid:m.registeredCid,generation:1,populationReference:m.populationReference};
 async function put(type,data){
  const req={...p,expectedRevision:m.overlayRevision,requestId:'req-'+m.overlayRevision,proofId:'proof-'+m.overlayRevision,type,data};
  const proof=await formalPopEventProofDescriptor(req,eventOwner);
  db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
   .run(epochId,epochAt,proof.proofId,proof.kind,ordinal,p.cid,1,proof.expectedRevision,worldVersion,proof.payloadHash,proof.authorityDomain);
  const saved=await appendFormalPopEvent(d1,req,eventOwner);assert.ok(saved.ok,saved.code);m=saved.member;
 }
 const appointment={assignmentId:'existing-work',employerId:'existing-employer',sector:6,roleKey:'base:0'};
 await put('life-state',{lifeState:'active',age:ageFromC38Birth(Date.UTC(1990,0,1),worldMs)});
 await put('residence',{district:m.baselineDistrict,homeId:'home-one'});
 await put('household',{householdId:'family-one'});
 await put('appointment',appointment);
 const scope={...stamp,worldMs,manifestId,sourceIdentityRoot:archive.identityRoot,allocationHash:manifest.allocationHash,
  baseRangePlanHash:plan.planHash,appendTrancheId:'8'.repeat(64)};
 const query={...scope,firstOrdinal:ordinal,count:1,city:m.baselineCity,originDistrict:m.baselineDistrict,campaignId:'test',partitionId:'fixture-single'};
 return {p,query,scope,appointment,put};
}

test('signed C38 local day, household, current shift and fresh receipt checks',{skip:process.env.NATIONAL_WORK_UPSTREAM!=='1'},async t=>{
 const [daily,household,assessment,funded]=await Promise.all(['formal-npc-day-plan','pop-formal-generated-household','formal-job-assessment-batch','formal-funded-vacancy-provider'].map(n=>import('./world63-'+n+'.mjs')));
 const fixture=createIsolatedDayFixture(daily,isolatedDayAuthority);t.after(fixture.close);
 const {env}=fixture,{p,query,scope,appointment,put}=await signedResident(env);
 let current=true;
 const owners={
  readVerifiedHome:s=>({...s,source:'formal-residence-household-owner',committed:true,receiptId:'home-proof',currentHomeVerified:true,siteId:'door'}),
  readVerifiedWorkShift:s=>({...s,...appointment,source:'formal-employment-shift-owner',committed:true,receiptId:'shift-proof',
   canSchedule:current,siteId:'desk',from:worldMs+1000,to:worldMs+90000}),
  readVerifiedShoppingNeed:s=>({...s,source:'formal-household-shopping-budget-owner',committed:true,receiptId:'shopping-proof',
   siteId:'shop',from:worldMs+120000,to:worldMs+180000,needVerified:true,budgetVerified:true,quoteVerified:true,availableBudget:12,quotedPrice:9})
 };
 const request={...p,requestId:'isolated-day'};
 assert.equal((await fixture.schedule(request,owners,Symbol())).ok,false);
 const saved=await fixture.schedule(request,owners,isolatedDayAuthority);assert.ok(saved.ok,saved.code);
 assert.equal((await fixture.schedule(request,owners,isolatedDayAuthority)).replayed,true);
 // The fixture is first-tranche only. Supply its single signed member to
 // the batch port; the nationwide append activation is intentionally absent.
 const batch={ok:true,contract:'formal-pop-identity-batch-v1',scope,firstOrdinal:p.ordinal,count:1,originDistrict:query.originDistrict,
  batchReceipt:'a'.repeat(64),writes:0,actualEmploymentAdded:0,rows:[{ordinal:p.ordinal,registeredCid:p.cid,generation:1,admissionSource:'first-batch-range-v1',
   materialized:true,lifeState:'active',adultQualification:{source:'verified-c38-current-birth',adult:true,worldMs},currentOccupation:appointment}]};
 owners.identityReaders={readIdentityBatch:()=>batch,verifyIdentityBatch:v=>v===batch?{ok:true,batchReceipt:v.batchReceipt}:null};
 const reader=createNationalWorkIntents(env,{daily,household,assessment,funded},owners,nationalWorkIntentAuthority);
 env.db.exec('PRAGMA query_only=ON');
 const r=await reader.readPartition(query);assert.ok(r.ok,r.code);
 const [plan]=r.plans;assert.equal(plan.household?.householdId,'family-one');
 assert.equal(plan.application,null);assert.equal(plan.daily?.planId,request.requestId);
 assert.deepEqual(plan.daily.tasks.map(t=>t.kind),['work-check-in','shopping-review-and-travel','home-rest']);
 assert.equal((await reader.readPartition(query)).digest,r.digest);
 current=false;
 const changed=await reader.readPartition(query);
 assert.deepEqual(changed.plans[0].daily.rejected,['work-check-in']);assert.notEqual(changed.digest,r.digest);
 env.db.exec('PRAGMA query_only=OFF');await put('leave',{assignmentId:appointment.assignmentId});
 assert.equal((await reader.readPartition(query)).ok,false);
 batch.rows[0].currentOccupation=null;
 const {approval,revoke,funds}=await fundedPost(env,funded,p,scope);
 owners.deploymentApproval=approval;
 owners.readApplicantState=s=>({...s,source:'formal-npc-applicant-state-owner',committed:true,receiptId:'applicant',age:ageFromC38Birth(Date.UTC(1990,0,1),worldMs),active:true,currentOccupation:null,available:true,seekingEmployment:true,minimumPay:10,preferredSectors:[6]});
 env.db.exec('PRAGMA query_only=ON');
 const missing=await reader.readPartition(query);
 assert.equal(missing.plans[0].status,'selection-unverified');assert.equal(missing.plans[0].application,null);
 env.db.exec('PRAGMA query_only=OFF');installReview(env.db);env.db.exec('PRAGMA query_only=ON');
 const sought=await reader.readPartition(query);
 assert.ok(sought.ok,sought.code);assert.equal(sought.plans[0].status,'seeking');
 assert.equal(sought.plans[0].daily,null);
 assert.equal(sought.plans[0].application?.offerId,'open-job');
 assert.equal((await reader.readPartition(query)).digest,sought.digest);
 const {siteId,shiftStart,shiftEnd}=sought.plans[0].application;
 // Isolate alternate ledger states without deleting immutable proposals.
 const other={ordinal:p.ordinal+1,cid:'another'};
 for(const [claim,status,allowed] of [
  [p,'review-pending',false],
  [{...other,offerId:'open-job'},'seeking',false],
  [{...other,funds},'seeking',false],
  [{...other,funds:{employerId:funds.employerId}},'seeking',false],
  [{...other,siteId,shiftStart,shiftEnd},'seeking',false],
  [{...other,siteId,shiftStart:shiftEnd,shiftEnd:shiftEnd+1000},'seeking',true]
 ]){
  env.db.exec('PRAGMA query_only=OFF; SAVEPOINT alternate');
  holdReview(env.db,scope,claim);
  env.db.exec('PRAGMA query_only=ON');
  const v=await reader.readPartition(query);
  assert.ok(v.ok,v.code);assert.equal(v.plans[0].status,status);
  assert.deepEqual(v.plans[0].application,allowed?sought.plans[0].application:null);
  env.db.exec('PRAGMA query_only=OFF; ROLLBACK TO alternate; RELEASE alternate');
 }
 revoke();
 assert.equal((await reader.readPartition(query)).plans[0].application,null);
});

async function fundedPost(env,funded,p,scope){
 const {db}=env;
 db.exec(`CREATE TABLE world63_npc_wage_reservations(reservation_id,firm_key,amount,principal_key);
  CREATE TABLE world63_npc_wage_reservation_releases(reservation_id);
  CREATE TABLE world63_npc_work_completion(reservation_id,completion_id);
  CREATE TABLE society_npc_economic_authorizations(proof_id,kind,principal_key,delta,request_id);`);
 for(const part of ['formal-job-choice','formal-entry-employer','formal-funded-vacancy-evidence'])
  db.exec(readFileSync(new URL('./world63-'+part+'-candidate.sql',import.meta.url),'utf8'));
 const legacy=identity('civic-2010');
 const shiftStart=Array.from({length:287},(_,i)=>worldMs+(i+1)*300000).find(start=>{
  let t=start;
  for(let n=0;n<32&&t<start+shiftMs;n++){
   const phase=routinePhase(legacy,t,delayAt(undefined,t));
   if(phase.index<=1)return false;
   t+=Math.ceil(phase.remainingMs);
  }
  return t>=start+shiftMs;
 });
 const siteId='district-33-6:1/base-0',roleKey='base:0',shiftEnd=shiftStart+shiftMs,rangeApprovalId='work-intents-fixture';
 const post={source:'world63-formal-npc-entry-employer-v1',employerUid:'npc-entry-employer:402',ordinal:p.ordinal,requestId:'open-job',
  baseRole:0,siteId,roleKey,shiftStart,shiftEnd,rangeApprovalId,issuedAt:worldMs,budgetPlan:{kind:'conditional-entry-earmark-no-wage-claim',amount:12},
  demandProof:{source:'player-shop-ledger-v1',reference:'sale',at:worldMs-100,price:8}};
 db.prepare("INSERT INTO society_entities VALUES('firms','402',8,?)").run(JSON.stringify({city:33,sector:6,name:address(33,6).name,owner:null,open:true,hiring:true,
  cash:50,stock:10,staff:[],positions:18,formalPopPosts:[post]}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,0,8,?)').run(post.employerUid,post.requestId,JSON.stringify({type:'works',op:'formal-post-generated',
  roleIndex:0,city:33,firm:402,request:post.requestId,demandReceiptId:'sale',ordinal:p.ordinal,shiftStart,shiftEnd,roleKey,rangeApprovalId}),worldMs);
 db.exec('UPDATE society_world SET version=8');scope.worldVersion=8;
 const approval={verifiedFormalDatabase:true,formalDatabaseHash:'b'.repeat(64),approvalId:'local-only',
  schemaHash:await funded.formalFundedVacancySchemaHash(env.XILE_DB,funded.formalFundedVacancyAuthority),keys:{}};
 const {worldMs:approvedWorldMs,worldVersion:approvedWorldVersion,...ids}=scope;
 const grant={...ids,approvedWorldVersion,approvedWorldMs,formalDatabaseHash:approval.formalDatabaseHash,issuedRealMs:Date.now()-1,expiresRealMs:Date.now()+60000,
  targetOrdinal:p.ordinal,targetCid:p.cid,generation:1,firmKey:'402',firmRevision:8,sector:6,roleIndex:0,roleKey,siteId,shiftStart,shiftEnd,
  employerId:'formal-unit:'+createHash('sha256').update(JSON.stringify([epochId,epochAt,'402'])).digest('hex'),wageQuote:12,offerId:post.requestId,requiredPass:0,catalogRequires:0};
 grant.holdId=await funded.formalFundedVacancyHoldId(grant);
 const proofs={};
 for(const [domain,payload] of Object.entries({
  worksite:{receipt:'verified-station'},budget:{receipt:'budget',budgetId:grant.holdId,approvedAvailable:12},
  recruitment:{receipt:'hire',offerReceipt:'offer',demandReceipt:'sale',qualificationKind:'verified-zero-exam',qualificationCode:null}})){
  const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),issuerKeyId=domain+'-test';
  approval.keys[domain]={id:issuerKeyId,publicKey:hex(await crypto.subtle.exportKey('raw',k.publicKey))};
  const signature=hex(await crypto.subtle.sign('Ed25519',k.privateKey,funded.formalFundedVacancyProofBytes(grant,domain,payload,issuerKeyId)));
  proofs[domain]={issuerKeyId,payload,signature};
 }
 db.prepare('INSERT INTO world63_formal_vacancy_hold_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(grant.holdId,post.requestId,epochId,epochAt,p.ordinal,p.cid,1,'402',8,siteId,shiftStart,shiftEnd,12,8,worldMs,JSON.stringify(grant),JSON.stringify(proofs));
 return {approval,funds:{...proofs.budget.payload,employerId:grant.employerId,firmKey:grant.firmKey,firmRevision:grant.firmRevision},
  revoke:()=>db.prepare("INSERT INTO world63_formal_vacancy_hold_revocation_v1 VALUES(?,'revoked',8,?)").run(grant.holdId,worldMs)};
}
