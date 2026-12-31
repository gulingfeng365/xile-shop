import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createMapManifest,measureBuilding,measurePolygon,readMapShard,diffMapManifests,readAdministrativeSeams,planMapChange,validateMapChange,createShadowMapStore,createMapManifestReader,readMapManifest} from './xl-map-02-a-manifest.mjs';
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

test('bounded shadow store reuses exact unchanged shards and preserves base rollback reference',()=>{
 const id=manifest.shards[0].shardId;
 const expectedBase={sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest};
 const nextInputs=structuredClone(inputs);nextInputs.revision='shadow-local-stage';
 const target=nextInputs.boundaries.features.find(f=>f.id===id);
 const ring=target.geometry.type==='Polygon'?target.geometry.coordinates[0]:target.geometry.coordinates[0][0];
 ring[1][0]+=.000001;
 const next=createMapManifest(nextInputs),plan=planMapChange(manifest,next,{expectedBase,declaredDistricts:[id]});
 const store=createShadowMapStore(manifest,{expectedBase,maxStages:3});
 const initial=store.stats();assert.equal(initial.contentObjects,296);
 const receipt=store.stageMapChange(plan,next,{expectedBase,requestId:'fixture-one'});
 assert.equal(receipt.newContentObjects,plan.changedDistricts.length);assert.equal(receipt.reusedShardCount,plan.unchangedDistricts.length);
 assert.equal(receipt.activationEligible,false);
 const committed=store.stats();assert.equal(committed.contentObjects,296+plan.changedDistricts.length);
 assert.deepEqual(store.stageMapChange(plan,next,{expectedBase,requestId:'fixture-one'}),receipt);
 assert.deepEqual(store.stats(),committed);
 for(const s of next.shards) {
   const value=store.readStagedShard(receipt.candidateReferenceId,s.shardId,s.digest);
   assert.deepEqual(value,s.payload);
 }
 const original=manifest.shards.find(s=>s.shardId===id);
 assert.equal(store.readStagedShard(receipt.stageId,id,original.digest),null);
 assert.deepEqual(store.readStagedShard(receipt.rollbackReference,id,original.digest),original.payload);
 assert.deepEqual(store.rollbackReference(receipt.stageId),store.readReference(store.baseReferenceId));
 const escaped=store.readReference(receipt.stageId);escaped.shards[0].digest='tampered';
 assert.notEqual(store.readReference(receipt.stageId).shards[0].digest,'tampered');
 assert.throws(()=>store.stageMapChange(plan,next,{expectedBase:{...expectedBase,sourceRevision:'stale'},requestId:'fixture-one'}),/Stale/);
 const corrupt=structuredClone(next);corrupt.shards[0].payload.cityId='bad';
 assert.throws(()=>store.stageMapChange(plan,corrupt,{expectedBase,requestId:'fixture-bad'}),/Invalid shadow shard/);
 const other=createMapManifest({...nextInputs,revision:'other-stage'}), otherPlan=planMapChange(manifest,other,{expectedBase,declaredDistricts:[id]});
 assert.throws(()=>store.stageMapChange(otherPlan,other,{expectedBase,requestId:'fixture-one'}),/conflict/);
 assert.deepEqual(store.stats(),committed);
 const second=store.stageMapChange(otherPlan,other,{expectedBase,requestId:'fixture-other'});
 assert.notEqual(second.candidateReferenceId,receipt.candidateReferenceId);
 assert.equal(second.newContentObjects,0);assert.equal(store.stats().contentObjects,committed.contentObjects);
 const limited=createShadowMapStore(manifest,{expectedBase,maxBytes:initial.contentBytes,maxStages:1});
 assert.throws(()=>limited.stageMapChange(plan,next,{expectedBase,requestId:'budget'}),/budget/);
 assert.deepEqual(limited.stats(),initial);
 const stageLimited=createShadowMapStore(manifest,{expectedBase,maxStages:1});
 stageLimited.stageMapChange(plan,next,{expectedBase,requestId:'one'});
 const stageStats=stageLimited.stats();
 assert.throws(()=>stageLimited.stageMapChange(otherPlan,other,{expectedBase,requestId:'two'}),/limit/);
 assert.deepEqual(stageLimited.stats(),stageStats);
});

