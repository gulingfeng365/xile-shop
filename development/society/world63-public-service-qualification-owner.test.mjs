import {exerciseQualificationRefusalBrowser} from './world63-public-service-qualification-browser-fixture.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {buildC38Allocation,allocationResolver} from './world63-c38-compact-allocation.mjs';
import {bridgeHash,bridgeManifestBytes,identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {createC38OriginIdentityRead,ageFromC38Birth,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {c38AllocationApprovalAuthority,commitFormalC38AllocationApproval,readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {ensureC38GeneratedMember,c38IdentityLifecycleAuthority} from './world63-c38-formal-allocation-owner.mjs';
import {formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {publicServiceApplicantAuthority as Q,publicServiceQualificationAuthority as R,readPublicServiceExam,issuePublicServiceQualification,readVerifiedPublicServiceEligibility,readPublicServiceMotionBoundary} from './world63-public-service-qualification-owner.mjs';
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
test('actual signed C38 fixture, server-graded voluntary public-service application and strict committed proof owner',async t=>{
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
 raw.exec(readFileSync(new URL('./world63-public-service-qualification-candidate.sql',import.meta.url),'utf8'));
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
 // Synthetic actual employer transaction source fixture only. The existing
 // #688 manager post action is a separate candidate; this reproduces exact
 // immutable receipt and formal saved unit shape, not an official post.
 const createPost=(member,sector,role,request,shiftStart)=>{
  const firmKey=String(sector),f=JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id=?").get(firmKey).body),employerId='formal-unit:'+createHash('sha256').update(JSON.stringify([epochId,epochAt,firmKey])).digest('hex'),siteId='district-0-'+sector+':1/base-1',shiftEnd=shiftStart+300000;
  const post={requestId:request,employerUid:manager.id,managerCid:'fixture-manager-cid',managerGeneration:1,ordinal:member.ordinal,rangeApprovalId:approvalId,roleKey:role,siteId,shiftStart,shiftEnd,issuedAt:now};
  f.formalPopPosts=[...(f.formalPopPosts??[]),post];const version=raw.prepare('SELECT version FROM society_world').get().version+1;
  const cmd={type:'works',op:sector===0?'municipal-post-generated':'education-post-generated',request,city:0,ordinal:member.ordinal,rangeApprovalId:approvalId,roleKey:role,shiftStart,shiftEnd};
  raw.exec('BEGIN');raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(manager.id,request,JSON.stringify(cmd),0,version,now);raw.prepare("UPDATE society_entities SET body=?,revision=? WHERE kind='firms' AND entity_id=?").run(JSON.stringify(f),version,firmKey);raw.prepare('UPDATE society_world SET version=?').run(version);raw.exec('COMMIT');
  return {...scope,ordinal:member.ordinal,cid:member.registeredCid,generation:1,populationReference:member.populationReference,worldVersion:7,worldMs:now,city:0,employerId,employerUid:manager.id,postReceipt:request,rangeApprovalId:approvalId,roleKey:role,siteId,shiftStart,shiftEnd,requestId:'exam-'+request};
 };
 const q=createPost(m,0,'extra:registry-clerk','fixture-municipal-job',now+600000),bad=createPost(minor,0,'extra:archives-clerk','fixture-minor-job',now+1000000),edu=createPost(m,5,'extra:primary-teacher','fixture-education-job',now+2000000),decline=createPost(m,5,'extra:school-librarian','fixture-decline-job',now+3000000),educationPass=createPost(m,5,'extra:assistant-teacher','fixture-education-foundation-job',now+4000000);
 const answers=async q=>{const p=await readPublicServiceExam(q,Q);assert.ok(p);assert.ok(p.questions.every(x=>!('answer' in x)));const seed=createHash('sha256').update(JSON.stringify([q.epochId,q.epochAt,q.cid,q.generation,q.postReceipt,p.paperVersion])).digest('hex');return p.questions.map((_,i)=>parseInt(seed.slice(2*i,2*i+2),16)%3)};
 for(const x of [q,bad,edu,decline,educationPass])x.worldVersion=raw.prepare('SELECT version FROM society_world').get().version;
 const right=await answers(q),wrong=(await answers(edu)).map(x=>(x+1)%3),before=raw.prepare('SELECT count(*) n FROM society_pop_events').get().n,bank=raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
 assert.equal((await issuePublicServiceQualification(env,q,{choice:'apply',choiceReceipt:'fixture-choice-unauthorized',answers:right},Symbol())).ok,false);
 assert.equal((await issuePublicServiceQualification(env,{...q,postReceipt:'no-real-post'},{choice:'apply',choiceReceipt:'fixture-no-post',answers:right},Q)).ok,false);
 assert.equal((await issuePublicServiceQualification(env,bad,{choice:'apply',choiceReceipt:'fixture-minor-choice',answers:await answers(bad)},Q)).ok,false);
 const refused=await issuePublicServiceQualification(env,edu,{choice:'apply',choiceReceipt:'fixture-education-choice',answers:wrong},Q);assert.equal(refused.ok,true,JSON.stringify(refused));assert.equal(refused.score,0);assert.equal(refused.passed,false);
 const issued=await issuePublicServiceQualification(env,q,{choice:'apply',choiceReceipt:'fixture-municipal-choice',answers:right},Q);assert.equal(issued.ok,true,JSON.stringify(issued));assert.equal(issued.score,4);assert.equal(issued.passed,true);assert.equal(issued.authorizesEmployment,false);
 assert.equal((await issuePublicServiceQualification(env,q,{choice:'apply',choiceReceipt:'fixture-municipal-choice',answers:right},Q)).replayed,true);
 assert.equal((await issuePublicServiceQualification(env,q,{choice:'decline',choiceReceipt:'fixture-municipal-choice',answers:[]},Q)).ok,false);
 const h=await bound.bridge.lookup({formalOrdinal:ordinal},identityBridgeAuthority),elig={...q,receiptId:q.requestId,c38ManifestId:committed.manifestId,sourceBirthMs:h.sourceBirthMs,age:ageFromC38Birth(h.sourceBirthMs,clock),authoritativeWorldMs:clock};
 assert.equal((await readVerifiedPublicServiceEligibility(env,elig,R))?.qualificationVerified,true);clock=q.shiftEnd;assert.equal(await readVerifiedPublicServiceEligibility(env,{...elig,authoritativeWorldMs:clock},R),null);clock=now;assert.equal(await readVerifiedPublicServiceEligibility(env,{...elig,siteId:'forged-site'},R),null);assert.equal(await readVerifiedPublicServiceEligibility(env,{...elig,age:40},R),null);assert.equal(await readVerifiedPublicServiceEligibility(env,elig,Symbol()),null);
 assert.equal(await readVerifiedPublicServiceEligibility(env,{...elig,...edu,receiptId:edu.requestId},R),null);
 const ep=await issuePublicServiceQualification(env,educationPass,{choice:'apply',choiceReceipt:'fixture-edu-foundation-choice',answers:await answers(educationPass)},Q);assert.equal(ep.passed,true);assert.equal(ep.professionalCredentialRequired,true);assert.equal(ep.professionalCredentialVerified,null);assert.equal(await readVerifiedPublicServiceEligibility(env,{...elig,...educationPass,receiptId:educationPass.requestId},R),null);
 const boundary=await readPublicServiceMotionBoundary(env,q,R);assert.equal(boundary.lastStreetReceipt.receiptId,'fixture-street-anchor');assert.equal(boundary.interiorAttendanceProof,null);assert.equal(boundary.authorizesAttendance,false);assert.equal(boundary.authorizesPay,false);assert.ok(!JSON.stringify(boundary).includes('"x"'));
 assert.equal((await readPublicServiceMotionBoundary(env,{...q,cid:'forged'},R)).lastStreetReceipt,null);
 await exerciseQualificationRefusalBrowser(env,decline,t);
 assert.equal(raw.prepare('SELECT count(*) n FROM world63_public_service_qualification_receipts').get().n,4);assert.equal(raw.prepare('SELECT count(*) n FROM society_pop_events').get().n,before);assert.deepEqual(raw.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),bank);
 raw.prepare('UPDATE society_world SET version=version+1').run();assert.equal(await readVerifiedPublicServiceEligibility(env,elig,R),null);assert.equal((await readVerifiedPublicServiceEligibility(env,{...elig,worldVersion:elig.worldVersion+1},R))?.qualificationVerified,true);
 t.diagnostic(JSON.stringify({actualCandidateAssessmentScore:4,educationFailedScore:0,minorDenied:true,duplicateReplay:true,forgedSiteDenied:true,staleWorldDenied:true,streetReceiptNotIndoor:true,proofRows:4,educationPassWithoutCredentialDenied:true,expiredShiftDenied:true,actualChromiumFixtureRefusal:true,appointmentWrites:0,wages:0,productionWrites:0}));
});

