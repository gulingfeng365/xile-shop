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
import {createFormalSelectedCompactSceneActivityReader as createSourceReader} from './world63-pop-scene-activity-owner.mjs';
import {R832_COMPACT_SCENE_PINS,transformScene,transformOverlay,activityAppendFromSource} from '../../tools/world63-r832-selected-compact-activity.mjs';
const fixtureFiles=['SCENE','ACTIVITY','C38','APPEND','OVERLAY','RENDERER'];
const fixtureAvailable=fixtureFiles.every(k=>!!process.env['XILE_R832_'+k+'_JS']);
const data=s=>'data:text/javascript;base64,'+Buffer.from(s,'utf8').toString('base64'),moduleFrom=async s=>import(data(s));
const pins={"SCENE":"f4129acd7554b741803294e823cca29af3d6191a3cc753baf0d905f6d009d574","ACTIVITY":"f14c41760cb7277afd8b8829fc72900cacdc2e0b30a79d48a7946637d390f813","C38":"134c8f38baa05e1607362fcf28170a64f4c176e65a1c44e855e528c3971dd8d3","APPEND":"2486bbb8933ce312313adafb2d7bcfc4b6c0b1305c3403f19dbe588ad926eb6c","OVERLAY":"2623a848425c4383ef1f1b62930d0616a41c8d44c27f35dff46be5d4a10b1972","RENDERER":"d754859447f53992930b96cb53c69117e6f69ecc9212b7de163b656b2e818a4f"};
let createFormalC38PopulationRuntime,oldScene,newScene,createAppendSceneReadRuntime,createFormalSelectedCompactSceneActivityReader,createFormalLocalSceneOverlay,formatFormalLocalSceneStatus;
if(fixtureAvailable){
 const f=Object.fromEntries(fixtureFiles.map(k=>[k,readFileSync(process.env['XILE_R832_'+k+'_JS'],'utf8')])),hash=s=>createHash('sha256').update(s).digest('hex');for(const k of fixtureFiles)assert.equal(hash(f[k]),pins[k]);
 const exports='\nexport {x1 as fixtureReadScene,D2 as fixtureAuthority,j2 as fixtureMakeMap,y1 as fixtureTiles,l5 as fixtureProfile};export const fixtureStaticRevision=__g10StaticMotion.compiledStaticMapRevision;\n',scene=transformScene(f.SCENE),activity=f.ACTIVITY+activityAppendFromSource(),overlay=transformOverlay(f.OVERLAY);
 assert.equal(hash(scene),R832_COMPACT_SCENE_PINS.after['pop-formal-local-scene-runtime.mjs']);assert.equal(hash(activity),R832_COMPACT_SCENE_PINS.after['pop-formal-national-activity-owner-runtime.mjs']);assert.equal(hash(overlay),R832_COMPACT_SCENE_PINS.assets[0].candidate);assert.equal(transformScene(scene,true),f.SCENE);assert.equal(transformOverlay(overlay,true),f.OVERLAY);
 ({createFormalC38PopulationRuntime}=await moduleFrom(f.C38));oldScene=await moduleFrom(f.SCENE+exports);newScene=await moduleFrom(scene+exports);
 ({createAppendSceneReadRuntime}=await moduleFrom(f.APPEND));({createFormalSelectedCompactSceneActivityReader}=await moduleFrom(activity));
 ({createFormalLocalSceneOverlay,formatFormalLocalSceneStatus}=await moduleFrom(overlay.replace('./city2d-formal-local-scene-render.js?v=formal-scene-v5',data(f.RENDERER))));
}
import {performance} from 'node:perf_hooks';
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
 let writes=0,holdFinal=false,heldReads=0;
 const prepare=s=>{const t=native.prepare(s),kind=/^\s*(?:SELECT|WITH|PRAGMA)\b/i.test(s)?'read':'write',convert=a=>a.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x);
   const stmt=a=>({kind,first:async()=>{if(holdFinal&&s.startsWith("SELECT p.seen,p.room,p.x,p.y,p.vehicle,json_extract")){heldReads++;return new Promise(()=>{})}return t.get(...convert(a))??null},all:async()=>({success:true,results:t.all(...convert(a))}),
    run:async()=>{if(kind!=='write')throw Error('unexpected read mode');const r=t.run(...convert(a));writes++;return {success:true,meta:{changes:Number(r.changes)}}}});
   return {...stmt([]),bind:(...a)=>stmt(a)}};
 return {prepare,async batch(rows){native.exec('BEGIN IMMEDIATE');try{const out=[];for(const r of rows)out.push(r.kind==='read'?await r.all():await r.run());native.exec('COMMIT');return out}catch(e){native.exec('ROLLBACK');throw e}},writes:()=>writes,setFinalHold:v=>{holdFinal=v},heldReads:()=>heldReads};
}
test('R832 exact selected public plans and actual committed activity evidence; missing/stale/revoked stays unknown', {timeout:300000,skip:!fixtureAvailable},async t=>{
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

 const cid='fixture-real-player',publicPoint=[7899625,8330276];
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
 // Use the actual current static map and original selection, not a guessed
 // ordinal. Commit a real compact fixture tick for a selected plan only.
 const mapRecord={epochId,epochAt,worksType:'object',developmentType:'object',works:'{}',development:'{}',fronts:'[]'},mapResult=await oldScene.fixtureMakeMap(mapRecord,oldScene.fixtureStaticRevision),geometryMap=mapResult.map;
 const future=worldMs+3600000,viewWorld=future,append=createAppendSceneReadRuntime(async()=>{throw Error('ordinary public scene must not load a materializer')});
 let position=null;for(const dx of [0,40,-40,80,-80,120,-120])for(const dy of [0,30,-30,60,-60,100,-100]){const p=[publicPoint[0]+dx,publicPoint[1]+dy],tile=geometryMap.at(...p);if(!position&&tile&&!tile.lake&&!tile.water&&!tile.network?.tunnel&&!oldScene.blocker('street',...p,geometryMap,true))position=p}
 assert.ok(position);
 function view(runtime,mapped,version){const sc={...scope,worldMs:viewWorld,worldVersion:version,sceneRevision:1,topologyRevision:mapped.topologyRevision,scheduleOffsetMs:0};return {map:mapped.map,observer:{room:'street',city:0,position,worldVersion:sc.worldVersion,worldMs:sc.worldMs,sceneRevision:sc.sceneRevision},visibleTiles:runtime.fixtureTiles(mapped.map,{x:position[0],y:position[1]}),scope:sc,appendScene:append,publicVisual:true}}
 const beforeModel=await oldScene.fixtureReadScene(db,view(oldScene,mapResult,worldVersion),oldScene.fixtureAuthority);
 assert.ok(beforeModel.ok&&beforeModel.modelPlans.length>=2,JSON.stringify({ok:beforeModel.ok,plans:beforeModel.modelPlans?.length,code:beforeModel.code}));
 const visibleSet=new Set(beforeModel.entities.map(e=>e.ordinal)),selected=beforeModel.modelPlans.find(p=>visibleSet.has(p.ordinal))??beforeModel.modelPlans[0];
 const {ordinal,originDistrict:district,registeredCid:npcCid}=selected;assert.ok(ordinal&&district&&npcCid);
 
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

 // Exact compact reader uses the actual R832 activity owner internals and
 // the source wrapper uses #1273 exactly. Both must return the same minimized
 // model evidence for the exact original selected identity.
 const dbState=()=>native.prepare('SELECT total_changes() n').get().n,baselineWrites=db.writes();
 const activityScope={epochId,epochAt,worldVersion:v,processedWorldMs:processed};
 const freshOld=await oldScene.fixtureReadScene(db,view(oldScene,mapResult,v),oldScene.fixtureAuthority);
 assert.ok(freshOld.ok);assert.deepEqual(freshOld.modelPlans.map(p=>p.ordinal),beforeModel.modelPlans.map(p=>p.ordinal));
 const plans=freshOld.modelPlans,chosen=plans.find(p=>p.ordinal===ordinal);assert.ok(chosen);
 const reader=createFormalSelectedCompactSceneActivityReader({loadC38:async()=>C38}),reference=createSourceReader({loadC38:async()=>C38});
 async function check(r){
    const deadline=Date.now()+8000,ticket=await r.read(env,activityScope,plans,deadline);
    assert.ok(ticket,'exact selected partition actual committed source');
    const evidence=await r.confirm(env,activityScope,plans,ticket,deadline),e=evidence.get(ordinal);assert.ok(e&&e.status==='committed-at-processed-cursor',JSON.stringify(e));assert.equal(e.modelIntent,projected.committedModelActivity.modelIntent);
    assert.equal(e.asOfWorldMs,processed);assert.equal(e.actualPresence,false);assert.equal(e.rightsAuthority,false);
    assert.deepEqual(Object.keys(e).sort(),['source','status','modelIntent','asOfWorldMs','simulationOnly','actualPresence','rightsAuthority'].sort());
    assert.ok([...evidence].filter(([o])=>o!==ordinal).every(([,x])=>x.status==='unknown'&&x.modelIntent===null));
    const replay=await r.confirm(env,activityScope,plans,ticket,deadline);assert.ok([...replay.values()].every(x=>x.status==='unknown'));
    return e;
 }
 const e1=await check(reader),e2=await check(reference);assert.deepEqual(e1,e2);
 const deadline=Date.now()+8000,before=dbState(),stale=await reader.read(env,activityScope,plans,deadline);assert.ok(stale);
 const staleResult=await reader.confirm(env,{...activityScope,worldVersion:v+1},plans,stale,deadline);assert.ok([...staleResult.values()].every(x=>x.status==='unknown'));
 assert.equal(await reader.read(env,activityScope,[...plans,plans[0]],deadline),null);
 const fake=plans.map(p=>p.ordinal===ordinal?{...p,registeredCid:'npc-cid-'+'0'.repeat(64)}:p);
 assert.equal(await reader.read(env,activityScope,fake,deadline),null);
 assert.equal(dbState(),before);assert.equal(db.writes(),baselineWrites);
 // Warm actual current geometry only; original authenticated feed still
 // enforces its same recent role and viewport, existing 8s freshness and 12.
 const newMap=await newScene.fixtureMakeMap(mapRecord,newScene.fixtureStaticRevision);assert.equal(newMap.digest,mapResult.digest);
 const preparedScene=await newScene.fixtureReadScene(db,view(newScene,newMap,v),newScene.fixtureAuthority);assert.deepEqual(preparedScene,freshOld);
 native.exec('CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT)');
 native.prepare('INSERT INTO society_outfits VALUES(?,?)').run(owner,JSON.stringify({avatar:newScene.fixtureProfile(owner,null,1,viewWorld),onlineSince:worldMs}));
 const auth={ok:true,uid:owner,world:{version:v,processedMs:processed},clock:{worldMs:viewWorld,paused:false}},url=new URL('https://fixture.invalid/api/world/world63/society?feed=formal-local-scene');
 let reads=0;
 async function feed(load,extra={}){
  native.prepare("INSERT INTO society_presence VALUES(?,?,?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET seen=excluded.seen").run(owner,'fixture','street',...position,0,Date.now());
  const prior=dbState(),begin=performance.now(),r=await newScene.readAuthorizedFormalLocalScene(env,owner,auth,url,append,async()=>auth,load),dto=await r.json();
  assert.equal(dbState(),prior);assert.equal(r.status,200);assert.equal(dto.available,true,JSON.stringify(dto));return {dto,elapsed:performance.now()-begin};
 }
 const response=await feed(async()=>{reads++;return reader});assert.equal(reads,1);
 const dto=response.dto,annotated=dto.modelPlans.find(p=>p.ordinal===ordinal);
 assert.ok(annotated?.compactActivityEvidence?.status==='committed-at-processed-cursor',JSON.stringify({elapsed:response.elapsed,plans:dto.modelPlans.map(p=>[p.ordinal,p.compactActivityEvidence?.status])}));
 assert.deepEqual(dto.modelPlans.map(p=>p.ordinal),freshOld.modelPlans.map(p=>p.ordinal));
 assert.equal(dto.checkedIdentities,12);assert.ok(dto.modelPlans.length<=12&&dto.viewport.radius===1500);
 assert.ok(dto.modelPlans.every(p=>p.formalPresence===false&&!Object.hasOwn(p,'modelHouseholdReference')&&!Object.hasOwn(p,'committedRoutine')));
 let timer=0;const overlay=createFormalLocalSceneOverlay({fetcher:async()=>Response.json(dto),now:()=>timer,schedule:()=>1,cancel:()=>{}});
 const uiInput={active:true,actorScope:dto.viewerScope,cid:dto.viewerCid,generation:dto.viewerGeneration,worldVersion:dto.scope.worldVersion,readScope:dto.viewerScope,worldMs:dto.scope.worldMs,x:dto.viewport.x,y:dto.viewport.y,topology:'current'};
 overlay.update(uiInput);await new Promise(r=>setImmediate(r));const render=overlay.update(uiInput),status=overlay.status();
 assert.equal(status.compactActivityPlans,1);assert.equal(status.compactActivityUnknown,dto.modelPlans.length-1);
 assert.match(formatFormalLocalSceneStatus(status,render.length),/已提交模型活动 1/);
 if(render.some(p=>p.ordinal===ordinal)){const actor=render.find(p=>p.ordinal===ordinal);assert.match(actor.activity,/已提交模型：/);assert.equal(actor.formalPresence,false);assert.equal(actor.positionAuthority,'model-visual-only');}
 // A new role or late world version cannot turn old evidence into current.
 overlay.update({...uiInput,actorScope:'another-scope',cid:'another-cid',readScope:'another-scope'});assert.equal(overlay.status().compactActivityPlans,0);
 const blocked=await newScene.readAuthorizedFormalLocalScene(env,owner,auth,new URL(url.href+'&ordinal='+ordinal),append,async()=>auth,async()=>reader);assert.equal(blocked.status,400);
 // Optional last own-viewport query can stall after a valid proof; it
 // must be inside the same deadline, not block the ordinary scene.
 db.setFinalHold(true);const held=await feed(async()=>reader);db.setFinalHold(false);assert.equal(db.heldReads(),1);assert.ok(held.dto.modelPlans.every(p=>p.compactActivityEvidence.status==='unknown'));assert.ok(held.elapsed<8000);
 // Real durable activity revocation while keeping the original plan intact.
 native.prepare('INSERT INTO world63_pop_activity_revocation_v1 VALUES(?,?,?)').run(activity.activityApprovalId,'fixture-revoked',Date.now());
 const revoked=await feed(async()=>reader);assert.deepEqual(revoked.dto.modelPlans.map(p=>p.ordinal),dto.modelPlans.map(p=>p.ordinal));
 assert.ok(revoked.dto.modelPlans.every(p=>p.compactActivityEvidence.status==='unknown'));
 const timed=await feed(()=>new Promise(()=>{}));assert.ok(timed.dto.modelPlans.every(p=>p.compactActivityEvidence.status==='unknown'));assert.ok(timed.elapsed<8000);
 console.log(JSON.stringify({actualR832PackedStatic:true,actualC38Runtime:true,actualCompactActivityOwner:true,compactTick:true,selected:plans.length,verified:1,unknown:plans.length-1,actualFeedElapsedMs:response.elapsed,revokedAllUnknown:true,timeoutBaseStillAvailable:true,finalViewportTimeoutBaseStillAvailable:true,roleClear:true,cap:12,formalPresence:false,productionWrites:0}));
});