test('national lightweight index with revision-pinned district and digest-only payload query',()=>{
 const reader=createMapManifestReader(manifest);
 const query={world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest};
 const idx=reader.readMapManifest(query);
 assert.equal(idx.selectedCount,296);
 assert.equal(idx.shards.filter(s=>Object.hasOwn(s,'payload')).length,0);
 assert.ok(idx.shards.every(s=>!Object.hasOwn(s,'tiles')&&!Object.hasOwn(s,'boundary')&&s.tileDependencies.length>0));
 const bytes=value=>Buffer.byteLength(JSON.stringify(value),'utf8');
 const fullBytes=bytes(manifest),indexBytes=bytes(idx);
 assert.ok(indexBytes<fullBytes/4,`full=${fullBytes}, index=${indexBytes}`);
 for(const shard of manifest.shards) {
   const district=reader.readMapManifest({...query,districtId:shard.shardId});
   assert.equal(district.selectedCount,1);
   assert.equal(district.shards[0].digest,shard.digest);
   assert.deepEqual(reader.readMapShard({...query,shardId:shard.shardId,digest:shard.digest}),shard.payload);
   assert.equal(reader.readMapShard({...query,shardId:shard.shardId,digest:'bad'}),null);
 }
 const district=reader.readMapManifest({...query,districtId:manifest.shards[0].shardId});
 console.log(JSON.stringify({fullBytes,indexBytes,districtIndexBytes:bytes(district),reductionPercent:(100*(1-indexBytes/fullBytes)).toFixed(2)}));
 assert.deepEqual(readMapManifest(manifest,query),idx);
 assert.equal(reader.readMapManifest({...query,revision:'stale'}),null);
 assert.equal(reader.readMapManifest({...query,manifestDigest:'wrong'}),null);
 assert.equal(reader.readMapManifest({...query,districtId:'unknown'}),null);
 assert.equal(reader.readMapShard({...query,revision:'stale',shardId:manifest.shards[0].shardId,digest:manifest.shards[0].digest}),null);
 idx.shards[0].tileDependencies.length=0;
 assert.ok(reader.readMapManifest(query).shards[0].tileDependencies.length>0);
 assert.equal(reader.readMapManifest(query).activationEligible,false);
});

test('verified old/new tile incidence preserves legacy plan/receipt hashes, all 296 scopes and immutable base',()=>{
 const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const nextInputs=structuredClone(inputs);
 const tile=nextInputs.spatialIndex.find(t=>t.tile==='0/12');
 const removed='YD-YJ-03-D02',retained='YD-YJ-03-D05';
 assert.ok(tile.areas.includes(removed)&&tile.areas.includes(retained));
 tile.areas=tile.areas.filter(id=>id!==removed);
 nextInputs.revision='isolated-incidence-removal';
 const candidate=createMapManifest(nextInputs);
 const expectedBase={sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest};
 const scenarios=[
  [[removed],'424d2828e5c87bf9430bac9c12c595fcea4e7da00e3cd40aeaac9afed4ed47df','4a6a633c766f260fa19172fe30949f731fe382b62fdfb40afb57437ffaa260ce',5],
  [manifest.shards.map(s=>s.shardId),'67c2453df311fbeb2b1ee9e0581c15821e295921185178726e85483ff9a07bc2','a4937610011befea62f822a441b825acfd1bb7df09c5729860ff7495d8c6481c',296]
 ];
 for(const [declaredDistricts,planId,receiptDigest,dependencyCount] of scenarios){
  const externalBase=structuredClone(manifest);
  const plan=planMapChange(externalBase,candidate,{expectedBase,declaredDistricts});
  assert.deepEqual(plan.changedDistricts,[removed,retained]);
  assert.deepEqual(plan.changedSharedTiles,['0/12']);
  assert.equal(plan.dependencyValidationDistricts.length,dependencyCount);
  assert.equal(plan.unchangedDistricts.length,294);
  assert.equal(plan.planId,planId);
  const store=createShadowMapStore(externalBase,{expectedBase});
  externalBase.shards[0].payload.cityId='outside-mutation';
  const initial=store.stats();
  const receipt=store.stageMapChange(plan,candidate,{expectedBase,requestId:'fixed'});
  assert.equal(sha(receipt),receiptDigest);
  assert.equal(receipt.reusedShardCount,294);
  assert.equal(receipt.newContentObjects,2);
  assert.equal(store.stats().contentObjects,initial.contentObjects+2);
  const corrupt=structuredClone(candidate);
  // Even a same-request retry with a freshly re-hashed but inconsistent
  // tile incidence cannot escape complete nationwide verification.
  const shard=corrupt.shards.find(s=>s.shardId===retained);
  shard.payload.tiles.find(t=>t.tile==='0/12').areas.push(removed);
  shard.digest=sha(shard.payload);
  corrupt.manifestDigest=sha(corrupt.shards.map(s=>[s.shardId,s.digest]));
  assert.throws(()=>store.stageMapChange(plan,corrupt,{expectedBase,requestId:'fixed'}),/Incomplete shared tile/);
  const candidateTamper=structuredClone(candidate);
  candidateTamper.shards.at(-1).payload.cityId='tamper-outside-dirty-district';
  assert.throws(()=>store.stageMapChange(plan,candidateTamper,{expectedBase,requestId:'fixed'}),/Invalid shadow shard/);
  assert.deepEqual(store.stageMapChange(plan,candidate,{expectedBase,requestId:'fixed'}),receipt);
  // The untrusted original argument is not used as the private verified base.
  const before=manifest.shards[0];
  assert.deepEqual(store.readStagedShard(receipt.rollbackReference,before.shardId,before.digest),before.payload);
 }
});
