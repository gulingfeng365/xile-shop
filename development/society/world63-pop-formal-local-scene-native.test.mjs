import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {join} from 'node:path';import {performance} from 'node:perf_hooks';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {wards} from '../../site/city2d-atlas.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {day} from '../../site/city2d-routine.js';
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
test('first-city noon fixture keeps the original scene limit even when the draft asks for 48 identities',async t=>{
 const native=new DatabaseSync(':memory:'),db=adapter(native);
 t.after(()=>native.close());await init(native,db);
 const changes=()=>native.prepare('SELECT total_changes() n').get().n;
 const before=changes(),target=wards.find(a=>a.city===0),world=midnight+12*3600000;
 let reference;
 // Reuse the #723 map, clock and counting method. Its 42-plan snapshot
 // depends on #720. This entry must keep its existing 12-identity cap.
 for(const options of [{},{budget:48}]){
  const w=map(),wrapper=Object.create(w);
  let calls=0;
  wrapper.at=(...args)=>{calls++;return w.at(...args)};
  const view={...viewAt(wrapper,target,world),...options};
  const result=await readLocalFormalPopScene(db,view,S);
  assert.equal(result.ok,true);assert.equal(result.writes,0);
  assert.equal(result.checkedIdentities,12);assert.equal(result.modelPlans.length,8);
  if(reference)assert.deepEqual(result,reference);
  else reference=result;
  // Complete response of the unoptimized ea3c50d0 search (181,942 calls).
  assert.equal(createHash('sha256').update(JSON.stringify(result)).digest('hex'),
   'e566a86e088397ce37636628a7d4ab46a14915d2b929675e8a87b3ace60d8a7a');
  assert.ok(calls>0&&calls<=90971,'noon map lookups: '+calls);
  t.diagnostic(JSON.stringify({requested:options.budget??'default',checked:result.checkedIdentities,plans:result.modelPlans.length,calls}));
 }
 assert.equal(changes(),before);
});
test('per-search point caching preserves routes across independent cold maps without increasing the scene budget',async t=>{
 const native=new DatabaseSync(':memory:'),db=adapter(native);
 t.after(()=>native.close());await init(native,db);
 const changes=()=>native.prepare('SELECT total_changes() n').get().n;
 const before=changes(),hash=createHash('sha256');
 let lookups=0;
 for(const index of [0,1,30,60]){
  const w=map(),v=viewAt(w,wards[index],midnight+8*3600000);
  const at=w.at.bind(w);
  w.at=(...args)=>{lookups++;return at(...args)};
  const r=await readLocalFormalPopScene(db,v,S);
  assert.equal(r.ok,true);assert.equal(r.writes,0);
  assert.ok(r.checkedIdentities<=FORMAL_SCENE_LIMIT);
  const paths=r.modelPlans.map(({ordinal,pathPoints,travelMs,departureLocalMs,returnLocalMs})=>
   [ordinal,pathPoints,travelMs,departureLocalMs,returnLocalMs]);
  hash.update(createHash('sha256').update(JSON.stringify(paths)).digest('hex'));
  if(index===0){
   // Flood a single interior sample of an existing edge. A topology change
   // must invalidate both the plan and every previous walkability result.
   const [ordinal,path]=paths[0];
   const i=path.findIndex(([x,y],i)=>i>1&&i<path.length-1&&Math.hypot(x-path[i-1][0],y-path[i-1][1])>4);
   assert.ok(i>1);
   const [x,y]=path[i-1],dx=path[i][0]-x,dy=path[i][1]-y,n=Math.ceil(Math.hypot(dx,dy)/2);
   let flooded=0;
   w.at=(u,v)=>{
    const tile=at(u,v);
    if(u!==x+dx/n||v!==y+dy/n)return tile;
    flooded++;return {...tile,water:true};
   };
   const changed=await readLocalFormalPopScene(db,{...v,scope:{...v.scope,topologyRevision:2}},S);
   assert.equal(changed.ok,true);assert.equal(changed.writes,0);
   assert.ok(flooded>0);
   assert.notDeepEqual(changed.modelPlans.find(p=>p.ordinal===ordinal)?.pathPoints,path);
  }
 }
 // The original ea3c50d0 path search used 476,208 map.at calls here.
 // Pin path geometry and timing, leaving unrelated response fields flexible.
 assert.equal(hash.digest('hex'),'9e1c9b0bfc6995615ad58c0bbc017f4fc126f75e2137652dc7d4b6046f553f54');
 assert.ok(lookups>0&&lookups<238104,'cold map lookups: '+lookups);
 assert.equal(changes(),before);
});
test('actual map geography, bounded formal cohort, full daily path samples and refresh equality without formal state writes',async t=>{
 const coverage=formalSceneGeographyCoverage();assert.equal(coverage.districts,296);assert.equal(coverage.withMappedSettlementCenters,63);assert.equal(coverage.unmappedDistricts.length,233);
 const native=new DatabaseSync(':memory:'),db=adapter(native);t.after(()=>native.close());await init(native,db);
 const w=map(),w2=map(),world=midnight+8*3600000,changes=native.prepare('SELECT total_changes() n').get().n;
 let best=null,views=0,warmMs=0,coldMax=0;const seenPlans=new Set();
 for(const a of wards.filter(x=>x.city===0)){
  const v=viewAt(w,a,world),timer=performance.now(),r=await readLocalFormalPopScene(db,v,S);coldMax=Math.max(coldMax,performance.now()-timer);views++;
  if(!r.ok)continue;assert.ok(r.checkedIdentities<=FORMAL_SCENE_LIMIT);assert.ok(r.districtReads<=4);assert.equal(r.writes,0);
  for(const p of r.modelPlans)seenPlans.add(p.ordinal);
  if(r.modelPlans?.length){best={a,v,r};break}
  if(views>=12)break;
 }
 assert.ok(best,JSON.stringify({views,coldMax,coverage:coverage.withMappedSettlementCenters}));
 const byIntent=new Map(best.r.modelPlans.map(p=>[p.destination.type,p]));
 const citySamples=new Set([best.a.city]);let intentViews=0;
 for(const a of Array.from({length:9},(_,i)=>[wards[i],wards[30+i]]).flat()){
  if(a===best.a)continue;if(byIntent.size>=3&&citySamples.has(1)||intentViews>=18)break;
  const r=await readLocalFormalPopScene(db,viewAt(w,a,world),S);intentViews++;if(!r.ok)continue;
  for(const p of r.modelPlans){if(!byIntent.has(p.destination.type))byIntent.set(p.destination.type,p);citySamples.add(p.originCity)}
 }
 for(const mode of ['model-commute','shop','education-visit']){
  const p=byIntent.get(mode);assert.ok(p,JSON.stringify({mode,intents:[...byIntent.keys()],intentViews}));
  assert.equal(p.formalAssignment,false);assert.equal(p.formalPurchase,false);assert.equal(p.formalResidence,false);
  for(const f of [.15,.5,.85]){
   const q=sampleFormalVisualPlan(p,scope(midnight+p.departureLocalMs+Math.floor(p.travelMs*f)));assert.ok(q);
   assert.equal(formalDistrictAtScene(q.x,q.y,q.city),p.originDistrict);assert.equal(pedestrianRoadPlace(w.at(q.x,q.y),q.x,q.y),null);assert.ok(!blocker('street',q.x,q.y,w,true));
  }
 }
 const sample=async (w,ms)=>(await readLocalFormalPopScene(db,viewAt(w,best.a,ms),S));
 let plan,target,chosenFraction;
 // A model plan may originate on an adjacent tile and not be in the
 // viewport at its midpoint. Verify an actually visible route segment.
 for(const p of best.r.modelPlans){for(const f of [.5,.25,.75,.15,.85]){
   const at=midnight+p.departureLocalMs+Math.floor(p.travelMs*f);
   const s=await sample(w,at);
   if(s.entities.some(e=>e.ordinal===p.ordinal)){plan=p;target=at;chosenFraction=f;break}
  }if(plan)break}
 assert.ok(plan,'at least one actual walking segment is visible in this region');
 const district=plan.originDistrict;
 assert.ok(plan.routeUnits>10&&plan.travelMs>=1000&&plan.pace<=38);assert.equal(plan.formalAssignment,false);assert.equal(plan.formalResidence,false);assert.equal(plan.formalPresence,false);assert.equal(plan.formalPurchase,false);
 const direct=await readGeneratedAdmission(db,{epochId,epochAt,ordinal:plan.ordinal},A);assert.equal(direct.registeredCid,plan.registeredCid);assert.equal(direct.materialized,false);
 assert.notEqual(plan.destination.position.toString(),plan.originAnchor.position.toString());
 const elapsed=250;
 const readBefore=db.reads,t0=performance.now(),r=await sample(w,target);warmMs=performance.now()-t0;const reads=db.reads-readBefore;
 assert.ok(reads<=6+2*FORMAL_SCENE_LIMIT,JSON.stringify({reads}));
 const e=r.entities.find(x=>x.ordinal===plan.ordinal);assert.ok(e,JSON.stringify({plan,r:r.modelPlans.length,entities:r.entities.length}));
 assert.equal(e.registeredCid,plan.registeredCid);assert.equal(e.interactable,false);assert.equal(e.solid,false);assert.equal(e.formalPresence,false);assert.equal(e.job,null);assert.equal(e.home,null);assert.equal(e.workplace,null);
 assert.equal(formalDistrictAtScene(e.x,e.y,e.city),district);assert.equal(pedestrianRoadPlace(w.at(e.x,e.y),e.x,e.y),null);assert.ok(!blocker('street',e.x,e.y,w,true));
 const client=sampleFormalVisualPlan(plan,scope(target));assert.equal(client.x,e.x);assert.equal(client.y,e.y);assert.equal(client.registeredCid,e.registeredCid);
 assert.equal(sampleFormalVisualPlan(plan,{...scope(target),topologyRevision:2}),null);assert.equal(sampleFormalVisualPlan(plan,scope(target+day)),null);
 const frameReads=db.reads,frameStart=performance.now();for(let i=0;i<1000;i++)sampleFormalVisualPlan(plan,scope(target+i%50));const frameMs=performance.now()-frameStart;assert.equal(db.reads,frameReads);
 const again=(await sample(w2,target)).entities.find(x=>x.ordinal===plan.ordinal);
 assert.deepEqual(again,e,'reload independently rebuilt map => same identity/position/day plan');
 const later=(await sample(w,target+elapsed)).entities.find(x=>x.ordinal===plan.ordinal);assert.ok(later);
 const moved=Math.hypot(later.x-e.x,later.y-e.y);assert.ok(moved<=plan.pace*elapsed/1000+1e-5);
 // The waiting windows are public, bounded endpoint pauses, not actual
 // address, school enrollment, job attendance or shopping records.
 for(const [offset,point,kind] of [[plan.departureLocalMs-1000,plan.pathPoints[0],'model_wait_departure'],[plan.departureLocalMs+plan.travelMs+1000,plan.pathPoints.at(-1),'model_wait_arrival'],[plan.returnLocalMs-1000,plan.pathPoints.at(-1),'model_wait_return'],[plan.returnLocalMs+plan.travelMs+1000,plan.pathPoints[0],'model_wait_return_arrival']]){
  const state=sampleFormalVisualPlan(plan,scope(midnight+offset));assert.ok(state);assert.equal(state.intent,kind);assert.equal(state.waiting,true);assert.equal(state.step,0);assert.equal(state.visualStage,'public-plan-wait');assert.ok(Math.hypot(state.x-point[0],state.y-point[1])<=1e-6);assert.equal(state.formalPresence,false);assert.equal(state.home,null);assert.equal(state.workplace,null);assert.equal(pedestrianRoadPlace(w.at(state.x,state.y),state.x,state.y),null);assert.ok(!blocker('street',state.x,state.y,w,true))
 }
 assert.ok(plan.publicWaitMs>=120000&&plan.publicWaitMs<=180000);
 assert.equal(sampleFormalVisualPlan({...plan,publicWaitMs:180001},scope(target)),null);
 const homeward=(await sample(w,midnight+plan.returnLocalMs+Math.floor(plan.travelMs*(1-chosenFraction)))).entities.find(x=>x.ordinal===plan.ordinal);
 assert.ok(homeward);assert.equal(homeward.intent,'return_home');assert.equal(homeward.formalPresence,false);
 const night=(await sample(w,midnight+2*3600000)).entities.find(x=>x.ordinal===plan.ordinal);assert.equal(night,undefined);
 const out=mergeFormalPopScene([{id:e.id,registeredCid:e.registeredCid,solid:true}],r);assert.equal(out.filter(x=>x.id===e.id).length,1);assert.equal(out[0].solid,true);
 assert.equal((await readLocalFormalPopScene(db,best.v,Symbol())).ok,false);
 const bad={...best.v,observer:{...best.v.observer,worldMs:best.v.scope.worldMs-1}};assert.equal((await readLocalFormalPopScene(db,bad,S)).ok,false);
 assert.equal(native.prepare('SELECT total_changes() n').get().n,changes);assert.equal(native.prepare('SELECT count(*) n FROM society_pop_members').get().n,0);
 // Separately materialize a single approved synthetic identity through the real
 // durable adapter. The scene owner may read its independently supplied actual
 // point, but projection may not pretend the old model route is still real.
 const p={epochId,epochAt,ordinal:plan.ordinal,populationReference:direct.populationReference,sourceKind:'generated-npc',sourceKey:direct.populationReference,sourceRevision:0,cid:plan.registeredCid,generation:1,worldVersion,requestId:'fixture-scene-materialization',proofId:'fixture-scene-proof'};
 const proof=await formalPopAdmissionProofDescriptor(p,formalPopDurableAuthority);assert.ok(proof);
 native.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(proof.epochId,proof.epochAt,proof.proofId,proof.kind,proof.ordinal,proof.cid,proof.generation,proof.expectedRevision,proof.worldVersion,proof.payloadHash,proof.authorityDomain);
 assert.equal((await materializeFormalPopMember(db,p,formalPopDurableAuthority)).ok,true);
 const beforeStateRead=native.prepare('SELECT total_changes() n').get().n;
 const noOwner=await sample(w,target);assert.equal(noOwner.entities.find(x=>x.ordinal===plan.ordinal),undefined);assert.equal(noOwner.modelPlans.find(x=>x.ordinal===plan.ordinal),undefined);
 const pos={source:'authoritative-scene',epochId,epochAt,worldVersion,worldMs:target,sceneRevision:1,overlayRevision:1,cid:plan.registeredCid,generation:1,room:'street',city:e.city,position:[e.x,e.y],intent:'dwell'};
 const invalid=await readLocalFormalPopScene(db,{...viewAt(w,best.a,target),readPosition:()=>({...pos,generation:2})},S);assert.equal(invalid.entities.find(x=>x.ordinal===plan.ordinal),undefined);
 const actual=await readLocalFormalPopScene(db,{...viewAt(w,best.a,target),readPosition:()=>pos},S);assert.equal(actual.entities.find(x=>x.ordinal===plan.ordinal)?.formalPresence,true);assert.equal(actual.entities.find(x=>x.ordinal===plan.ordinal)?.positionAuthority,'authoritative-scene-read');assert.equal(actual.entities.find(x=>x.ordinal===plan.ordinal)?.attendanceVerified,false);
 assert.equal(native.prepare('SELECT total_changes() n').get().n,beforeStateRead);
 console.log(JSON.stringify({actualMap:true,geographyCoverage:{districts:coverage.districts,mapped:coverage.withMappedSettlementCenters,unmapped:coverage.unmappedDistricts.length,centers:coverage.mappedCenters},views,selectedPlans:best.r.modelPlans.length,uniquePlans:seenPlans.size,modelIntentCoverage:[...byIntent.values()].map(p=>({intent:p.destination.type,city:p.originCity,venue:p.destination.name,routeUnits:p.routeUnits,travelMs:p.travelMs})),intentViews,citySamples:[...citySamples],checked:r.checkedIdentities,reads,warmMs:Math.round(warmMs),coldMaxMs:Math.round(coldMax),ordinal:plan.ordinal,modelIntent:plan.destination.type,routeUnits:plan.routeUnits,travelMs:plan.travelMs,movedIn250ms:moved,reloadSame:true,returnHome:true,formalMaterializedInitially:0,verifiedSyntheticOwnerOverride:true,modelFallbackSuppressed:true,clientFrame1000ms:Math.round(frameMs),clientFrameDbReads:0,actualDuty:0,writes:0}));
});
