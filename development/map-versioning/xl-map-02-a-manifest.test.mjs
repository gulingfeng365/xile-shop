import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createMapManifest,measureBuilding,measurePolygon,readMapShard,diffMapManifests,readAdministrativeSeams,planMapChange,validateMapChange} from './xl-map-02-a-manifest.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const inputs={regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'};
const manifest=createMapManifest(inputs);
const square=(x,y,size)=>[[x,y],[x+size,y],[x+size,y+size],[x,y+size],[x,y]];
const polygon=(...coordinates)=>({type:'Polygon',coordinates});
test('national candidate manifest preserves all stable district IDs and hierarchy',()=>{
 assert.equal(manifest.stateCount,12);assert.equal(manifest.cityCount,63);assert.equal(manifest.shards.length,296);
 assert.equal(new Set(manifest.shards.map(s=>s.stateId)).size,12);
 assert.equal(new Set(manifest.shards.map(s=>s.cityId)).size,63);
 for(const shard of manifest.shards){
  assert.ok(shard.candidateBoundaryM2>0);assert.ok(shard.tileIds.length);
  assert.equal(shard.navRevision,null);
  assert.equal(readMapShard(manifest,shard.shardId,shard.digest).districtId,shard.districtId);
  assert.equal(readMapShard(manifest,shard.shardId,'stale'),null);
 }
 for(const row of ruralDistrictShards){
   const bytes=fs.readFileSync(new URL('../../site/'+row.asset.split('/').at(-1),import.meta.url));
   assert.equal(bytes.length,row.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);
   assert.deepEqual(manifest.shards.find(s=>s.shardId===row.district).ruralAsset,row);
 }
});
test('content-addressed delta preserves unrelated shard digests',()=>{
 const boundaries=structuredClone(inputs.boundaries);const target=boundaries.features.find(f=>f.id===manifest.shards[0].shardId);
 const ring=target.geometry.type==='Polygon'?target.geometry.coordinates[0]:target.geometry.coordinates[0][0];
 ring[1][0]+=.000001;
 const next=createMapManifest({...inputs,boundaries,revision:'candidate-next'});
 const delta=diffMapManifests(manifest,next);
 assert.ok(delta.changed.includes(target.id));
 const neighbors=new Set(manifest.seams.filter(s=>s.districtIds.includes(target.id)).flatMap(s=>s.districtIds));
 assert.ok(delta.changed.every(id=>neighbors.has(id)));assert.equal(delta.changed.length+delta.unchanged.length,296);
 assert.equal(delta.activationEligible,false);
 const forged=structuredClone(manifest); forged.shards[0].payload.cityId='wrong';
 assert.equal(readMapShard(forged,forged.shards[0].shardId,forged.shards[0].digest),null);
});
test('scale, holes, translation, setback and unknown floor/usable facts',()=>{
 const g=polygon(square(7890000,8330000,240),square(7890048,8330048,48));
 assert.equal(measurePolygon(g),96);
 const f=polygon(square(7890000,8330000,120));
 const measured=measureBuilding({id:'original-id',footprint:g,geometryValidated:true,floorCoverageComplete:true,floors:[{id:'1',geometry:g,nonUsableM2:10},{id:'2',geometry:f,nonUsableM2:5}]});
 assert.equal(measured.grossM2,121);assert.equal(measured.usableM2,106);
 assert.equal(measureBuilding({id:'original-id',footprint:g,geometryValidated:true}).grossM2,null);
 assert.equal(measureBuilding({id:'original-id',footprint:g}).footprintM2,null);
 assert.throws(()=>measureBuilding({id:'original-id',geometryValidated:true,floors:[{id:'1',geometry:f,nonUsableM2:26}]}));
 assert.throws(()=>measurePolygon(polygon([[0,0],[1,0],[1,1],[0,1]])));
});

test('exact administrative seam dependencies, not inferred physical topology',()=>{
 assert.equal(manifest.seams.reduce((sum,s)=>sum+s.segments.length,0),405);
 assert.equal(new Set(manifest.seams.flatMap(s=>s.districtIds)).size,296);
 for(const seam of manifest.seams) for(const id of seam.districtIds){
   assert.ok(manifest.shards.find(s=>s.shardId===id).payload.boundarySeams.some(s=>s.seamId===seam.seamId&&s.revision===seam.revision));
   assert.equal(seam.navRevision,null);
 }
 assert.throws(()=>readAdministrativeSeams({...inputs.boundaries,localFrame:'unknown'}));
 const partial=measureBuilding({id:'original-id',geometryValidated:true,floors:[{id:'1',geometry:polygon(square(0,0,240)),nonUsableM2:10}]});
 assert.equal(partial.grossM2,null); assert.equal(partial.suppliedGrossM2,100);
 assert.equal(partial.usableM2,null); assert.equal(partial.suppliedUsableM2,90);
});

test('shadow plans pin base and candidate, include actual shared dependencies, disallow activation',()=>{
 const id=manifest.shards[0].shardId;
 const nextInputs=structuredClone(inputs);
 const tile=manifest.shards[0].tileIds.find(t=>inputs.spatialIndex.find(x=>x.tile===t).areas.filter(a=>manifest.shards.some(s=>s.shardId===a)).length>1);
 assert.ok(tile);
 nextInputs.spatialIndex.find(x=>x.tile===tile).landmarks ??= [];
 nextInputs.spatialIndex.find(x=>x.tile===tile).landmarks.push('candidate-fixture-only');
 nextInputs.revision='isolated-candidate';
 const next=createMapManifest(nextInputs), expectedBase={sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest};
 const plan=planMapChange(manifest,next,{expectedBase,declaredDistricts:[id]});
 const holders=inputs.spatialIndex.find(x=>x.tile===tile).areas.filter(a=>manifest.shards.some(s=>s.shardId===a)).sort();
 assert.deepEqual(plan.changedDistricts,holders);assert.deepEqual(plan.changedSharedTiles,[tile]);
 assert.ok(holders.every(x=>plan.dependencyValidationDistricts.includes(x)));
 assert.equal(plan.activationEligible,false);
 const validation=validateMapChange(plan,manifest,next,{expectedBase});
 assert.ok(validation.candidateStructureVerified);assert.equal(validation.formalValidationComplete,false);
 assert.ok(validation.unresolved.includes('navigation-compatibility'));
 assert.throws(()=>validateMapChange(plan,manifest,next,{expectedBase:{...expectedBase,sourceRevision:'stale'}}),/Stale/);
 assert.throws(()=>validateMapChange({...plan,activationEligible:true},manifest,next,{expectedBase}),/Changed plan/);
 const corrupt=structuredClone(next);corrupt.shards[0].payload.tiles[0].areas=[];
 assert.throws(()=>validateMapChange(plan,manifest,corrupt,{expectedBase}),/Invalid shadow shard/);
 const unrelated=manifest.shards.find(s=>!holders.includes(s.shardId)).shardId;
 assert.throws(()=>planMapChange(manifest,next,{expectedBase,declaredDistricts:[unrelated]}),/Undeclared tile/);
});
test('identical-content newer source revision still rejects use of an old candidate plan',()=>{
 const expectedBase={sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest};
 const next=createMapManifest({...inputs,revision:'candidate-one'}), other=createMapManifest({...inputs,revision:'candidate-two'});
 assert.equal(next.manifestDigest,other.manifestDigest);
 const plan=planMapChange(manifest,next,{expectedBase,declaredDistricts:[manifest.shards[0].shardId]});
 assert.equal(plan.changedDistricts.length,0);
 assert.throws(()=>validateMapChange(plan,manifest,other,{expectedBase}),/Changed plan/);
});
