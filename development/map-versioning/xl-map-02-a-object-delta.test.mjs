import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createShadowObjectIndex,createShadowObjectStore,objectArchivePin,restoreShadowObjectStore} from './xl-map-02-a-object-delta.mjs';
import {manifest,map,physical,base,owner,stage,ops,declared,before,after,visual,rawById,pin,f} from './xl-map-02-a-object-delta-fixture.mjs';
test('real 252 stable source objects, F visual overlay and isolated physical edit stage only declared shards',()=>{
 assert.equal(base.objects.length,252);assert.equal(base.shards.length,296);
 assert.equal(new Set(physical.map(r=>manifest.shards.find(s=>s.districtId===r.districtIds[0]).cityId)).size,63);
 const store=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner});
 const receipt=store.stageObjectDelta(stage);
 assert.equal(receipt.changes.length,2);assert.equal(receipt.unchangedDistricts.length,294);
 assert.deepEqual(receipt.changes.map(c=>[c.districtId,c.physicalChanged,c.visualChanged]).sort(),
  [[before.districtIds[0],true,false],[visual.districtIds[0],false,true]].sort());
 assert.equal(receipt.activationEligible,false);
 for(const s of base.shards){
   const candidate=store.readDistrict({snapshotDigest:receipt.candidateSnapshotDigest,districtId:s.districtId});
   if(!declared.includes(s.districtId))assert.deepEqual(candidate,s);
   assert.deepEqual(store.readDistrict({snapshotDigest:receipt.rollbackSnapshotDigest,districtId:s.districtId}),s);
 }
 for(const obj of base.objects){
   const read=store.readObject({snapshotDigest:receipt.rollbackSnapshotDigest,id:obj.id});
   assert.deepEqual(read,obj);
   if(obj.id!==before.id)assert.deepEqual(store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:obj.id}),obj);
 }
 const created=store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:visual.id});
 assert.deepEqual(created.geometry,visual.geometry);assert.deepEqual(created.appearance,visual.appearance);
 assert.equal(store.readObject({snapshotDigest:receipt.rollbackSnapshotDigest,id:visual.id}),null);
 assert.deepEqual(store.stageObjectDelta(stage),receipt);assert.equal(store.stats().stages,1);
 assert.equal(store.rollbackReference(receipt.stageId),base.snapshotDigest);
 const archive=store.archive(receipt.stageId),pin=objectArchivePin(archive);
 const dir=fs.mkdtempSync('/tmp/xl-map-02-a-object-archive-');
 try{
   fs.writeFileSync(dir+'/candidate.json',archive);
   const recovered=restoreShadowObjectStore(fs.readFileSync(dir+'/candidate.json','utf8'),{expectedArchiveDigest:pin,manifest,baseSnapshot:base,verifyOwnerRecord:owner});
   assert.deepEqual(recovered.receipt,receipt);
   for(const s of base.shards)assert.deepEqual(recovered.store.readDistrict({snapshotDigest:receipt.rollbackSnapshotDigest,districtId:s.districtId}),s);
   for(const r of base.objects)assert.deepEqual(recovered.store.readObject({snapshotDigest:receipt.rollbackSnapshotDigest,id:r.id}),r);
   assert.deepEqual(recovered.store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:visual.id}),created);
   assert.throws(()=>restoreShadowObjectStore(archive+' ',{expectedArchiveDigest:pin,manifest,baseSnapshot:base,verifyOwnerRecord:owner}),/pin mismatch/);
   const child=spawnSync(process.execPath,['--input-type=module','-e',`
     import fs from 'node:fs';
     import {manifest,base,owner} from './development/map-versioning/xl-map-02-a-object-delta-fixture.mjs';
     import {restoreShadowObjectStore} from './development/map-versioning/xl-map-02-a-object-delta.mjs';
     const {store,receipt}=restoreShadowObjectStore(fs.readFileSync(process.argv[1],'utf8'),{expectedArchiveDigest:process.argv[2],manifest,baseSnapshot:base,verifyOwnerRecord:owner});
     for(const s of base.shards)if(JSON.stringify(store.readDistrict({snapshotDigest:receipt.rollbackSnapshotDigest,districtId:s.districtId}))!==JSON.stringify(s))throw Error('rollback shard mismatch');
     for(const o of base.objects)if(JSON.stringify(store.readObject({snapshotDigest:receipt.rollbackSnapshotDigest,id:o.id}))!==JSON.stringify(o))throw Error('rollback object mismatch');
     console.log(JSON.stringify(receipt));
   `,dir+'/candidate.json',pin],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000});
   assert.equal(child.status,0,child.stderr);assert.deepEqual(JSON.parse(child.stdout),receipt);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('duplicate stable ID, stale digest and permission, incorrect declared scope and visual geometry escape fail with no partial stage',()=>{
 const store=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner});
 assert.throws(()=>createShadowObjectIndex({manifest,records:[...physical,physical[0]],verifyOwnerRecord:owner}),/Repeated stable object/);
 assert.throws(()=>store.stageObjectDelta({...stage,expectedBaseDigest:'bad'}),/Stale object snapshot/);
 assert.throws(()=>store.stageObjectDelta({...stage,operations:[...ops,ops[0]]}),/Repeated/);
 assert.throws(()=>store.stageObjectDelta({...stage,declaredDistricts:[declared[0]]}),/impact declaration/);
 assert.throws(()=>store.stageObjectDelta({...stage,operations:[{...ops[0],expectedObjectDigest:'stale'},ops[1]]}),/Stale object digest/);
 const wrong=structuredClone(visual);wrong.geometry.sourceGeometryDigest='f'.repeat(64);
 assert.throws(()=>store.stageObjectDelta({...stage,operations:[ops[0],{...ops[1],record:wrong}]}),/owner candidate evidence/);
 const bad=structuredClone(after);bad.dependencies[0].shardDigest='f'.repeat(64);
 assert.throws(()=>store.stageObjectDelta({...stage,operations:[{...ops[0],record:bad},ops[1]]}),/Wrong object shard/);
 assert.equal(store.stats().stages,0);assert.equal(store.stats().requests,0);
 // Both variants individually valid, but same request ID cannot mean two
 // different plans or masks for the same verified baseline.
 store.stageObjectDelta(stage);
 assert.throws(()=>store.stageObjectDelta({...stage,operations:[ops[1]],declaredDistricts:[visual.districtIds[0]]}),/request ID conflict/);
 assert.equal(store.stats().stages,1);
});
test('polygon owner adapter conservatively binds supplied polygon and original entrance without granting construction',()=>{
 const [x,y,w,h]=before.geometry.stopBox,polygon=structuredClone(before);
 polygon.geometry={type:'owner-footprint-polygon',entrance:before.geometry.entrance,
   footprint:{type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]}};
 polygon.evidenceDigest='a'.repeat(64);
 const fixtureOwner=(record,context)=>context.operation==='replace-physical-geometry'&&JSON.stringify(record)===JSON.stringify(polygon)||owner(record,context);
 const store=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:fixtureOwner});
 const operation={...ops[0],record:polygon};
 const receipt=store.stageObjectDelta({...stage,operations:[operation],declaredDistricts:[before.districtIds[0]],requestId:'fixture-polygon'});
 assert.equal(receipt.changes.length,1);assert.equal(receipt.changes[0].physicalChanged,true);assert.equal(receipt.unchangedDistricts.length,295);
 assert.equal(receipt.formalRights,null);assert.equal(receipt.activationEligible,false);
 const candidate=store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:polygon.id});assert.deepEqual(candidate.geometry,polygon.geometry);
 const added={...polygon,id:'fixture-candidate-not-authorized',sourceId:'fixture-candidate-not-authorized'};
 assert.throws(()=>store.stageObjectDelta({...stage,requestId:'unauthorized-new-object',operations:[{operation:'add-physical-candidate',id:added.id,expectedObjectDigest:null,record:added}],declaredDistricts:[before.districtIds[0]]}),/owner candidate evidence/);
});
test('actual F visual color revision and explicit candidate removal preserve all physical geometry/indices',()=>{
 const revisedFixture=JSON.parse(fs.readFileSync(new URL('./xl-map-02-a-f-visual-fixture-revised.json',import.meta.url)));
 assert.equal(revisedFixture.sourceFCommit,f.sourceFCommit);assert.deepEqual(revisedFixture.aPin,f.aPin);
 assert.equal(revisedFixture.previousLayerDigest,f.layerDigest);assert.equal(revisedFixture.revision,2);
 assert.deepEqual(revisedFixture.oneObject,f.oneObject);assert.deepEqual(revisedFixture.sourceBlock,f.sourceBlock);
 assert.equal(revisedFixture.sourceDigest,f.sourceDigest);assert.equal(revisedFixture.geometryChanged,false);
 const revised={...visual,appearance:{...visual.appearance,layerDigest:revisedFixture.layerDigest,object:revisedFixture.oneObject,style:revisedFixture.style},
   evidenceDigest:revisedFixture.layerDigest};
 const fOwner=(record,context)=>{
   if(context.operation==='base'&&record?.id===visual.id)return [visual,revised].some(r=>JSON.stringify(r)===JSON.stringify(record));
   if(context.operation==='replace-visual')return context.previous?.id===visual.id&&JSON.stringify(record)===JSON.stringify(revised);
   if(context.operation==='remove-visual')return record===null&&context.previous?.id===visual.id;
   return owner(record,context);
 };
 const start=createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:fOwner});
 const first=start.stageObjectDelta({...stage,requestId:'f-overlay',operations:[ops[1]],declaredDistricts:[f.districtId]});
 const snapshot=start.readSnapshot(first.candidateSnapshotDigest);assert.equal(snapshot.objects.length,253);
 const original=snapshot.objects.find(r=>r.id===visual.id);
 const next=createShadowObjectStore({manifest,baseSnapshot:snapshot,verifyOwnerRecord:fOwner});
 const change={operation:'replace-visual',id:visual.id,expectedObjectDigest:original.objectDigest,record:revised};
 const result=next.stageObjectDelta({expectedBaseDigest:snapshot.snapshotDigest,requestId:'f-recolor',operations:[change],declaredDistricts:[f.districtId]});
 assert.deepEqual(result.changes.map(c=>[c.districtId,c.physicalChanged,c.visualChanged]),[[f.districtId,false,true]]);
 assert.equal(next.dirtyDiagnostics().lastDirtyWork.layerDigestComputations,1);assert.equal(next.dirtyDiagnostics().lastDirtyWork.physicalLayers,0);assert.equal(next.dirtyDiagnostics().lastDirtyWork.reusedDistricts,295);
 for(const s of snapshot.shards)assert.equal(next.readDistrict({snapshotDigest:result.candidateSnapshotDigest,districtId:s.districtId}).physicalDigest,s.physicalDigest);
 const colored=next.readObject({snapshotDigest:result.candidateSnapshotDigest,id:visual.id});
 assert.equal(colored.geometryDigest,original.geometryDigest);assert.notEqual(colored.appearanceDigest,original.appearanceDigest);
 const coloredSnapshot=next.readSnapshot(result.candidateSnapshotDigest);
 const removal=createShadowObjectStore({manifest,baseSnapshot:coloredSnapshot,verifyOwnerRecord:fOwner});
 const gone=removal.stageObjectDelta({expectedBaseDigest:coloredSnapshot.snapshotDigest,requestId:'f-hide-candidate',operations:[{operation:'remove-visual',id:visual.id,expectedObjectDigest:colored.objectDigest,record:null}],declaredDistricts:[f.districtId]});
 assert.equal(gone.changes[0].physicalChanged,false);assert.equal(gone.changes[0].visualChanged,true);
 assert.equal(gone.candidateSnapshotDigest,base.snapshotDigest);
 assert.equal(removal.readObject({snapshotDigest:gone.candidateSnapshotDigest,id:visual.id}),null);
 assert.deepEqual(removal.readObject({snapshotDigest:gone.rollbackSnapshotDigest,id:visual.id}),colored);
 const escape=structuredClone(revised);escape.geometry.sourceGeometryDigest='f'.repeat(64);
 const permissive=(r,c)=>c.operation==='replace-visual'?true:fOwner(r,c);
 const guard=createShadowObjectStore({manifest,baseSnapshot:snapshot,verifyOwnerRecord:permissive});
 assert.throws(()=>guard.stageObjectDelta({expectedBaseDigest:snapshot.snapshotDigest,requestId:'f-geometry-escape',operations:[{...change,record:escape}],declaredDistricts:[f.districtId]}),/cannot alter geometry/);
});

