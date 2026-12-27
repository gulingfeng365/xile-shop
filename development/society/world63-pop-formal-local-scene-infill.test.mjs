import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {join} from 'node:path';import {performance} from 'node:perf_hooks';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {wards} from '../../site/city2d-atlas.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {day} from '../../site/city2d-routine.js';
import {sampleFormalVisualPlan} from '../../site/city2d-formal-local-scene-render.js';
import {formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission,readGeneratedAdmission} from './world63-pop-formal-generated-admission.mjs';
import {formalPopSceneAuthority as S,readLocalFormalPopScene,formalDistrictAtScene,formalSceneGeographyCoverage,formalLocalSceneTileOrigin,mergeFormalPopScene,FORMAL_SCENE_LIMIT} from './world63-pop-formal-local-scene.mjs';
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
test('actual new district map tokens gate the scene cohort; no fictitious address, assignment or service',async t=>{
 const native=new DatabaseSync(':memory:'),db=adapter(native);t.after(()=>native.close());await init(native,db);const w=map(),v=scope(midnight+8*3600000);
 const covered=formalSceneGeographyCoverage(w);assert.equal(covered.withMappedSettlementCenters,296);assert.equal(covered.infillCenters,233);assert.equal(covered.mappedCenters,4643);
 assert.equal(covered.unmappedDistricts.length,0);
 const anchors=new Set();let verified=0,extensions=0;for(const spec of districtInfillSites){
  // Only the original nine cells per district are formal population anchors.
  const extension=anchors.has(spec.district);anchors.add(spec.district);
  for(const [u,z] of [[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){
   const tile=w.at((spec.i+u)*width+420,originY(spec.j+z)+220),actual=formalLocalSceneTileOrigin(tile);
   if(extension){assert.equal(tile.districtSettlement?.id,spec.source);assert.equal(actual,null);extensions++;continue}
   assert.equal(actual?.district,spec.district);assert.equal(actual.anchorKey,'infill:'+spec.source);
   assert.equal(formalLocalSceneTileOrigin({...tile,districtSettlement:{...tile.districtSettlement,id:'forged-other-id'}}),null);
   verified++;
  }
 }
 assert.equal(verified,2097);assert.equal(extensions,180);
 const writes=native.prepare('SELECT total_changes() n').get().n,samples=[],seen=new Set();
 for(const spec of districtInfillSites.filter((_,i)=>i%19===0).slice(0,12)){
  const center=w.at(spec.i*width+420,originY(spec.j)+220),origin=formalLocalSceneTileOrigin(center);
  const point=center.lots.find(q=>q.verifiedApproach)?.verifiedApproach;assert.ok(point);
  const tiles=[];for(const [u,z] of [[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]])tiles.push(w.at((spec.i+u)*width+420,originY(spec.j+z)+220));
  const r=await readLocalFormalPopScene(db,{map:w,observer:{room:'street',city:origin.city,position:point,worldVersion:v.worldVersion,worldMs:v.worldMs,sceneRevision:v.sceneRevision},visibleTiles:tiles,scope:v},S);
  assert.ok(r.ok,JSON.stringify(r));assert.ok(r.checkedIdentities<=12);assert.ok(r.districtReads<=4);for(const p of r.modelPlans){assert.equal(p.originDistrict,spec.district);assert.equal(p.formalPresence,false);assert.equal(p.formalResidence,false);assert.equal(p.formalPurchase,false);assert.equal(p.formalAssignment,false);assert.ok(!seen.has(p.registeredCid));seen.add(p.registeredCid);}
  samples.push({district:spec.district,plans:r.modelPlans.length,checked:r.checkedIdentities,actualAttendanceAdded:0});
 }
 assert.ok(samples.some(x=>x.plans>0));assert.equal(native.prepare('SELECT total_changes() n').get().n,writes);console.log(JSON.stringify({verifiedInfillTileTokens:verified,geometryOnlyExtensionTiles:extensions,coverage:covered.withMappedSettlementCenters,mappedCenters:covered.mappedCenters,forgedMarkerDenied:true,samples,registeredIdentityDoNotDuplicate:seen.size,actualAttendanceAdded:0,writes:0}));
});
