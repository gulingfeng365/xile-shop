// Exact A original object-owner/store + F real original map candidate export.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {districtSites} from '../../site/city2d-development.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createVisualLayerPackage,reviseDistrictVisualStyle} from './xl-map-02-f-visual-layer.mjs';
import {buildOccupancyReview} from './xl-map-02-f-occupancy.mjs';
import {exportFObjectDependencies,exportFVisualRecords} from './xl-map-02-f-object-export.mjs';
const a=await import(process.env.XL_MAP_A_MODULE??'./xl-map-02-a-manifest.mjs');
const aBoundary=await import(process.env.XL_MAP_A_BOUNDARY_MODULE??'./xl-map-02-a-boundary.mjs');
const aObjects=await import(process.env.XL_MAP_A_OBJECTS_MODULE??'./xl-map-02-a-objects.mjs');
const delta=await import(process.env.XL_MAP_A_DELTA_MODULE??'./xl-map-02-a-object-delta.mjs');
const b=await import(process.env.XL_MAP_B_MODULE??'./xl-map-02-b-access.mjs');
const p=createVisualLayerPackage({a,b}),review=buildOccupancyReview({a,b,aBoundary}),f=exportFObjectDependencies(p,review);
const read=name=>JSON.parse(readFileSync(new URL('../../design/world/'+name,import.meta.url)));
const manifest=a.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),
 spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:p.aPin.sourceRevision});
const pin={world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest};
const map=expand(region(simulate(0)),0,()=>{});
const resolver=aObjects.createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:manifest.sourceRevision,
 sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
const physical=()=>districtSites.map(site=>{
 const row=resolver.resolveMapObject({...pin,id:site.id});assert.ok(row);
 return {id:row.id,layer:'physical',sourceId:row.id,districtIds:[row.districtId],dependencies:[{districtId:row.districtId,shardDigest:row.shardDigest}],
  geometry:{type:'source-stop-box',entrance:row.geometry.entrance,stopBox:row.geometry.stopBox,tileKey:row.geometry.tileKey},
  appearance:null,evidenceDigest:row.geometryDigest};
});
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const strip=r=>{const {objectDigest,geometryDigest,appearanceDigest,...raw}=r??{};return raw;};
const byId=records=>new Map(records.map(q=>[q.id,q]));
const original=physical(),actualPhysical=byId(original),oldVisual=byId(f.visualRecords);
const target=p.layers[0];
const next=reviseDistrictVisualStyle(p,{expectedPackageDigest:p.packageDigest,districtId:target.districtId,
 expectedLayerDigest:target.layerDigest,style:{pavingColor:'#517d65'}});
