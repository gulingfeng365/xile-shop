import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {join} from 'node:path';import {performance} from 'node:perf_hooks';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards} from '../../site/city2d-atlas.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {day} from '../../site/city2d-routine.js';
import {createFormalLocalSceneRuntime,formalMotionContextAuthority as C,readFormalMotionContext,listInitialSceneCandidates,readInitialSceneCandidate} from './world63-pop-formal-local-scene-feed.mjs';
import {sampleFormalVisualPlan} from '../../site/city2d-formal-local-scene-render.js';
import {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {formalPopSceneAuthority as S,readLocalFormalPopScene,formalDistrictAtScene,formalSceneGeographyCoverage,mergeFormalPopScene,FORMAL_SCENE_LIMIT} from './world63-pop-formal-local-scene.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldVersion=7;
const local=fileURLToPath(new URL('.',import.meta.url)),schemas=['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'].flatMap(f=>readFileSync(join(local,f),'utf8').match(/CREATE TRIGGER [\s\S]*?\nEND;|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g));
const fixtures=['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'];
function adapter(native){
 let reads=0;
 return {get reads(){return reads},prepare(sql){const stmt=native.prepare(sql);function wrap(args){return {first:async()=>{reads++;return stmt.get(...args)??null},all:async()=>{reads++;return {success:true,results:stmt.all(...args)}},run:async()=>({success:true,meta:{changes:stmt.run(...args).changes}})}}return {bind:(...args)=>wrap(args),...wrap([])}}}
}
async function init(native,db){
 native.exec('PRAGMA temp_store=MEMORY;'+fixtures.join(';')+';'+schemas.join('\n'));
 native.prepare('INSERT INTO users VALUES(?)').run('scene-fixture-owner');
 native.prepare('INSERT INTO society_world VALUES(1,?,?)').run(worldVersion,JSON.stringify({format:2,now:epochAt+day}));
 native.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
 native.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const q={epochId,epochAt,worldVersion,operatorUid:'scene-fixture-owner',approvalId:'scene-fixture-first-600k'},p=await describeGeneratedAdmissionApproval(db,q,A);assert.equal(p?.generated,600000);
 // Local synthetic fixture only. Full actual CID sweep is separately verified
 // by #673; this test exercises the read-only scene projection.
 native.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,q.approvalId,q.operatorUid,worldVersion,p.planJson,p.planHash,'a'.repeat(64));
 assert.equal((await activateGeneratedAdmission(db,{...q,planHash:p.planHash},A)).ok,true);
}
const map=()=>expand(region(simulate(0)),0,()=>{});
const midnight=Math.ceil((epochAt+28800000)/day)*day-28800000;
const scope=worldMs=>({epochId,epochAt,worldVersion,worldMs,sceneRevision:1,topologyRevision:1});
function viewAt(w,a,worldMs){
 const center=w.at(a.i*width+420,originY(a.j)+220),position=[center.x+420,center.y+220];
 const tiles=[];for(const [u,v] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[-1,-1],[1,-1],[-1,1],[1,1]]){const t=w.at((a.i+u)*width+420,originY(a.j+v)+220);if(t&&!tiles.some(x=>x.key===t.key))tiles.push(t)}
 return {map:w,observer:{room:'street',city:a.city,position,worldVersion,worldMs,sceneRevision:1},visibleTiles:tiles,scope:scope(worldMs)};
}
test('server-only formal motion context uses real world, no presence row or client coordinate authority, explicit spawn candidate only',async t=>{
 const native=new DatabaseSync(':memory:'),db=adapter(native);t.after(()=>native.close());await init(native,db);
 const uid='scene-fixture-owner',cid='fixture-authenticated-owner-cid',processedMs=epochAt+day;
 native.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,1,JSON.stringify({cid,generation:1}));
 assert.equal(native.prepare("SELECT count(*) n FROM sqlite_master WHERE name IN ('society_presence','society_outfits')").get().n,0);
 const rt=createFormalLocalSceneRuntime();assert.equal(rt.formalMotionContextAuthority,C);assert.equal(rt.blocker,blocker);assert.equal(rt.pedestrianRoadPlace,pedestrianRoadPlace);assert.ok(typeof rt.footGait==='function');const env={XILE_DB:db},world=midnight+8*3600000;
 const auth=worldMs=>({ok:true,uid,clock:{worldMs,paused:false},world:{version:worldVersion,processedMs}});
 assert.equal(await rt.readFormalMotionContext(env,uid,auth(world),Symbol()),null);
 assert.equal(await rt.readFormalMotionContext(env,'not-owner',auth(world),C),null);
 const original=await rt.readFormalMotionContext(env,uid,auth(world),C);assert.ok(original);assert.equal(original.actorCid,cid);assert.equal(original.actorGeneration,1);assert.equal(original.topologyHash.length,64);assert.equal(original.clockRunning,true);
 const map=original.map;let selected=null;
 outer:for(const ward of wards.filter(x=>x.city===0).slice(0,8)){
  const view=viewAt(map,ward,world),r=await readLocalFormalPopScene(db,view,S);
  if(!r.ok)continue;
  for(const p of r.modelPlans){
   const at=midnight+p.departureLocalMs-Math.floor(p.publicWaitMs/2),v=sampleFormalVisualPlan(p,scope(at));
   if(!v?.waiting||at<processedMs)continue;
   for(const dx of [32,-32,64,-64,0])for(const dy of [0,32,-32,64,-64]){
    const pt=[Math.round(v.x)+dx,Math.round(v.y)+dy],tile=map.at(...pt);
    if(!tile||Math.hypot(v.x-pt[0],v.y-pt[1])<15||blocker('street',...pt,map,true)||pedestrianRoadPlace(tile,...pt)!==null||formalDistrictAtScene(...pt,p.originCity)!==p.originDistrict)continue;
    const c=await readFormalMotionContext(env,uid,auth(at),C);assert.ok(c);
    const observer={source:'server-owned-motion-receipt',uid,actorCid:cid,actorGeneration:1,epochId,epochAt,worldVersion,topologyHash:c.topologyHash,room:'street',position:pt,city:p.originCity,receiptRevision:1,receiptId:'fixture-authoritative-motion-receipt'};
    const list=await listInitialSceneCandidates(env,c,{observer},C);
    const hit=list.find(x=>x.ordinal===p.ordinal);if(hit){selected={c,observer,hit,list,at};break outer}
   }
  }
 }
 assert.ok(selected,'actual real map public wait candidate near independently provided fixture motion position');
 const {c,observer,hit,list,at}=selected;assert.ok(list.length<=12);assert.equal(hit.actualPresence,false);assert.equal(hit.receiptIssued,false);assert.equal(hit.formalMotionPersisted,false);assert.ok(hit.position.every(Number.isSafeInteger));assert.equal(c.resolveDistrict(hit.position),hit.originDistrict);assert.ok(Math.hypot(hit.position[0]-observer.position[0],hit.position[1]-observer.position[1])<=420);
 const before=native.prepare('SELECT total_changes() n').get().n;
 // Enumeration follows the visible routine. The single-ordinal read revalidates
 // the fixed public origin even when the NPC is still waiting at that point.
 assert.equal(hit.anchorBasis,'public-current-model-plan-point');
 const fixed={...hit,anchorBasis:'fixed-approved-public-model-origin',confirmedHome:false,formalPresence:false,previewOnly:false};
 assert.deepEqual(await readInitialSceneCandidate(env,c,{ordinal:hit.ordinal,observer},C),fixed);
 assert.equal(await readInitialSceneCandidate(env,c,{ordinal:hit.ordinal,observer},Symbol()),null);
 assert.deepEqual(await listInitialSceneCandidates(env,{...c},{observer},C),[]);
 assert.deepEqual(await listInitialSceneCandidates({XILE_DB:adapter(native)},c,{observer},C),[]);
 assert.deepEqual(await listInitialSceneCandidates(env,c,{observer:{...observer,source:'presence-visual-hint'}},C),[]);
 assert.deepEqual(await listInitialSceneCandidates(env,c,{observer:{...observer,actorCid:'some-other-cid'}},C),[]);
 assert.deepEqual(await listInitialSceneCandidates(env,c,{observer:{...observer,topologyHash:'0'.repeat(64)}},C),[]);
 assert.equal(native.prepare('SELECT total_changes() n').get().n,before);
 // At night no current visual entity exists; the same admitted person may
 // be proposed as a new spawn ONLY at its existing verified public anchor.
 const nightAt=midnight+23*3600000,night=await readFormalMotionContext(env,uid,auth(nightAt),C);assert.ok(night);
 const nightObserver={...observer,topologyHash:night.topologyHash},fallback=await readInitialSceneCandidate(env,night,{ordinal:hit.ordinal,observer:nightObserver},C);
 assert.deepEqual(fallback,{...fixed,worldMs:nightAt});
 assert.deepEqual(fallback.position,hit.position);
 const direct=await readGeneratedAdmission(db,{epochId,epochAt,ordinal:hit.ordinal},A);assert.ok(direct&&!direct.materialized);
 const material={epochId,epochAt,ordinal:hit.ordinal,populationReference:direct.populationReference,sourceKind:'generated-npc',sourceKey:direct.populationReference,sourceRevision:0,cid:hit.cid,generation:1,worldVersion,requestId:'fixture-motion-materialized',proofId:'fixture-motion-proof'};
 const proof=await formalPopAdmissionProofDescriptor(material,formalPopDurableAuthority);assert.ok(proof);
 native.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
 assert.equal((await materializeFormalPopMember(db,material,formalPopDurableAuthority)).ok,true);
 const afterMaterial=native.prepare('SELECT total_changes() n').get().n;
 assert.equal(await readInitialSceneCandidate(env,night,{ordinal:hit.ordinal,observer:nightObserver},C),null);
 assert.equal(native.prepare('SELECT total_changes() n').get().n,afterMaterial);
 native.prepare('UPDATE society_world SET body=?').run(JSON.stringify({format:2,now:processedMs,development:{fixtureChanged:{phase:'planned'}}}));
 assert.deepEqual(await listInitialSceneCandidates(env,c,{observer},C),[],'canonical map topology changed; old candidate denied');
 const next=await readFormalMotionContext(env,uid,auth(at),C);assert.ok(next);assert.notEqual(next.topologyHash,c.topologyHash);
 native.prepare('UPDATE society_entities SET body=? WHERE kind=? AND entity_id=?').run(JSON.stringify({cid:'new-life',generation:2}),'people',uid);
 assert.deepEqual(await listInitialSceneCandidates(env,next,{observer:{...observer,topologyHash:next.topologyHash}},C),[]);
 console.log(JSON.stringify({noPresenceTable:true,actualMap:true,serverOnlyCapability:true,canonicalTopologyHash:hit.topologyHash,ordinal:hit.ordinal,actualDistrict:hit.originDistrict,position:hit.position,distance:Math.hypot(hit.position[0]-observer.position[0],hit.position[1]-observer.position[1]),availableCandidates:list.length,exactSingleRead:true,foreignContextRejected:true,wrongLifeRejected:true,topologyChangeRejected:true,nightExplicitSpawnFallback:true,materializedFallbackRejected:true,receiptIssued:false,actualPresence:false,writes:0}));
});
