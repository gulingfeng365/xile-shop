import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {manifest,base,owner} from './xl-map-02-a-object-delta-fixture.mjs';
import {createCandidateComponentTopology} from './xl-map-02-a-component-topology.mjs';
import {createShadowObjectStore,restoreShadowObjectStore,objectArchivePin} from './xl-map-02-a-object-delta.mjs';
import {pixelsPerKm} from '../../site/city2d-grid.js';
const t=createCandidateComponentTopology(manifest),districts=['YD-BC-01-D01','YD-BC-01-D02'];
const seam=manifest.seams.find(s=>s.districtIds.join()===districts.join());
const [a,b]=seam.segments.find(([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])>.1);
const [x,y]=a.map((v,i)=>(v+b[i])/2*pixelsPerKm);
const components=[
 {componentId:'isolated-geometry-cross-edge',sourceObjectId:'isolated-candidate-cross-edge',rectangle:[x-240,y-240,480,480],declaredDistricts:districts},
 {componentId:'isolated-geometry-single-edge',sourceObjectId:'isolated-candidate-single-edge',rectangle:[x+240,y-240,240,100],declaredDistricts:[districts[0]]}
];
const hash=s=>createHash('sha256').update(s).digest('hex');
const check=(c,ds=districts,extra={})=>t.checkComponents({components:c,declaredDistricts:ds,...extra});
test('actual original shared slanted seam: verified open-cell partition, exact adjacency and unknown ownership',()=>{
 const p=check(components);assert.equal(p.candidateTopologyVerified,true,p.reason);
 assert.equal(p.components.find(c=>c.componentId===components[0].componentId).boundaryCoverage.crossDistrictUnionVerified,true);
 assert.equal(p.crossDistrictSeamEvidence.length,1);assert.equal(p.crossDistrictSeamEvidence[0].seamId,seam.seamId);
 assert.equal(p.adjacencies.length,1);assert.equal(p.adjacencies[0].lengthM,100/24);
 assert.equal(p.actualLandRights,null);assert.equal(p.actualRoadAccess,null);assert.equal(p.activationEligible,false);
 assert.equal(p.formalTopologyVerified,false);assert.equal(p.componentAreaM2,(480*480+240*100)/576);
 assert.equal(check(components,[districts[0]]).candidateTopologyVerified,false);
 const wrong=structuredClone(components);wrong[0].declaredDistricts=[districts[0]];assert.equal(check(wrong).candidateTopologyVerified,false);
 const overlap=structuredClone(components);overlap[1].rectangle[0]-=1;assert.equal(check(overlap).candidateTopologyVerified,false);
 const gap=structuredClone(components);gap[1].rectangle[0]+=1;assert.equal(check(gap).candidateTopologyVerified,false);
 assert.equal(check(gap,districts,{connectivity:'independent'}).candidateTopologyVerified,true);
});
function candidate(c,entrance){
 const p=check([c],c.declaredDistricts,{originalEntrance:entrance,connectivity:'independent'});assert.equal(p.candidateTopologyVerified,true,p.reason);
 return {id:c.sourceObjectId,layer:'physical',sourceId:c.sourceObjectId,districtIds:c.declaredDistricts,
  dependencies:p.shardDependencies.map(({districtId,shardDigest})=>({districtId,shardDigest})),appearance:null,
  geometry:{type:'owner-rectilinear-components',entrance,components:[c],connectivity:'independent',componentGeometryDigest:p.componentGeometryDigest,originalFootprint:null,entrancePolicy:'declared-district-only'},
  evidenceDigest:hash('isolated test geometry candidate, no rights:'+c.componentId)};
}
test('atomic cross-shard candidate uses existing plan/validate/stage/archive, two districts changed, 294 original references untouched',()=>{
 const records=[candidate(components[0],[x-500,y-500]),candidate(components[1],[x+500,y])];
 const ownerOnly=(r,scope)=>records.some(x=>JSON.stringify(x)===JSON.stringify(r))||owner(r,scope);
 // Explicit fixture-only authority; not original owner rights or a production ID.
 const verify=(r,scope)=>records.some(x=>x.id===r?.id&&x.evidenceDigest===r.evidenceDigest)||ownerOnly(r,scope);
 const store=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:verify});
 const req={expectedBaseDigest:base.snapshotDigest,requestId:'isolated-cross-seam-batch',operations:records.map(record=>({operation:'add-physical-candidate',id:record.id,expectedObjectDigest:null,record})),declaredDistricts:districts};
 const plan=store.planObjectDelta(req);assert.equal(plan.componentSet.componentCount,2);assert.equal(plan.componentSet.componentOwnerCount,2);
 const validated=store.validateObjectDelta({...req,expectedPlanId:plan.planId});
 assert.throws(()=>store.stageObjectDelta({...req,expectedPlanId:'wrong'}),/validation mismatch/);
 assert.equal(store.stats().stages,0);
 const receipt=store.stageObjectDelta({...req,expectedPlanId:plan.planId,expectedValidationDigest:validated.validationDigest});
 assert.equal(receipt.changes.length,2);assert.equal(receipt.unchangedDistricts.length,294);assert.equal(store.dirtyDiagnostics().lastDirtyWork.dirtyDistricts,2);assert.equal(store.dirtyDiagnostics().lastDirtyWork.physicalLayers,2);assert.equal(store.dirtyDiagnostics().lastDirtyWork.visualLayers,0);assert.deepEqual(receipt.componentSet,plan.componentSet);
 for(const s of base.shards){
   assert.deepEqual(store.readDistrict({snapshotDigest:receipt.rollbackSnapshotDigest,districtId:s.districtId}),s);
   if(!districts.includes(s.districtId))assert.deepEqual(store.readDistrict({snapshotDigest:receipt.candidateSnapshotDigest,districtId:s.districtId}),s);
 }
 const archive=store.archive(receipt.stageId),restored=restoreShadowObjectStore(archive,{expectedArchiveDigest:objectArchivePin(archive),manifest,baseSnapshot:base,verifyOwnerRecord:verify});
 assert.deepEqual(restored.receipt,receipt);assert.equal(receipt.activationEligible,false);assert.deepEqual(store.stageObjectDelta(req),receipt);
 const bad=structuredClone(req);bad.operations[0].record.geometry.componentGeometryDigest='a'.repeat(64);assert.throws(()=>store.planObjectDelta(bad),/topology unverified/);
 // Individually valid records that overlap cannot be staged as an atomic batch.
 const overlap=structuredClone(components[1]);overlap.rectangle[0]-=1;
 const extra=candidate(overlap,[x+500,y]);
 const conflict={...req,requestId:'test-overlap',operations:[req.operations[0],{...req.operations[1],record:extra}]};
 assert.throws(()=>store.planObjectDelta(conflict),/Atomic component set unverified/);assert.equal(store.stats().stages,1);
});
const bfile=process.env.XL_MAP_A_B_RECTILINEAR_FIXTURE;
test('actual C25 five-component union is geometry-only; exact B24 current road conflict remains independently blocked',{skip:!bfile},()=>{
 const bytes=fs.readFileSync(bfile);assert.equal(hash(bytes),'503d90295085b1486a2f14c60fb1d6bd9b1d331e859943137ebda394ace76400');
 const {request:q,receipt:r}=JSON.parse(bytes);
 const p=check(q.components.map((rectangle,i)=>({componentId:q.buildingId+'/piece-'+i,sourceObjectId:q.buildingId,rectangle,declaredDistricts:[q.districtId]})),[q.districtId],
  {originalEntrance:q.originalMarker,originalFootprint:q.originalRect,entrancePolicy:'outside-components'});
 assert.equal(p.candidateTopologyVerified,true,p.reason);assert.equal(p.originalDoorPreserved,true);assert.equal(p.originalFootprintPreserved,true);
 assert.equal(p.componentAreaM2,133.0034722222222);assert.equal(p.actualRoadAccess,null);
 assert.equal(r.requestDigest,q.requestDigest);assert.equal(r.componentDigest,q.componentDigest);
 assert.equal(r.status,'blocked-candidate-observation-only');assert.equal(r.physicalEvidence.footwayWitnesses.length,54);
 assert.equal(r.physicalEvidence.groundWitnesses.length,747);assert.equal(r.physicalEvidence.sampledTileKeys.length,2);
 assert.equal(r.physicalEvidence.vehicleTests,0);assert.equal(r.actualConstructionApproved,false);
});
