// Actual isolated SQLite owner composition. C38 source/owner, actor and map
// coordinates below are synthetic; no real session, private data or remote writes.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as baseline from './world63-pop-generated-index.mjs';
import {populationBaselineV1} from './world63-pop-generated-baseline-v1.mjs';
import {createFormalGeneratedRangeRuntime} from './world63-pop-formal-generated-runtime.mjs';
import {createFormalC38PopulationRuntime} from './pop-c38-formal-runtime.mjs';
import {transformSceneModules,R830_SCENE_PINS} from '../../tools/world63-r830-scene-point-reuse.mjs';
const packedAvailable=true;
const fixtureExports='\nexport {x1 as fixtureReadScene,D2 as fixtureAuthority,j2 as fixtureMakeMap,y1 as fixtureTiles};export const fixtureStaticRevision=__g10StaticMotion.compiledStaticMapRevision;export {l5 as fixtureProfile};export function fixtureResetMap(){H1=null;}';
const moduleFrom=async code=>import('data:text/javascript;base64,'+Buffer.from(code,'utf8').toString('base64'));
let old,next,oldAppend,nextAppend;
if(packedAvailable){const base=process.env.XLRT_FIXTURE_PACK_DIR;if(!base?.endsWith('/'))throw Error('XLRT_FIXTURE_PACK_DIR trailing slash required');writeFileSync(base+'old-fixture.mjs',readFileSync(base+'original-scene.mjs','utf8')+fixtureExports);writeFileSync(base+'candidate-fixture.mjs',readFileSync(base+'candidate-scene.mjs','utf8')+fixtureExports);old=await import(base+'old-fixture.mjs');next=await import(base+'candidate-fixture.mjs');oldAppend=nextAppend=(await import(base+'append-scene.mjs')).createAppendSceneReadRuntime;}
import {performance} from 'node:perf_hooks';
const fixtureBase=process.env.XLRT_FIXTURE_PACK_DIR;const {sampleFormalVisualPlan}=await import(fixtureBase+'original-render.mjs');const {compileAnonymousVisualPlan,sampleAnonymousVisualPlan,sampleAnonymousNearby}=await import(fixtureBase+'anonymous-model-visual-renderer.mjs');const {createAnonymousModelSceneProjector,anonymousVisualSceneAuthority}=await import(fixtureBase+'anonymous-model-visual-projector.mjs');
import {bridgeHash,bridgeManifestBytes} from './world63-c38-identity-bridge.mjs';
import {allocationResolver} from './world63-c38-compact-allocation.mjs';
import {createC38OriginIdentityRead,ageFromC38Birth,C38_CATALOG_MANIFEST} from './world63-c38-origin-identity-read.mjs';
import {createAppendTrancheStore,generatedTrancheAuthority as T,appendApprovalManifestBytes,readAppendIdentityClearanceSnapshot} from './world63-pop-append-tranche-store.mjs';
import {compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {createCompactSimulationAdmission,compactSimulationAdmissionAuthority,compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash,ACTIVITY_POLICY} from './world63-pop-national-daily-activity.mjs';
import {createCompactIndividualProvenance,compactIndividualProvenanceAuthority as V} from './world63-pop-compact-individual-provenance.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),hex=x=>Buffer.from(x).toString('hex'),first=(db,s,...a)=>db.prepare(s).bind(...a).first(),run=(db,s,...a)=>db.prepare(s).bind(...a).run();
const epochId='national-initial-world.formal.v2',epochAt=1802479753842,worldVersion=3591,scope={epochId,epochAt},worldMs=1804657137952,owner='fixture-authorized-maintainer',oldApproval='fixture-old-range',newApproval='fixture-append-range',cutoff=1799643629042;
function statements(f){const s=readFileSync(new URL(f,import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),p=[...s.matchAll(/^(?:DROP TRIGGER|CREATE (?:TABLE|INDEX|VIEW|TRIGGER)) /gm)].map(x=>x.index);return p.map((at,i)=>s.slice(at,p[i+1]??s.length).trim())}
const source={pins:{schema:'c38-census-1',total:25000000,sourceCount:37881356,manifestDigest:C38_CATALOG_MANIFEST,adapterSha256:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',purpose:'signed-fictional-census-baseline-only',officialVoting:false,liveState:false},read(o,w){const cid='PN'+String(o).padStart(9,'0'),birthMs=w-800000000000,age=ageFromC38Birth(birthMs,w);return {ordinal:o,worldMs:w,uid:cid,total:25000000,schema:'c38-census-1',profile:{cid,sourceIndex:o-1,householdIndex:o-1,birthMs,age,district:o%8,occupation:'fixture',education:'fixture',adult:age>=18,aliveInBaseline:true}}}};

function wrap(native){
 let writes=0,reads=0,roundTrips=0,batchCount=0,appendChecks=0,inBatch=false;
 const prepare=s=>{const t=native.prepare(s),kind=/^\s*(?:SELECT|WITH|PRAGMA)\b/i.test(s)?'read':'write',convert=a=>a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x);
   const stmt=a=>({kind,first:async()=>{reads++;if(!inBatch)roundTrips++;if(s.startsWith('SELECT 1 ok FROM society_pop_append_tranche_activations v JOIN society_pop_append_tranche_scope'))appendChecks++;return t.get(...convert(a))??null},all:async()=>{reads++;if(!inBatch)roundTrips++;return {success:true,results:t.all(...convert(a))}},
    run:async()=>{if(kind!=='write')throw Error('unexpected read mode');const r=t.run(...convert(a));writes++;return {success:true,meta:{changes:Number(r.changes)}}}});
   return {...stmt([]),bind:(...a)=>stmt(a)}};
 return {prepare,async batch(rows){roundTrips++;batchCount++;inBatch=true;native.exec('BEGIN IMMEDIATE');try{const out=[];for(const r of rows)out.push(r.kind==='read'?await r.all():await r.run());native.exec('COMMIT');return out}catch(e){native.exec('ROLLBACK');throw e}finally{inBatch=false}},writes:()=>writes,metrics:()=>({reads,roundTrips,batchCount,appendChecks})};
}
test('R871 exact packed original source bounded anonymous map-plan expansion', {timeout:300000,skip:!packedAvailable},async t=>{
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

 const previousChanges=native.prepare('SELECT total_changes() n').get().n,previousWrites=db.writes(),delta=(a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]-b[k]]));
 const staticRevision=old.fixtureStaticRevision;assert.equal(staticRevision,next.fixtureStaticRevision);
 const snapshotRow={epochId,epochAt,worksType:null,developmentType:null,works:null,development:null,fronts:'[]'};
 const p0=[7899625,8330276],city=0;
 const visits=[{label:'public-day',point:p0,ms:Math.floor((processed+28800000)/86400000)*86400000-28800000+12*3600000},
               {label:'public-night',point:p0,ms:Math.floor((processed+28800000)/86400000)*86400000-28800000+23*3600000}];
 const appendBefore=oldAppend(async()=>{throw Error('public visual must not lazy-load materializer')});
 const appendAfter=nextAppend(async()=>{throw Error('public visual must not lazy-load materializer')});
 async function examine(raw,append,visit,anonymous=false){
   const mapped=await raw.fixtureMakeMap({...snapshotRow,fronts:'[]'},raw.fixtureStaticRevision);
   assert.ok(mapped);const w=mapped.map,at=w.at.bind(w);let calls=0;
   w.at=(...args)=>{calls++;return at(...args)};
   try{
    const worldMs=visit.ms,scope={epochId,epochAt,worldVersion:v,worldMs,sceneRevision:1,topologyRevision:mapped.topologyRevision,scheduleOffsetMs:0};
    const tiles=raw.fixtureTiles(w,{x:visit.point[0],y:visit.point[1]});assert.ok(tiles.length>0&&tiles.length<=9);
    const met=db.metrics(),begin=performance.now();
    const result=await raw.fixtureReadScene(db,{map:w,observer:{room:'street',city,position:visit.point,worldVersion:v,worldMs,sceneRevision:1},visibleTiles:tiles,scope,appendScene:append,publicVisual:true,anonymousVisual:anonymous,visualDeadline:Date.now()+4900},raw.fixtureAuthority);
    return {result,ms:performance.now()-begin,lookups:calls,...delta(db.metrics(),met)};
   }finally{w.at=at}
 }
 let mapCallsBefore=0,mapCallsAfter=0,sqlBefore=0,sqlAfter=0;const perf=[],renderPerf=[];
 for(const visit of visits){
   const before=await examine(old,appendBefore,visit),after=await examine(next,appendAfter,visit,true);
   assert.equal(before.result.ok,true,JSON.stringify(before.result));assert.equal(after.result.ok,true,JSON.stringify(after.result));assert.ok(after.result.checkedIdentities<=24);assert.equal(after.result.formalProjected,0);
   assert.ok(before.result.checkedIdentities<=12);assert.ok(before.result.modelPlans.length>0);
   assert.ok(before.result.districtReads<=4);assert.ok(before.result.modelPlans.every(p=>p.formalPresence===false&&p.formalResidence===false&&p.formalAssignment===false));
   assert.ok(after.result.districtReads<=4);assert.ok(after.result.modelPlans.every(p=>p.formalPresence===false&&p.formalResidence===false&&p.formalAssignment===false));
   const crossing=after.result.modelPlans.flatMap(p=>p.pathPoints.slice(1).flatMap((q,i)=>{const a=p.pathPoints[i],cell=x=>Math.floor(x[0]/6144)+':'+Math.floor(x[1]/6144);return cell(a)!==cell(q)?[{a,b:q,origin:p.originAnchor.type,destination:p.destination.type,cells:[cell(a),cell(q)]}]:[]}));assert.ok(crossing.some(x=>JSON.stringify(x.a)==='[7899648,8331252]'&&JSON.stringify(x.b)==='[7899648,8331264]'));console.log(JSON.stringify({mapCrossingSegments:visit.label,crossing:crossing.slice(0,4)}));const realPlans=after.result.modelPlans,owned=new Set(realPlans),p0=realPlans[0],sc={epochId:p0.epochId,epochAt:p0.epochAt,worldVersion:p0.worldVersion,worldMs:visit.ms,sceneRevision:p0.sceneRevision,topologyRevision:p0.topologyRevision,scheduleOffsetMs:p0.scheduleOffsetMs??0},viewer={city,x:visit.point[0],y:visit.point[1]},secret='fixture-only-anonymous-visual-secret-012345678901234567890';
 const projector=createAnonymousModelSceneProjector({secret,verifyOriginalPlan:p=>owned.has(p)},anonymousVisualSceneAuthority),ae={WORLD63_ANONYMOUS_MODEL_CROWD:'owner-approved-anonymous-map-plan-visual-v1'};
 const compiled=[],pairs=[];let comparisons=0;for(const p of realPlans){const once=await projector.project(ae,{viewerScope:'fixture-viewer',scope:sc,viewport:viewer,plans:[p],checkedIdentities:1},anonymousVisualSceneAuthority);assert.ok(once.ok);if(!once.plans.length)continue;const q=compileAnonymousVisualPlan(once.plans[0]);assert.ok(q);compiled.push(q);pairs.push([p,q]);for(const local of [p.departureLocalMs-p.publicWaitMs,p.departureLocalMs,p.departureLocalMs+Math.floor(p.travelMs/2),p.departureLocalMs+p.travelMs,p.returnLocalMs-p.publicWaitMs,p.returnLocalMs,p.returnLocalMs+Math.floor(p.travelMs/2),p.returnLocalMs+p.travelMs,Math.min(86399999,p.returnLocalMs+p.travelMs+p.publicWaitMs+1)]){const c={...sc,worldMs:p.calendarDay*86400000-(p.scheduleOffsetMs??0)-28800000+local},a=sampleFormalVisualPlan(p,c),b=sampleAnonymousVisualPlan(q,c);assert.equal(!!a,!!b);if(a){assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-5);assert.equal(a.waiting,b.waiting);assert.equal(b.actualPositionVerified,undefined);assert.equal(b.registeredCid,undefined);assert.equal(b.ordinal,undefined);comparisons++}}}
 const visibleNew=sampleAnonymousNearby(compiled,sc,viewer).length;const frames=2400;let sz=0,st=performance.now();for(let j=0;j<frames;j++)for(const [p] of pairs){const c={...sc,worldMs:p.calendarDay*86400000-(p.scheduleOffsetMs??0)-28800000+p.departureLocalMs+(j%Math.max(1,p.travelMs))};if(sampleFormalVisualPlan(p,c))sz++}const originalSampleMs=performance.now()-st;let count=0;st=performance.now();for(let j=0;j<frames;j++)for(const [p,q] of pairs){const c={...sc,worldMs:p.calendarDay*86400000-(p.scheduleOffsetMs??0)-28800000+p.departureLocalMs+(j%Math.max(1,p.travelMs))};if(sampleAnonymousVisualPlan(q,c))count++}const anonymousSampleMs=performance.now()-st;assert.equal(count,sz);renderPerf.push({path:visit.label,exactExistingRoutes:pairs.length,positionsCompared:comparisons,currentAnonymousVisible:visibleNew,frameSamples:count,originalSampleMs,anonymousSampleMs});
 mapCallsBefore+=before.lookups;mapCallsAfter+=after.lookups;sqlBefore+=before.roundTrips;sqlAfter+=after.roundTrips;
   perf.push({path:visit.label,checked:before.result.checkedIdentities,plans:before.result.modelPlans.length,visible:before.result.entities.length,newChecked:after.result.checkedIdentities,newPlans:after.result.modelPlans.length,newVisible:after.result.entities.length,budgetTruncated:after.result.routeBudgetTruncated===true,old:{ms:before.ms,lookups:before.lookups,reads:before.reads,roundTrips:before.roundTrips,appendChecks:before.appendChecks},new:{ms:after.ms,lookups:after.lookups,reads:after.reads,roundTrips:after.roundTrips,appendChecks:after.appendChecks}});
 }
 console.log(JSON.stringify({directPerf:perf,renderPerf,mapCallsBefore,mapCallsAfter,sqlBefore,sqlAfter}));
 assert.equal(db.writes(),previousWrites);assert.equal(native.prepare('SELECT total_changes() n').get().n,previousChanges);

 // Exercise actual exported authenticated-read endpoint on a synthetic
 // current actor; no session credentials or real records. Keep the original
 // finite 8s viewport freshness rule; cold read may genuinely time out.
 native.exec('CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT)');
 const geometry=await old.fixtureMakeMap(snapshotRow,old.fixtureStaticRevision);
 let at=null;
 for(const dx of [0,40,-40,80,-80,120,-120])for(const dy of [0,30,-30,60,-60,100,-100]){
   const p=[p0[0]+dx,p0[1]+dy],tile=geometry.map.at(...p);
   if(!at&&tile&&!tile.lake&&!tile.water&&!tile.network?.tunnel&&!old.blocker('street',...p,geometry.map,true))at=p;
 }
 assert.ok(at,'synthetic current street viewport');
 const feedWorld=visits[0].ms+86400000,auth={ok:true,uid:owner,world:{version:v,processedMs:processed},clock:{worldMs:feedWorld,paused:false}};
 native.prepare('INSERT INTO society_outfits VALUES(?,?)').run(owner,JSON.stringify({avatar:old.fixtureProfile(owner,null,1,feedWorld),onlineSince:processed}));
 const feedUrl=new URL('https://fixture.invalid/api/world/world63/society?feed=formal-local-scene');
 async function feed(raw,append){
  raw.fixtureResetMap();native.prepare("INSERT INTO society_presence VALUES(?,?,?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET seen=excluded.seen").run(owner,'fixture','street',...at,0,Date.now());
  const saved=native.prepare('SELECT total_changes() n').get().n,m=db.metrics(),begin=performance.now();
  const response=await raw.readAuthorizedFormalLocalScene(env,owner,auth,feedUrl,append,async()=>auth),result=await response.json();
  assert.equal(native.prepare('SELECT total_changes() n').get().n,saved);
  return {status:response.status,result,ms:performance.now()-begin,...delta(db.metrics(),m)};
 }
 const feedBefore=await feed(old,appendBefore);env.WORLD63_ANONYMOUS_MODEL_CROWD='owner-approved-anonymous-map-plan-visual-qa-v1';env.WORLD63_ANONYMOUS_MODEL_VISUAL_SCOPE=JSON.stringify({uid:owner,cid,generation:1,epochId,epochAt});env.WORLD63_ANONYMOUS_MODEL_ALIAS_SECRET='fixture-only-anonymous-visual-secret-012345678901234567890';const feedAfter=await feed(next,appendAfter);
 assert.equal(feedAfter.status,200);
 if(feedAfter.result.available){assert.equal(feedAfter.result.formalPresence,false);assert.ok(feedAfter.result.checkedIdentities<=24);assert.equal(feedAfter.result.modelPlans.length,0);assert.equal(feedAfter.result.entities.length,0);assert.ok(feedAfter.result.anonymousLayer?.plans.every(p=>!Object.hasOwn(p,'registeredCid')&&!Object.hasOwn(p,'ordinal')&&!Object.hasOwn(p,'modelHouseholdReference')&&p.activityReference.status==='physical-correspondence-unknown'));}
 if(feedAfter.result.available){const compiled=feedAfter.result.anonymousLayer.plans.map(compileAnonymousVisualPlan);assert.ok(compiled.every(Boolean));const shown=sampleAnonymousNearby(compiled,feedAfter.result.scope,feedAfter.result.viewport);assert.ok(shown.every(q=>q.modelOnly!==false&&q.positionAuthority==='model-visual-only'&&q.formalPresence===false&&q.interactable===false&&q.solid===false&&q.registeredCid===undefined&&q.ordinal===undefined));console.log(JSON.stringify({actualAnonymousFeedSampler:true,plans:compiled.length,visible:shown.length,unknownPhysical:feedAfter.result.anonymousLayer.sealedPhysicalCorrespondence==='unknown'}))}
 env.WORLD63_ANONYMOUS_MODEL_VISUAL_SCOPE=JSON.stringify({uid:'other-fixture',cid,generation:1,epochId,epochAt});const wrong=await feed(next,appendAfter);assert.equal(wrong.result.anonymousLayer,undefined);assert.equal(wrong.status,200);console.log(JSON.stringify({wrongRoleFallsBackOriginal:true,available:wrong.result.available,plans:wrong.result.modelPlans?.length??0}));
 const badUrl=new URL(feedUrl);badUrl.searchParams.set('x','0');
 const bad=await next.readAuthorizedFormalLocalScene(env,owner,auth,badUrl,appendAfter,async()=>auth);assert.equal(bad.status,400);
 const feedPerf=[feedBefore,feedAfter].map(x=>({status:x.status,available:x.result.available,reason:x.result.reason??null,ms:x.ms,reads:x.reads,roundTrips:x.roundTrips,plans:x.result.anonymousLayer?.plans?.length??x.result.modelPlans?.length??0,visible:x.result.entities?.length??0,anonymous:x.result.anonymousLayer?.modelOnly===true,checked:x.result.checkedIdentities??0}));
 console.log(JSON.stringify({actualAuthFeed:true,original8sFreshness:true,feedPerf,sourceOwnerBoundary:true,productionWrites:0}));
 console.log(JSON.stringify({actualR871PackedStatic:true,sameOutput:false,perf,mapCallsBefore,mapCallsAfter,sqlBefore,sqlAfter,compactTickVerifiedButNoPresence:true,productionWrites:0}));
});