test('actual D school owner footprint proposal consumes source geometry without regenerating it or authorizing expansion',()=>{
 const d=JSON.parse(fs.readFileSync(new URL('./xl-map-02-a-d-school-fixture.json',import.meta.url)));
 assert.equal(d.sourceRevision,manifest.sourceRevision);assert.equal(d.activationEligible,false);
 const tile=map.at(...d.originalMarkerWorld),lot=tile.lots.find(x=>x.plotId===d.id);
 assert.equal(tile.key,d.tileKey);assert.deepEqual(tile.stops[d.id].slice(0,2),d.originalMarkerWorld);
 assert.deepEqual([tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],d.originalRectWorld);
 const polygon=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
 const geometry=rect=>({type:'owner-footprint-polygon',entrance:d.originalMarkerWorld,footprint:polygon(rect)});
 const original={id:d.id,layer:'physical',sourceId:d.id,districtIds:[d.districtId],
   dependencies:[{districtId:d.districtId,shardDigest:manifest.shards.find(s=>s.districtId===d.districtId).digest}],
   geometry:geometry(d.originalRectWorld),appearance:null,evidenceDigest:d.candidateFloorDigest};
 const candidate={...original,geometry:geometry(d.proposedRectWorld),evidenceDigest:d.requestDigest};
 const dOwner=(r,c)=>r?.id===d.id&&(c.operation==='base'&&JSON.stringify(r)===JSON.stringify(original)||
   c.operation==='replace-physical-geometry'&&JSON.stringify(r)===JSON.stringify(candidate))||owner(r,c);
 const withSchool=createShadowObjectIndex({manifest,records:[...physical,original],verifyOwnerRecord:dOwner});
 const store=createShadowObjectStore({manifest,baseSnapshot:withSchool,verifyOwnerRecord:dOwner});
 const q={expectedBaseDigest:withSchool.snapshotDigest,requestId:'d-actual-owner-proposal',declaredDistricts:[d.districtId],
   operations:[{operation:'replace-physical-geometry',id:d.id,expectedObjectDigest:withSchool.objects.find(o=>o.id===d.id).objectDigest,record:candidate}]};
 const receipt=store.stageObjectDelta(q);
 assert.equal(receipt.changes.length,1);assert.equal(receipt.changes[0].physicalChanged,true);assert.equal(receipt.unchangedDistricts.length,295);
 assert.deepEqual(store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:d.id}).geometry,candidate.geometry);
 assert.deepEqual(store.readObject({snapshotDigest:receipt.rollbackSnapshotDigest,id:d.id}).geometry,original.geometry);
 assert.equal(receipt.formalRights,null);assert.equal(receipt.activationEligible,false);
 assert.equal(d.rightsRevision,'unavailable-planning-only');assert.equal(d.roadRevision,'unavailable-planning-only');
});