const nextVisual=byId(exportFVisualRecords(next));
const targetIds=next.layers[0].objects.map(o=>o.id).concat(next.layers[0].segments.map(s=>s.id));
const allDistricts=p.layers.map(l=>l.districtId);
const exact=(record,expected)=>!!expected&&same(record,expected);
const verifier=(baseVisual,phase)=> (record,{operation,previous,pin:got})=>{
 if(!same(got,pin))return false;
 if(operation==='base')return exact(record,actualPhysical.get(record?.id)??baseVisual.get(record?.id));
 if(operation==='add-visual'&&phase==='add')return exact(record,oldVisual.get(record?.id));
 if(operation==='replace-visual'&&phase==='recolor')return targetIds.includes(record?.id)&&exact(strip(previous),oldVisual.get(record?.id))&&exact(record,nextVisual.get(record?.id));
 if(operation==='remove-visual'&&phase==='close')return record===null&&targetIds.includes(previous?.id)&&exact(strip(previous),nextVisual.get(previous.id));
 return false;
};
const makeStore=(snapshot,verifyOwnerRecord)=>delta.createShadowObjectStore({manifest,baseSnapshot:snapshot,verifyOwnerRecord});
const samePhysics=(base,other)=>{
 assert.deepEqual(other.shards.map(s=>[s.districtId,s.physicalDigest]),base.shards.map(s=>[s.districtId,s.physicalDigest]));
 assert.deepEqual(other.objects.filter(o=>o.layer==='physical'),base.objects.filter(o=>o.layer==='physical'));
};
test('actual 762 visual records, 64 geometry-only benches and 84 rejected physical alternatives separated',()=>{
 assert.equal(original.length,252);assert.equal(f.visualRecords.length,762);assert.equal(f.geometryReviewOnlyBenches.length,64);assert.equal(f.rejectedPhysicalReview.length,84);
 assert.deepEqual(f.physicalRecords,[]);assert.ok(f.visualRecords.every(r=>r.layer==='visual'&&r.geometry.type==='source-geometry-ref'&&!r.appearance.activationEligible));
 assert.ok([...f.geometryReviewOnlyBenches,...f.rejectedPhysicalReview].every(r=>r.formalRights===null&&r.utilitySurvey===null&&!r.formalPlacementEligible&&!r.activationEligible));
 assert.equal(new Set(f.visualRecords.map(r=>r.id)).size,762);
 const malformed=structuredClone(review);malformed.visualPackageDigest='bad';
 assert.throws(()=>exportFObjectDependencies(p,malformed),/stale physical review/);
});
test('A actual 252 physical base + F 762: add, one-district recolor, close, archive/recover; physical and original map unchanged',()=>{
 const physicalBefore=sha(original);
 const addOwner=verifier(new Map(),'add');
 const base=delta.createShadowObjectIndex({manifest,records:original,verifyOwnerRecord:addOwner});
 const add=makeStore(base,addOwner);
 const operations=f.visualRecords.map(record=>({operation:'add-visual',id:record.id,expectedObjectDigest:null,record}));
 const receipt=add.stageObjectDelta({expectedBaseDigest:base.snapshotDigest,requestId:'xl-f-visual-add',operations,declaredDistricts:allDistricts});
 const withVisual=add.readSnapshot(receipt.candidateSnapshotDigest);
 assert.equal(withVisual.objects.length,1014);assert.equal(receipt.changes.length,6);assert.equal(receipt.unchangedDistricts.length,290);
 assert.ok(receipt.changes.every(c=>!c.physicalChanged&&c.visualChanged));samePhysics(base,withVisual);
 for(const r of f.visualRecords)assert.deepEqual(strip(add.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:r.id})),r);
 const oldBase=withVisual,editOwner=verifier(oldVisual,'recolor'),edit=makeStore(oldBase,editOwner);
 const editOps=targetIds.map(id=>({operation:'replace-visual',id,expectedObjectDigest:oldBase.objects.find(o=>o.id===id).objectDigest,record:nextVisual.get(id)}));
 const editedReceipt=edit.stageObjectDelta({expectedBaseDigest:oldBase.snapshotDigest,requestId:'xl-f-recolor-one-district',operations:editOps,declaredDistricts:[target.districtId]});
 const edited=edit.readSnapshot(editedReceipt.candidateSnapshotDigest);
 assert.equal(editedReceipt.changes.length,1);assert.equal(editedReceipt.unchangedDistricts.length,295);
 assert.equal(editedReceipt.changes[0].districtId,target.districtId);assert.equal(editedReceipt.changes[0].physicalChanged,false);samePhysics(base,edited);
 assert.deepEqual(edited.shards.filter(s=>s.districtId!==target.districtId),oldBase.shards.filter(s=>s.districtId!==target.districtId));
 for(const id of targetIds){const before=oldBase.objects.find(o=>o.id===id),after=edited.objects.find(o=>o.id===id);assert.equal(before.geometryDigest,after.geometryDigest);assert.notEqual(before.appearanceDigest,after.appearanceDigest);}
 assert.throws(()=>edit.stageObjectDelta({expectedBaseDigest:base.snapshotDigest,requestId:'stale',operations:editOps,declaredDistricts:[target.districtId]}),/Stale object snapshot/);
 const closeOwner=verifier(nextVisual,'close'),close=makeStore(edited,closeOwner);
 const remove=targetIds.map(id=>({operation:'remove-visual',id,expectedObjectDigest:edited.objects.find(o=>o.id===id).objectDigest,record:null}));
 const closedReceipt=close.stageObjectDelta({expectedBaseDigest:edited.snapshotDigest,requestId:'xl-f-close-one-district',operations:remove,declaredDistricts:[target.districtId]});
 const closed=close.readSnapshot(closedReceipt.candidateSnapshotDigest);samePhysics(base,closed);
 assert.equal(close.readDistrict({snapshotDigest:closedReceipt.candidateSnapshotDigest,districtId:target.districtId}).visual.length,0);
 assert.deepEqual(closed.shards.filter(s=>s.districtId!==target.districtId),edited.shards.filter(s=>s.districtId!==target.districtId));
 assert.equal(close.readObject({snapshotDigest:closedReceipt.candidateSnapshotDigest,id:targetIds[0]}),null);
 const rollback=close.rollbackReference(closedReceipt.stageId);assert.equal(rollback,edited.snapshotDigest);
 assert.ok(close.readObject({snapshotDigest:rollback,id:targetIds[0]}));
 const archive=close.archive(closedReceipt.stageId),restored=delta.restoreShadowObjectStore(archive,{
  expectedArchiveDigest:delta.objectArchivePin(archive),manifest,baseSnapshot:edited,verifyOwnerRecord:closeOwner});
 assert.deepEqual(restored.receipt,closedReceipt);assert.deepEqual(restored.store.readSnapshot(closedReceipt.candidateSnapshotDigest),closed);
 assert.equal(restored.store.rollbackReference(closedReceipt.stageId),edited.snapshotDigest);
 assert.equal(sha(physical()),physicalBefore);
 // Adversarial requests are deliberately isolated; geometry-only bench review
 // and rejected physical tree cannot acquire original-owner evidence.
 for(const q of [f.geometryReviewOnlyBenches[0],f.rejectedPhysicalReview.find(x=>x.alternativeKind==='tree-square')]){
  const id=q.candidateSlotId+'/pretend-physical',rect=q.geometryRectangleWorld;
  const record={id,layer:'physical',sourceId:id,districtIds:[q.districtId],dependencies:[{districtId:q.districtId,shardDigest:q.shardDigest}],
   geometry:{type:'source-stop-box',entrance:[rect[0]+rect[2]/2,rect[1]+rect[3]/2],stopBox:rect,tileKey:q.sourceBlockKey},appearance:null,evidenceDigest:q.geometryReviewDigest};
  assert.throws(()=>add.stageObjectDelta({expectedBaseDigest:base.snapshotDigest,requestId:id,operations:[{operation:'add-physical-candidate',id,expectedObjectDigest:null,record}],declaredDistricts:[q.districtId]}),/Original owner candidate evidence unavailable/);
 }
 const wrong=structuredClone(operations[0]);wrong.record.dependencies[0].shardDigest='0'.repeat(64);
 assert.throws(()=>add.stageObjectDelta({expectedBaseDigest:base.snapshotDigest,requestId:'wrong-pin',operations:[wrong],declaredDistricts:[wrong.record.districtIds[0]]}),/Wrong object shard dependency/);
 console.log(JSON.stringify({physicalBase:original.length,addedVisual:f.visualRecords.length,unchangedAfterAdd:receipt.unchangedDistricts.length,
   recolored:targetIds.length,unchangedAfterEdit:editedReceipt.unchangedDistricts.length,closed:targetIds.length,formalWrites:0}));
});
