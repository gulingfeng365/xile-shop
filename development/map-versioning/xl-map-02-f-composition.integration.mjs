// Run in an isolated composition containing the exact owner modules, or pass
// their checked-out URLs. Do not silently fall back to fake proofs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeQinglanRead} from './xl-map-02-f-composition.mjs';
const a=await import(process.env.XL_MAP_A_MODULE??'./xl-map-02-a-manifest.mjs');
const b=await import(process.env.XL_MAP_B_MODULE??'./xl-map-02-b-access.mjs');
const p=composeQinglanRead({a,b});
test('actual A/B read composition and exact six-city-district windows',()=>{
 console.log(JSON.stringify(p.coverage));
 assert.equal(p.coverage.blockSamples,54);assert.equal(p.coverage.verifiedAIndexBlocks,54);
 assert.equal(p.coverage.fGeometrySeams,72);
 assert.equal(p.coverage.mappedDoors,126);
 assert.equal(p.coverage.bLocalRoadEdgeDoors+p.coverage.bUnknownDoors,126);
 assert.ok(p.coverage.bLocalRoadEdgeDoors>0);
 assert.equal(new Set(p.rows.map(r=>r.shardId)).size,6);
 for(const r of p.rows){
   assert.equal(r.shardId,r.districtId);assert.equal(r.navRevision,null);
   assert.ok(r.blocks.every(b=>b.geographicSampleMatch&&b.shadowIndexMatch&&b.doors.every(d=>!d.formalArrivalVerified&&!d.boardingVerified)));
   assert.ok(r.seams.every(e=>e.bRoadEdgeEvidenceDoesNotCertifySeam&&!e.serviceVerified));
 }
 assert.equal(p.activationEligible,false);assert.equal(p.formalValidationComplete,false);
});
test('mismatched owner digest and wrong door receipt are rejected',()=>{
 assert.throws(()=>composeQinglanRead({a:{...a,readMapShard:()=>null},b}),/invalid district shard/);
 assert.throws(()=>composeQinglanRead({a,b:{...b,localDoorAccess:()=>({id:'other',origin:[0,0]})}}),/door evidence mismatch/);
});
