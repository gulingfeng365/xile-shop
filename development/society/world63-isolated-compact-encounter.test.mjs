// Actual isolated SQLite owner composition. C38 source/owner, actor and map
// coordinates below are synthetic; no real session, private data or remote writes.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as baseline from './world63-pop-generated-index.mjs';
import {populationBaselineV1} from './world63-pop-generated-baseline-v1.mjs';
import {createFormalGeneratedRangeRuntime} from './world63-pop-formal-generated-runtime.mjs';
import {createFormalC38PopulationRuntime} from './pop-c38-formal-runtime.mjs';
import {createFormalMotionEncounterRuntime} from './pop-formal-motion-encounter-runtime.mjs';
import {bridgeHash,bridgeManifestBytes} from './world63-c38-identity-bridge.mjs';
import {allocationResolver} from './world63-c38-compact-allocation.mjs';
import {createC38OriginIdentityRead,ageFromC38Birth,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {createAppendTrancheStore,generatedTrancheAuthority as T,appendApprovalManifestBytes,readAppendIdentityClearanceSnapshot} from './world63-pop-append-tranche-store.mjs';
import {compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {createCompactSimulationAdmission,compactSimulationAdmissionAuthority,compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash,ACTIVITY_POLICY} from './world63-pop-national-daily-activity.mjs';
import {createCompactIndividualProvenance,compactIndividualProvenanceAuthority as V} from './world63-pop-compact-individual-provenance.mjs';
import {createIsolatedCompactEncounter,isolatedCompactEncounterAuthority as I} from './world63-isolated-compact-encounter.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),hex=x=>Buffer.from(x).toString('hex'),first=(db,s,...a)=>db.prepare(s).bind(...a).first(),run=(db,s,...a)=>db.prepare(s).bind(...a).run();
const epochId='national-initial-world.formal.v2',epochAt=1802479753842,worldVersion=3591,scope={epochId,epochAt},worldMs=1804657137952,owner='fixture-authorized-maintainer',oldApproval='fixture-old-range',newApproval='fixture-append-range',cutoff=1799643629042;
function statements(f){const s=readFileSync(new URL(f,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),p=[...s.matchAll(/^(?:DROP TRIGGER|CREATE (?:TABLE|INDEX|VIEW|TRIGGER)) /gm)].map(x=>x.index);return p.map((at,i)=>s.slice(at,p[i+1]??s.length).trim())}
const source={pins:{schema:'c38-census-1',total:25000000,sourceCount:37881356,manifestDigest:C38_CATALOG_MANIFEST,adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',purpose:'signed-fictional-census-baseline-only',officialVoting:false,liveState:false},read(o,w){const cid='PN'+String(o).padStart(9,'0'),birthMs=w-800000000000,age=ageFromC38Birth(birthMs,w);return {ordinal:o,worldMs:w,uid:cid,total:25000000,schema:'c38-census-1',profile:{cid,sourceIndex:o-1,householdIndex:o-1,birthMs,age,district:o%8,occupation:'fixture',education:'fixture',adult:age>=18,aliveInBaseline:true}}}};

function wrap(native){
 let writes=0;
 const prepare=s=>{const t=native.prepare(s),kind=/^\s*(?:SELECT|WITH|PRAGMA)\b/i.test(s)?'read':'write',convert=a=>a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x);
   const stmt=a=>({kind,first:async()=>t.get(...convert(a))??null,all:async()=>({success:true,results:t.all(...convert(a))}),
    run:async()=>{if(kind!=='write')throw Error('unexpected read mode');const r=t.run(...convert(a));writes++;return {success:true,meta:{changes:Number(r.changes)}}}});
   return {...stmt([]),bind:(...a)=>stmt(a)}};
 return {prepare,async batch(rows){native.exec('BEGIN IMMEDIATE');try{const out=[];for(const r of rows)out.push(r.kind==='read'?await r.all():await r.run());native.exec('COMMIT');return out}catch(e){native.exec('ROLLBACK');throw e}},writes:()=>writes};
}
test('real signed C38 alias and original physical encounter owner; compact model never grants role authority', {timeout:300000},async t=>{
 const native=new DatabaseSync(':memory:');t.after(()=>native.close());const db=wrap(native);let processed=worldMs,clock=worldMs;
 const pop=createFormalGeneratedRangeRuntime(baseline),C38=createFormalC38PopulationRuntime(baseline,pop,{readClock:async()=>({worldMs:clock,paused:false})});
 const {describeGeneratedAdmissionApproval,readGeneratedAdmission,generatedAdmissionAuthority:G}=pop;
 const {commitFormalC38AllocationApproval,c38AllocationApprovalAuthority:C}=C38;
 const fixture=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'];
 for(const a of [...fixture,...statements('world63-pop-formal-durable-candidate.sql'),...statements('world63-pop-formal-generated-admission-candidate.sql'),...statements('world63-c38-formal-allocation-candidate.sql'),...statements('world63-formal-motion-encounter-candidate.sql').map(x=>x.startsWith('CREATE TRIGGER world63_formal_motion_guard ')?statements('world63-formal-direction-causal-millis-candidate.sql').at(-1):x)])native.exec(a);
 await run(db,'INSERT INTO users VALUES(?)',owner);await run(db,'INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now:worldMs,works:{},development:{}}));await run(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);
 await run(db,'INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const d=await describeGeneratedAdmissionApproval(db,{...scope,approvalId:oldApproval,operatorUid:owner,worldVersion},G);assert.ok(d);const plan=JSON.parse(d.planJson),oldPlanHash=d.planHash;
 await db.batch([db.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').bind(epochId,epochAt,oldApproval,owner,worldVersion,d.planJson,oldPlanHash,sha('isolated prior clearance')),db.prepare('INSERT INTO society_pop_generated_policy(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,generated_count,linked_old_count) VALUES(?,?,?,?,?,?,?,?,?)').bind(epochId,epochAt,oldApproval,owner,worldVersion,d.planJson,oldPlanHash,600000,0)]);
 const rangeMap=new Map(plan.districts.map(x=>[x.originDistrict,x.ranges]));let pos=1;const districts=populationBaselineV1.map(([originDistrict,city,pop])=>{const x={originDistrict,city,ordinalFirst:pos,ordinalLast:pos+pop-1,ranges:rangeMap.get(originDistrict)};pos+=pop;return x});const oldRangeHash=await bridgeHash(districts);assert.equal(oldRangeHash,'1c1873b80cec0e934974e302f41a791e9c64b2c4605d0c8762e89d91f02a0d9f');
 const allocation=JSON.parse(readFileSync(new URL('world63-c38-allocation-proposal-R530.json',import.meta.url),'utf8')),allocationHash=await bridgeHash(allocation),map=allocationResolver(allocation,districts);assert.equal(allocationHash,'59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280');
 const archive={verified:true,active:true,permanent:true,scope:'nationwide-referendum-only',namespace:'political-cid',population:25000000,registered:19176433,manifest:'3b82451f01288fd0d7e67bf9520a6af791d42a212283e892fba91f6930adaf10',identityRoot:'4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274',catalogManifest:source.pins.manifestDigest,cutoffWorldMs:cutoff};
 const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),publicKeyRawHex=hex(await crypto.subtle.exportKey('raw',k.publicKey)),manifest={domain:'formal-c38-population-allocation-v1',scope:'identity-alias-only',sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:cutoff,...scope,rangePlanHash:oldPlanHash,allocationHash,population:25000000,admitted:600000,geography:'new-authorized-world63-assignment-not-historical-voting-geography',ownerKeyId:'formal-c38-allocation-v1-'+sha(Buffer.from(publicKeyRawHex,'hex')).slice(0,32),approvalId:'fixture-C38',issuedAt:Date.now()-1000};
 const input={manifest,signature:hex(await crypto.subtle.sign('Ed25519',k.privateKey,bridgeManifestBytes(manifest))),publicKeyRawHex,allocation,operatorUid:owner,approvedWorldVersion:worldVersion,nowMs:Date.now(),readVerifiedArchive:async()=>archive};const approved=await commitFormalC38AllocationApproval(db,input,C);assert.ok(approved.ok,JSON.stringify(approved));const manifestId=approved.manifestId;
 const sourceScope={domain:manifest.domain,scope:manifest.scope,manifestId,sourceArchiveManifest:archive.manifest,sourceIdentityRoot:archive.identityRoot,sourceCatalogManifest:archive.catalogManifest,sourceCutoffWorldMs:cutoff},privateOrigin=createC38OriginIdentityRead({source,approvedScope:sourceScope}),env={XILE_DB:db,C38_FORMAL_ORIGIN:{readIdentity:privateOrigin.readIdentity,readArchiveReceipt:async()=>archive,readIdentityBatch:privateOrigin.readIdentityBatch,readIdentityBatchVerified:async q=>{const b=await privateOrigin.readIdentityBatch(q);return b?{...b,archiveReceipt:{...archive,historicalOnly:true,fence:{rule:"c38-adult-resident/2",eventHighWater:0,birthHighWater:0,districts:[0,1,2,3,4,5,6,7]}}}:null}},WORLD63_C38_ALIAS_SCOPE:JSON.stringify({manifestId,ownerKeyId:manifest.ownerKeyId,publicKeyRawHex})},bridge=(await C38.readFormalC38Bridge(env)).bridge;

 const ordinal=18447435,admission=await readGeneratedAdmission(db,{...scope,ordinal},G);assert.ok(admission?.formalRangeAdmitted);
 const cid='fixture-real-player',npcCid=admission.registeredCid,district=admission.originDistrict,origin=[7899625,8330276],target=[7899500,8330276],topology=sha(JSON.stringify(['formal-motion-topology-v1',epochId,epochAt,{}, {},[]]));
 await run(db,"INSERT INTO society_entities VALUES('people',?,1,?)",owner,JSON.stringify({cid,generation:1}));

 // Full exact original all-complement scope, staged and signed by a fixture-only owner.
 native.exec(readFileSync(new URL('world63-pop-append-tranche-candidate.sql',import.meta.url),'utf8'));
 const ak=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),ownerKeyId='isolated-append-owner',collisionSweepSha=sha('fixture-private-clearance'),real=Date.now();
 const ctx={verified:true,...scope,oldRangePlanHash:oldPlanHash,oldRangeHash,allocationHash,manifestId,sourceCatalogHash:source.pins.manifestDigest};
 const store=createAppendTrancheStore({db,now:()=>real,readTrustedContext:async()=>ctx,readTrustedOwnerKey:async id=>id===ownerKeyId?{active:true,domain:'world63-c38-append-tranche-v1',key:ak.publicKey}:null,
 readCollisionClearance:async q=>({verified:true,fullDomainPopulation:25000000,collisionSweepSha,identitySnapshotHash:q.identitySnapshotHash})});
 const staged=await store.stage({...scope,scopeKind:'all-complement'},T);assert.ok(staged.ok,JSON.stringify(staged));assert.equal(staged.shards,296);
 const snapshot=await readAppendIdentityClearanceSnapshot(db,T),payload={approvalId:'fixture-append',trancheId:staged.trancheId,...staged.scope,expectedWorldVersion:worldVersion,collisionSweepSha,identitySnapshotHash:snapshot.identitySnapshotHash,ownerKeyId,issuedAt:real-100,expiresAt:real+600000};
 assert.ok((await store.approve({payload,signature:hex(await crypto.subtle.sign('Ed25519',ak.privateKey,appendApprovalManifestBytes(payload)))},T)).ok);
 assert.ok((await store.activate({approvalId:payload.approvalId,activationId:'fixture-activate'},T)).ok);
 for(const f of ['world63-pop-compact-identity-review-candidate.sql','world63-pop-compact-simulation-admission-candidate.sql','world63-pop-initial-simulation-state-candidate.sql','world63-pop-national-daily-activity-candidate.sql'])native.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 const pins={...scope,manifestId,sourceIdentityRoot:archive.identityRoot,allocationHash,baseRangePlanHash:oldPlanHash,appendTrancheId:staged.trancheId};
 const review={...pins,campaignId:'fixture-review',originDistrict:district,firstOrdinal:ordinal,lastOrdinal:ordinal,approvalReceipt:'fixture-review'};
 review.campaignHash=await compactIdentityReviewCampaignHash(review);
 await run(db,'INSERT INTO world63_pop_compact_review_campaign_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',review.campaignId,...Object.values(pins),district,ordinal,ordinal,review.approvalReceipt,review.campaignHash);
 const ap={...review,approvalId:'fixture-admission',approvalReceipt:'fixture-admit'};ap.approvalHash=await compactSimulationAdmissionApprovalHash(ap);
 await run(db,'INSERT INTO world63_pop_simulation_admission_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',ap.approvalId,ap.campaignId,ap.campaignHash,district,ordinal,ordinal,ap.approvalReceipt,...Object.values(pins),ap.approvalHash);
 const admit=createCompactSimulationAdmission({c38:C38,readApprovedReviewScope:async()=>({...review,verified:true}),readApprovedSimulationScope:async()=>({...ap,verified:true})});
 const admitted=await admit.admit(env,{...pins,approvalId:ap.approvalId,campaignId:review.campaignId,originDistrict:district,firstOrdinal:ordinal,count:1,worldVersion,worldMs},compactSimulationAdmissionAuthority);
 assert.ok(admitted.ok,JSON.stringify(admitted));
 const init={initializationApprovalId:'fixture-init',receiptId:admitted.receiptId,approvalReceipt:'fixture-init',policyId:initialSimulationPolicyId,targetKind:'explicit-approved-national-range',selectionBitmapHex:'01',selectedCount:1};
 init.approvalHash=await formalInitializationApprovalHash(init);
 await run(db,'INSERT INTO world63_pop_initial_simulation_approval_v1 VALUES(?,?,?,?,?,?,?,?)',init.initializationApprovalId,init.receiptId,init.approvalReceipt,init.policyId,init.targetKind,new Uint8Array([1]),init.selectedCount,init.approvalHash);
 const state=createFormalPopulationStateInitializer({c38:C38,readApprovedInitializationScope:async()=>({...init,verified:true})});
 const initialized=await state.initialize(env,{...pins,receiptId:admitted.receiptId,initializationApprovalId:init.initializationApprovalId},formalPopulationStateAuthority);assert.ok(initialized.ok,JSON.stringify(initialized));
 let v=worldVersion+1;processed=worldMs+3600000;clock=processed;
 const setHead=async()=>run(db,"UPDATE society_world SET version=?,body=json_set(body,'$.now',?)",v,processed);
 await setHead();
 const activity={activityApprovalId:'fixture-activity',initializationApprovalId:init.initializationApprovalId,approvalReceipt:'fixture-activity',policyId:ACTIVITY_POLICY,...pins,originDistrict:district,firstOrdinal:ordinal,lastOrdinal:ordinal,startWorldMs:worldMs,endWorldMs:processed+3600000,issuedRealMs:real-100,expiresRealMs:real+600000};
 activity.approvalHash=await formalPopulationActivityApprovalHash(activity);
 await run(db,'INSERT INTO world63_pop_activity_approval_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',activity.activityApprovalId,activity.initializationApprovalId,activity.approvalReceipt,activity.policyId,...Object.values(pins),district,ordinal,ordinal,activity.startWorldMs,activity.endWorldMs,activity.issuedRealMs,activity.expiresRealMs,activity.approvalHash);
 const part=(e,q)=>state.readInitializedPartition(e,q,formalPopulationStateAuthority),
 scheduler=createFormalPopulationActivityScheduler({readInitializedPartition:part,readPopulationState:(e,q)=>state.readState(e,q,formalPopulationStateAuthority),readApprovedActivityScope:async()=>({...activity,verified:true}),readClock:async()=>({protocol:"world63-dual-phase-v1",worldMs:processed,motionMs:processed,paused:false,rate:1.5,revision:1}),now:()=>real});
 const tick=await scheduler.advanceWave(env,[{...pins,receiptId:admitted.receiptId,activityApprovalId:activity.activityApprovalId,expectedSequence:0}],formalPopulationActivityAuthority);
 assert.ok(tick.ok,JSON.stringify(tick));
 const readScope=()=>({...pins,originDistrict:district,ordinal,worldVersion:v,processedWorldMs:processed});
 const provenance=createCompactIndividualProvenance({c38:C38,authorizeIndividualRead:async(_e,q)=>({verified:true,readOnly:true,scope:q})});
 const projected=await provenance.resolve(env,readScope(),V);assert.equal(projected.status,'compact-committed-model-activity',JSON.stringify(projected));assert.equal(projected.cid,npcCid);
 assert.equal(projected.actorAuthority,false);assert.equal(projected.actualPresence,null);
 // Explicit test-only player/witness approved scope, synthetic outdoor map.
 const sceneMap={at(){return {lake:false,water:false,network:{}}}},
 context=()=>({...scope,uid:owner,actorCid:cid,actorGeneration:1,worldVersion:v,worldMs:clock,processedMs:processed,nowMs:Date.now(),topologyHash:topology,map:sceneMap,resolveDistrict:()=>district,resolveCity:()=>0,clockRunning:true});
 const candidate=async(_env,q,{ordinal,previewOnly})=>({source:'explicit-new-generated-scene-spawn-candidate-v1',ordinal,cid:npcCid,generation:1,...scope,worldVersion:q.worldVersion,worldMs:q.worldMs,topologyHash:topology,originDistrict:district,position:target,receiptId:'fixture-proposal',previewOnly:!!previewOnly,actualPresence:false});
 const scene={createFormalLocalSceneRuntime(){return {formalMotionContextAuthority:Symbol(),readFormalMotionContext:async()=>context(),readFixedInitialSceneCandidate:candidate,readInitialSceneCandidate:candidate,listInitialSceneCandidates:async()=>[],footGait:()=>({walking:80}),blocker:()=>false,pedestrianRoadPlace:()=>null}}};
 let allowed=true,individualAllowed=true,wrongDistrict=false;
 const auth=async req=>allowed&&req.headers.get('cookie')==='fixture-approved'?owner:null;
 const opts={authorize:async req=>(await auth(req))??Response.json({error:'not-authorized'},{status:403}),readAuthority:async()=>({ok:true,uid:owner,world:{version:v,processedMs:processed},clock:{worldMs:clock,paused:false}})};
 Object.assign(env,{WORLD63_COMPACT_ENCOUNTER_FIXTURE:'isolated-compact-encounter-v1',WORLD63_FORMAL_ENCOUNTER_ACTIVE:'owner-approved-formal-encounter-v1',WORLD63_FORMAL_ENCOUNTER_SCOPE:JSON.stringify({approvalId:'fixture-approval',uid:owner,cid,generation:1,...scope,anchorPosition:origin,topologyHash:topology,targetOrdinal:ordinal})});
 let runtime=createFormalMotionEncounterRuntime(pop,C38,scene,opts);
 const config=()=>({env,db,authority:I,c38:C38,motionRuntime:runtime,authorize:auth,readMotionContext:async()=>context(),
 readProvenanceScope:async()=>({...pins,originDistrict:wrongDistrict?'not-real-district':district}),
 authorizeIndividualRead:async(_req,_e,q)=>({verified:individualAllowed,readOnly:true,scope:q})});
 let ownerBridge=createIsolatedCompactEncounter(config());assert.ok(ownerBridge);
 assert.equal(createIsolatedCompactEncounter({...config(),authority:Symbol()}),null);
 assert.equal(createIsolatedCompactEncounter({...config(),env:{...env,WORLD63_COMPACT_ENCOUNTER_FIXTURE:undefined}}),null);
 const request=new Request('https://fixture.invalid/owner-internal',{headers:{cookie:'fixture-approved'}}),guest=new Request('https://fixture.invalid/owner-internal');
 const action={requestId:'saved-greeting',ordinal},greet=(a=action,r=request,ticket)=>ownerBridge.greet(r,env,a,ticket),prepare=()=>ownerBridge.prepare(request,env,action);
 const counts=async()=>({alias:(await first(db,'SELECT count(*) n FROM world63_c38_alias_index')).n,member:(await first(db,'SELECT count(*) n FROM society_pop_members')).n,event:(await first(db,'SELECT count(*) n FROM society_pop_events')).n,greet:(await first(db,'SELECT count(*) n FROM world63_formal_encounter_receipts')).n,motion:(await first(db,'SELECT count(*) n FROM world63_formal_motion_receipts')).n});
 const untouched=async(cmd)=>{const before=await counts(),writes=db.writes();const r=await cmd();assert.equal(r.ok,false,JSON.stringify(r));assert.equal(db.writes(),writes);assert.deepEqual(await counts(),before);return r};
 assert.deepEqual(await counts(),{alias:0,member:0,event:0,greet:0,motion:0});
 await untouched(()=>greet()); // compact activity alone does not move or materialize anyone.
 await untouched(()=>greet(action,guest));await untouched(()=>greet({...action,cid:npcCid}));await untouched(()=>greet({...action,ordinal:ordinal+1}));
 individualAllowed=false;await untouched(()=>prepare());individualAllowed=true;wrongDistrict=true;await untouched(()=>prepare());wrongDistrict=false;
 const bare=await prepare();assert.ok(bare.ok,JSON.stringify(bare));assert.equal(bare.authorizesMovement,false);
 await untouched(()=>greet(action,request,bare.ticket)); // even genuine preselection, no physical head.
 await untouched(()=>greet(action,request,bare.ticket)); // consumed, cannot reuse.
 await untouched(()=>greet(action,request,{})); // serialized/fabricated token fails.
 const req=async(body,status)=>{const r=await runtime.fetchFormalEncounter(new Request('https://fixture.invalid/api/world/world63/society/formal-encounter',{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',cookie:'fixture-approved',...(body?{origin:'https://fixture.invalid','content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env),x=await r.json();assert.equal(r.status,status,JSON.stringify(x));return x};
 await req({op:'start',requestId:'start'},200);const anchored=await prepare();assert.ok(anchored.ok,JSON.stringify(anchored));await untouched(()=>greet(action,request,anchored.ticket));
 await req({op:'place-npc',requestId:'place',ordinal},200);const stationary=await prepare();assert.ok(stationary.ok,JSON.stringify(stationary));await untouched(()=>greet(action,request,stationary.ticket));
 // Prepare while stationary, then walk and delegate immediately. The 2s
 // original evidence budget is deliberately untouched.
 const selected=await prepare();assert.ok(selected.ok,JSON.stringify(selected));clock=processed+1000;
 let seq=(await req(null,200)).position.seq;
 const step=await req({op:'step',requestId:'west',expectedSeq:seq,direction:'west'},200);assert.ok(Math.hypot(step.head.position[0]-target[0],step.head.position[1]-target[1])<=72);
 // Existing #1271 extension-owned source receipts are rejected by the
 // composition and are not treated as street movement. No interior mutation
 // is part of this particular outdoor fixture.
 // Approved session can vanish after actual walk; no action writes.
 allowed=false;await untouched(()=>greet());allowed=true;
 const before=await counts();
 // Existing owner saves the real physical encounter, waits for processed world.
 const saved=await greet(action,request,selected.ticket);assert.equal(saved.code,'encounter-saved-world-processing-pending',JSON.stringify(saved));assert.equal(saved.receiptSaved,true);assert.equal(saved.recoverable,true);
 assert.deepEqual(await counts(),{...before,greet:1,motion:before.motion+1});
 await untouched(()=>greet({...action,requestId:'different'}));
 runtime=createFormalMotionEncounterRuntime(pop,C38,scene,opts);ownerBridge=createIsolatedCompactEncounter(config());
 // Only replay the saved genuine action; fresh street proof no longer needed.
 processed=clock;v++;await setHead();const done=await greet();assert.ok(done.lifeEventCommitted,JSON.stringify(done));assert.equal(done.authorizesMovement,false);assert.equal(done.authorizesInterior,false);
 const final=await counts();assert.deepEqual([final.alias,final.member,final.event,final.greet],[1,1,1,1]);
 const latest=await first(db,'SELECT version,body FROM society_world');v=latest.version;processed=JSON.parse(latest.body).now;clock=Math.max(clock,processed);
 const explicit=await provenance.resolve(env,readScope(),V);assert.equal(explicit.status,'explicit-existing-member-owner-review-required',JSON.stringify(explicit));assert.equal(explicit.cid,npcCid);assert.equal(explicit.actorAuthority,false);
 runtime=createFormalMotionEncounterRuntime(pop,C38,scene,opts);ownerBridge=createIsolatedCompactEncounter(config());
 const replay=await greet();assert.ok(replay.replayed&&replay.lifeEventCommitted,JSON.stringify(replay));assert.deepEqual(await counts(),final);
 await untouched(()=>greet({...action,requestId:'new-greet'}));
 console.log(JSON.stringify({nativeSQLite:true,syntheticSignedC38:true,originalFullComplementShards:296,actualCompactModelTick:true,actualOriginalStreetWalk:true,actualSavedGreeting:true,actualC38AliasAndMemberOnce:true,actualLifeEventOnce:true,runtimeRecreatedReplay:true,noMovementRightsFromProjection:true,productionWrites:0}));
});
