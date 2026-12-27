import {autonomousNpcJobAuthority as AJob,runAutonomousNpcJobChoices} from './world63-formal-autonomous-job-controller.mjs';
import {createServer} from 'node:http';import {spawn} from 'node:child_process';
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {buildC38Allocation,allocationResolver} from './world63-c38-compact-allocation.mjs';
import {bridgeHash,bridgeManifestBytes,identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {createC38OriginIdentityRead,ageFromC38Birth,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {c38AllocationApprovalAuthority,commitFormalC38AllocationApproval,readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {ensureC38GeneratedMember,c38IdentityLifecycleAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';

import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {identity,routinePhase} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
import {sweepGeneratedAdmission} from './world63-pop-formal-generated-admission-sweep.mjs';
import {formalPopDurableAuthority as D,readFormalPopMember,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000,approvalId='fixture-only-600k',scope={epochId,epochAt};
const api='/api/world/world63/society',base='https://fixture-generated-municipal.invalid';
test('actual signed C38 fixture autonomous job selection and explicit employer-owner formal event',async t=>{
 const env=sandbox(),raw=env.db,db=env.XILE_DB,manager=await guest(raw),other=await guest(raw);t.after(()=>raw.close());
 raw.exec(readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8')+readFileSync(new URL('./world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8')+readFileSync(new URL('./world63-c38-formal-allocation-candidate.sql',import.meta.url),'utf8'));
 const s=create(now);Object.assign(s.people[manager.id]={...newBlankPlayer()}, {cid:'fixture-manager-cid',generation:1,firm:0,role:4,work:{done:false,offSite:false,last:now,elapsed:100}});
 s.people[other.id]={...newBlankPlayer(),cid:'fixture-other-cid',generation:1};s.firms[0].staff=[manager.id];s.labour={};s.seeking={};
 raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);db.batch(writeState(db,s,7));
 raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const plan=await describeGeneratedAdmissionApproval(db,{...scope,worldVersion:7,operatorUid:manager.id,approvalId},A);assert.ok(plan);
 const sweep=await sweepGeneratedAdmission(plan.planJson);assert.equal(sweep.checkedGenerated,600000);
 raw.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,approvalId,manager.id,7,plan.planJson,plan.planHash,sweep.collisionSweepSha);
 assert.equal((await activateGeneratedAdmission(db,{...scope,worldVersion:7,operatorUid:manager.id,approvalId,planHash:plan.planHash},A)).ok,true);
 const ranges=flattenGeneratedAdmissionRanges(JSON.parse(plan.planJson)),ordinal=ranges[0].first,minorOrdinal=ordinal+1,old=await readGeneratedAdmission(db,{...scope,ordinal},A);assert.equal(old.materialized,false);assert.ok(minorOrdinal<=ranges[0].last);
 const districts=JSON.parse(plan.planJson).districts,allocation=buildC38Allocation({districts,readHousehold:o=>o-1}),mapping=allocationResolver(allocation,districts);
 const minorSource=mapping.fromFormal(minorOrdinal).sourceOrdinal,adultSource=mapping.fromFormal(ordinal).sourceOrdinal;
 const sourceCutoff=1799643629042,adultBirth=Date.UTC(2009,0,13)-8*3600000,minorBirth=Date.UTC(2017,0,1)-8*3600000;
 const archive={verified:true,active:true,permanent:true,scope:'nationwide-referendum-only',namespace:'political-cid',population:25000000,registered:19176433,manifest:'1'.repeat(64),identityRoot:'2'.repeat(64),catalogManifest:C38_CATALOG_MANIFEST,cutoffWorldMs:sourceCutoff,fence:{rule:'c38-adult-resident/2',eventHighWater:0,birthHighWater:0,districts:[0,1,2,3,4,5,6,7]}};
 const keyPair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']),hex=x=>Buffer.from(x).toString('hex'),publicKeyRawHex=hex(await crypto.subtle.exportKey('raw',keyPair.publicKey)),keyHash=createHash('sha256').update(Buffer.from(publicKeyRawHex,'hex')).digest('hex');
 const manifest={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:sourceCutoff,epochId,epochAt,rangePlanHash:plan.planHash,allocationHash:await bridgeHash(allocation),population:25000000,admitted:600000,geography:'new-authorized-world63-assignment-not-historical-voting-geography',ownerKeyId:'formal-c38-allocation-v1-'+keyHash.slice(0,32),approvalId:'fixture-c38-new-identity-owner',issuedAt:Date.now()-1000};
 const signature=hex(await crypto.subtle.sign('Ed25519',keyPair.privateKey,bridgeManifestBytes(manifest))),committed=await commitFormalC38AllocationApproval(db,{manifest,signature,publicKeyRawHex,allocation,operatorUid:manager.id,approvedWorldVersion:7,nowMs:Date.now(),readVerifiedArchive:async()=>archive},c38AllocationApprovalAuthority);assert.equal(committed.ok,true,JSON.stringify(committed));
 const sourceScope={domain:manifest.domain,scope:manifest.scope,manifestId:committed.manifestId,sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:sourceCutoff};
 // An explicit isolated C38 source fixture, no historical political record or
 // production personal data. The exact pinned private RPC reader validates it.
 const source={pins:{schema:'c38-census-1',total:25000000,sourceCount:37881356,manifestDigest:C38_CATALOG_MANIFEST,adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',purpose:'signed-fictional-census-baseline-only',officialVoting:false,liveState:false},read(o,w){const uid='PN'+String(o).padStart(9,'0'),birthMs=o===minorSource?minorBirth:adultBirth,age=ageFromC38Birth(birthMs,w);return {ordinal:o,uid,worldMs:w,total:25000000,schema:'c38-census-1',profile:{cid:uid,sourceIndex:o-1,householdIndex:o-1,birthMs,age,adult:age>=18,aliveInBaseline:true,district:(o-1)%8,occupation:'historical-fixture-not-job-proof',education:'historical-fixture-not-qualification'}}}};
 const origin=createC38OriginIdentityRead({source,approvedScope:sourceScope});env.C38_FORMAL_ORIGIN={readIdentity:origin.readIdentity,readArchiveReceipt:async()=>archive};env.WORLD63_C38_ALIAS_SCOPE=JSON.stringify({manifestId:committed.manifestId,ownerKeyId:manifest.ownerKeyId,publicKeyRawHex});

 const bound=await readFormalC38Bridge(env);assert.ok(bound);
 let clock=now;Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:manager.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:clock,paused:false,rate:50,revision:2})}});
 raw.exec(readFileSync(new URL('./world63-formal-job-choice-candidate.sql',import.meta.url),'utf8'));
 const materialize=async ord=>{
  const x=await ensureC38GeneratedMember(env,{...scope,ordinal:ord,worldVersion:7,rangeApprovalId:approvalId},c38IdentityLifecycleAuthority);assert.ok(x.ok,JSON.stringify(x));
  const m=x.member,ev={...scope,ordinal:ord,populationReference:m.populationReference,cid:m.registeredCid,generation:1,expectedRevision:m.overlayRevision,worldVersion:7,worldMs:now,type:'life-state',data:{lifeState:'active',age:ord===minorOrdinal?10:18},requestId:'fixture-life-'+ord,proofId:'fixture-life-proof-'+ord};
  const proof=await formalPopEventProofDescriptor(ev,D);assert.ok(proof);
  raw.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
  const result=await appendFormalPopEvent(db,ev,D);assert.ok(result.ok,JSON.stringify(result));return result.member;
 };
 // Explicit synthetic street anchor fixture recorded through the actual
 // motion schema trigger before materialization; no indoor or real commute.
 raw.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 raw.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'generated-npc',String(ordinal),old.registeredCid,1,'fixture-street-anchor',-1,'generated-scene-anchor',7,now,Date.now(),'f'.repeat(64),100,100,100,100,'fixture-explicit-model-anchor','f'.repeat(64));
 const m=await materialize(ordinal),minor=await materialize(minorOrdinal);
 raw.exec(readFileSync(new URL('./world63-pop-append-tranche-candidate.sql',import.meta.url),'utf8'));
 const q=(x,id)=>({...scope,ordinal:x.ordinal,cid:x.registeredCid,generation:1,populationReference:x.populationReference,worldVersion:7,worldMs:now,requestId:id});
 // Missing residence/household never invents one.

 async function addEvent(member,type,data){
  const n=member.overlayRevision+1,ev={...q(member,'fixture-'+type+'-'+member.ordinal),expectedRevision:member.overlayRevision,proofId:'fixture-proof-'+type+'-'+member.ordinal,type,data};
  const proof=await formalPopEventProofDescriptor(ev,D);assert.ok(proof);
  raw.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
  const r=await appendFormalPopEvent(db,ev,D);assert.ok(r.ok,JSON.stringify(r));assert.equal(r.member.overlayRevision,n);return r.member;
 }
 const settled=async x=>addEvent(await addEvent(x,'residence',{district:x.baselineDistrict,homeId:'fixture-home-'+x.ordinal}),'household',{householdId:'fixture-house-'+x.ordinal});
 const adult=await settled(m),schoolchild=await settled(minor),today=Math.floor((now+28800000)/86400000),dayStart=today*86400000-28800000;
 const aq=q(adult,'daily-adult'),mq=q(schoolchild,'daily-school'),site='fixture-home-entrance';
 const t1=now+600000,t2=now+1200000,t3=now+1800000,t4=now+2400000;
 assert.ok(t4<dayStart+86400000);
 // Real game employer rows and committed manager transaction fixture; only
 // independent synthetic proof owner receipts permit selection.
 const firmKey='0',roleIndex=1,roleKey='extra:registry-clerk',siteId='fixture-municipal-station',postReceipt='fixture-actual-managed-shift',shiftStart=t3,shiftEnd=t4;
 const firm=JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(firmKey).body);Object.assign(firm,{open:true,hiring:true,sealed:false,cash:100});firm.formalPopPosts=[{requestId:postReceipt,ordinal:adult.ordinal,employerUid:manager.id,rangeApprovalId:approvalId,roleKey,baseRole:roleIndex,siteId,shiftStart,shiftEnd,issuedAt:now}];
 raw.exec("BEGIN");raw.prepare("UPDATE society_entities SET body=?,revision=8 WHERE kind='firms' AND entity_id=?").run(JSON.stringify(firm),firmKey);raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(manager.id,postReceipt,JSON.stringify({type:'works',op:'municipal-post-generated',city:0,ordinal:adult.ordinal,request:postReceipt,rangeApprovalId:approvalId,roleKey,shiftStart,shiftEnd}),0,8,now);raw.prepare("UPDATE society_world SET version=8").run();raw.exec("COMMIT");aq.worldVersion=8;mq.worldVersion=8;
 const offer={...aq,firmKey,roleIndex,roleKey,postReceipt},alt={...aq,firmKey:'7',roleIndex:0,roleKey:'base:0',postReceipt:null},minorOffer={...mq,firmKey,roleIndex,roleKey,postReceipt};
 const employerId='formal-unit:'+createHash('sha256').update(JSON.stringify([epochId,epochAt,firmKey])).digest('hex');
 raw.exec('CREATE TABLE fixture_autonomous_domain_receipts(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
 const insert=(id,obj)=>raw.prepare('INSERT INTO fixture_autonomous_domain_receipts VALUES(?,?)').run(id,JSON.stringify(obj)),read=id=>{const r=raw.prepare('SELECT body FROM fixture_autonomous_domain_receipts WHERE id=?').get(id);return r?JSON.parse(r.body):null};
 const state={...offer,source:'formal-npc-applicant-state-owner',committed:true,receiptId:'adult-need-and-preference',age:18,active:true,currentOccupation:null,available:true,seekingEmployment:true,minimumPay:1,preferredSectors:[0,7]};
 insert('state-'+adult.ordinal,state);
 insert('state-'+schoolchild.ordinal,{...state,...minorOffer,receiptId:'minor',age:10});
 const common={...offer,employerId,siteId,shiftStart,shiftEnd,committed:true};
 const wage=(await import('../../site/city2d-jobs.js')).jobAt(firm,roleIndex).pay;
 for(const p of [{...common,receiptId:'qualification',source:'formal-employment-eligibility',qualificationVerified:true,available:true,accepted:true},{...common,receiptId:'worksite',source:'formal-worksite-shift-owner',actualSiteVerified:true,legacyWindowClear:true,slotReserved:true},{...common,receiptId:'budget',source:'formal-employer-budget-owner',available:100,observedCash:100,wageQuote:wage,reserved:true}])insert(p.receiptId,p);
 const readers={readApplicantState:async q=>read('state-'+q.ordinal),readCandidateProofReferences:async q=>({...q,qualificationReceipt:'qualification',worksiteReceipt:'worksite',budgetReceipt:'budget'}),readVerifiedQualification:async q=>read(q.receiptId),readVerifiedWorksite:async q=>read(q.receiptId),readVerifiedBudget:async q=>read(q.receiptId)};
 const beforeEvents=raw.prepare('SELECT count(*) n FROM society_pop_events').get().n,bank=JSON.stringify(raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all()),currentCash=()=>JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='0'").get().body).cash;
 assert.equal((await runAutonomousNpcJobChoices(db,[offer],readers,Symbol())).ok,false);
 assert.equal((await runAutonomousNpcJobChoices(db,Array(33).fill(offer),readers,AJob)).ok,false);
 const result=await runAutonomousNpcJobChoices(db,[alt,offer,minorOffer],readers,AJob);
 assert.ok(result.ok,JSON.stringify(result));assert.equal(result.consideredCharacters,2);
 const chosen=result.outcomes.find(x=>x.ordinal===adult.ordinal),rejected=result.outcomes.find(x=>x.ordinal===schoolchild.ordinal);
 assert.equal(chosen.decision,'candidate-selected',JSON.stringify(chosen));assert.equal(chosen.authorizesEmployment,false);assert.equal(chosen.autonomous,true);assert.equal(rejected.code,'actual-applicant-state-unverified');
 assert.ok(chosen.selectionContract?.requiresFreshDomainRevalidation);assert.equal(chosen.selectionContract.postReceipt,postReceipt);
 const replay=await runAutonomousNpcJobChoices(db,[offer,alt],readers,AJob);assert.equal(replay.outcomes[0].receiptId,chosen.receiptId);assert.equal(replay.outcomes[0].replayed,true);assert.equal(raw.prepare('SELECT count(*) n FROM world63_formal_job_choice_receipts').get().n,1);
 assert.equal(raw.prepare('SELECT count(*) n FROM society_pop_events').get().n,beforeEvents);
 // Separately authorized synthetic employer owner: re-read exact selected
 // receipt and independent proofs, then exercise canonical durable appointment.
 // This is not a production employer/credential owner or actual attendance.
 const c=chosen.selectionContract,receipt=raw.prepare('SELECT * FROM world63_formal_job_choice_receipts WHERE request_id=?').get(chosen.receiptId);
 assert.equal(receipt.outcome,'candidate-selected');assert.equal(c.employerId,employerId);assert.equal(c.cid,adult.registeredCid);assert.equal(currentCash(),100);
 for(const id of [c.qualificationReceipt,c.worksiteReceipt,c.budgetReceipt])assert.equal(read(id).committed,true);
 const ev={...aq,requestId:'fixture-employer-accept-selected',expectedRevision:adult.overlayRevision,proofId:'fixture-employer-appointment-proof',type:'appointment',data:{employerId,sector:0,roleKey,assignmentId:'fixture-assignment-'+adult.ordinal}};
 const proof=await formalPopEventProofDescriptor(ev,D);assert.ok(proof);
 raw.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
 const appointed=await appendFormalPopEvent(db,ev,D);assert.ok(appointed.ok,JSON.stringify(appointed));assert.equal(appointed.member.current.occupation.assignmentId,ev.data.assignmentId);assert.equal(appointed.member.current.attendance,null);
 assert.equal((await appendFormalPopEvent(db,ev,D)).replayed,true);assert.equal(raw.prepare('SELECT count(*) n FROM society_pop_events').get().n,beforeEvents+1);assert.equal(currentCash(),100);assert.equal(JSON.stringify(raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all()),bank);
 t.diagnostic(JSON.stringify({signedC38Fixture:true,boundedBatch:3,considered:2,autonomousDecisionRows:1,minorRejected:true,replayIdentical:true,isolatedEmployerOwnerAppointmentEvents:1,attendance:null,wages:0,productionWrites:0}));
});
