import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {districtSites,developmentEntrance} from '../../site/city2d-development.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
import {createMapManifest} from './xl-map-02-a-manifest.mjs';
import {createDevelopmentMapObjectResolver,compareMapObjectRevisions} from './xl-map-02-a-objects.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const input={regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'};
const map=expand(region(simulate(0)),0,()=>{}),base=createMapManifest(input);
const pin=m=>({sourceRevision:m.sourceRevision,sourceGeometryVersion:m.sourceGeometryVersion,manifestDigest:m.manifestDigest});
const query=m=>({world:m.world,revision:m.sourceRevision,manifestDigest:m.manifestDigest});
test('all 252 existing development-site stable IDs resolve against original map and source district interface nationwide',()=>{
 const resolver=createDevelopmentMapObjectResolver({manifest:base,map,ownerPin:pin(base)});
 const objects=districtSites.map(s=>{
  const o=resolver.resolveMapObject({...query(base),id:s.id});
  assert.ok(o,s.id);assert.equal(o.id,s.id);assert.equal(o.geometry.tileKey,s.key);
  const e=developmentEntrance(s.id);assert.deepEqual(o.geometry.entrance,[e.x,e.y]);
  assert.equal(o.shardDigest,base.shards.find(x=>x.shardId===o.shardId).digest);
  assert.equal(o.formalBuildStatus,null);assert.equal(o.ownership,null);assert.equal(o.actualCapacity,null);
  return o;
 });
 assert.equal(objects.length,252);assert.equal(new Set(objects.map(o=>o.cityId)).size,63);
 assert.equal(new Set(objects.map(o=>o.id)).size,252);
 console.log(JSON.stringify({developmentSites:objects.length,cities:new Set(objects.map(o=>o.cityId)).size,mappedDistricts:new Set(objects.map(o=>o.districtId)).size}));
 const id=districtSites[0].id;
 assert.equal(resolver.resolveMapObject({...query(base),id:'unknown-plot'}),null);
 assert.equal(resolver.resolveMapObject({...query(base),id,revision:'stale'}),null);
 assert.equal(resolver.resolveMapObject({...query(base),id,manifestDigest:'wrong'}),null);
 assert.throws(()=>createDevelopmentMapObjectResolver({manifest:base,map,ownerPin:{...pin(base),sourceRevision:'stale'}}),/pin mismatch/);
});
test('old and shadow revision views require original owner and retain stable identity, unknown remains unknown',()=>{
 const id=districtSites[0].id, first=createDevelopmentMapObjectResolver({manifest:base,map,ownerPin:pin(base)}).resolveMapObject({...query(base),id});
 const next=createMapManifest({...input,revision:'isolated-identical-source-fixture'});
 assert.throws(()=>createDevelopmentMapObjectResolver({manifest:next,map,ownerPin:pin(base)}),/pin mismatch/);
 const same=createDevelopmentMapObjectResolver({manifest:next,map,ownerPin:pin(next)}).resolveMapObject({...query(next),id});
 assert.equal(compareMapObjectRevisions(first,same).status,'same-source-geometry');
 assert.equal(compareMapObjectRevisions(first,same).rightsCompatibility,null);
 assert.equal(compareMapObjectRevisions(first,null).status,'unknown');
 const forged={at(){return{key:districtSites[0].key,lots:[{plotId:'other'}],stops:{}}}};
 const missing=createDevelopmentMapObjectResolver({manifest:next,map:forged,ownerPin:pin(next)}).resolveMapObject({...query(next),id});
 assert.equal(missing,null);
 assert.equal(compareMapObjectRevisions(first,{...same,id:'other'}).status,'identity-mismatch');
 assert.equal(compareMapObjectRevisions(first,{...same,geometryDigest:'changed-fixture'}).status,'source-geometry-or-use-change');
});

test('candidate geometry changed, overlap or ambiguous boundary cannot silently reuse source district proof',()=>{
 const id=districtSites[0].id,first=createDevelopmentMapObjectResolver({manifest:base,map,ownerPin:pin(base)}).resolveMapObject({...query(base),id});
 const locator=createCandidateBoundaryLocator(base);
 assert.deepEqual(locator.locatePoint(first.geometry.entrance),{status:'unique-candidate-district',districtId:first.districtId});
 assert.equal(locator.checkStopBox({...first.geometry,declaredDistricts:[first.districtId]}).sampledGeometryVerified,true);
 const edge=base.shards.find(s=>s.shardId===first.districtId).payload.boundary;
 const ring=edge.type==='Polygon'?edge.coordinates[0]:edge.coordinates[0][0];
 assert.equal(locator.locatePoint(ring[0].map(x=>x*pixelsPerKm)).status,'on-administrative-boundary');
 const moved=structuredClone(input);moved.revision='isolated-moved-district';
 const feature=moved.boundaries.features.find(f=>f.id===first.districtId);
 const parts=feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.coordinates;
 for(const p of parts)for(const r of p)for(const xy of r){xy[0]+=1000;xy[1]+=1000;}
 const candidate=createMapManifest(moved);
 const stale=createDevelopmentMapObjectResolver({manifest:candidate,map,ownerPin:pin(candidate)});
 assert.equal(stale.resolveMapObject({...query(candidate),id}),null);
 const overlap=structuredClone(input);overlap.revision='isolated-overlap-district';
 const other=overlap.boundaries.features.find(f=>f.properties.tier==='district'&&f.id!==first.districtId);
 const [x,y]=first.geometry.entrance.map(x=>x/pixelsPerKm),e=.001;
 other.geometry={type:'Polygon',coordinates:[[[x-e,y-e],[x+e,y-e],[x+e,y+e],[x-e,y+e],[x-e,y-e]]]};
 const overlapping=createMapManifest(overlap),ol=createCandidateBoundaryLocator(overlapping);
 assert.equal(ol.locatePoint(first.geometry.entrance).status,'ambiguous-candidate-district');
 assert.equal(createDevelopmentMapObjectResolver({manifest:overlapping,map,ownerPin:pin(overlapping)}).resolveMapObject({...query(overlapping),id}),null);
});
test('full rectangle rejects interior hole and concave incursion that escaped all six samples',()=>{
 const id=districtSites[0].id,first=createDevelopmentMapObjectResolver({manifest:base,map,ownerPin:pin(base)}).resolveMapObject({...query(base),id});
 const [x,y,w,h]=first.geometry.stopBox.map(v=>v/pixelsPerKm);
 const declaredDistricts=[first.districtId],geometry=first.geometry;
 const make=(shape,revision)=>{
  const candidate=structuredClone(input);candidate.revision=revision;
  candidate.boundaries.features.find(f=>f.id===first.districtId).geometry=shape;
  return createCandidateBoundaryLocator(createMapManifest(candidate));
 };
 const margin=.01, outer=[[x-margin,y-margin],[x+w+margin,y-margin],[x+w+margin,y+h+margin],[x-margin,y+h+margin],[x-margin,y-margin]];
 const hole=[[x+w*.15,y+h*.15],[x+w*.25,y+h*.15],[x+w*.25,y+h*.25],[x+w*.15,y+h*.25],[x+w*.15,y+h*.15]];
 const notch=[[x-margin,y-margin],[x+w*.15,y-margin],[x+w*.15,y+h*.25],[x+w*.25,y+h*.25],[x+w*.25,y-margin],
   [x+w+margin,y-margin],[x+w+margin,y+h+margin],[x-margin,y+h+margin],[x-margin,y-margin]];
 for(const [shape,revision] of [[{type:'Polygon',coordinates:[outer,hole]},'isolated-hole'],
   [{type:'Polygon',coordinates:[notch]},'isolated-notch']]){
   const locator=make(shape,revision);
   assert.equal(locator.checkStopBox({...geometry,declaredDistricts}).sampledGeometryVerified,true,revision);
   const full=locator.checkRectangle({rectangle:geometry.stopBox,declaredDistricts});
   assert.equal(full.strictContainmentVerified,false);assert.equal(full.status,'boundary-contact-or-intrusion');
   assert.ok(full.contacts.some(c=>c.interior>0));
   assert.ok(full.intersectionSumM2<full.rectangleAreaM2);
 }
 const touch=[[x,y-margin],[x+w+margin,y-margin],[x+w+margin,y+h+margin],[x,y+h+margin],[x,y-margin]];
 const touched=make({type:'Polygon',coordinates:[touch]},'isolated-touch').checkRectangle({rectangle:geometry.stopBox,declaredDistricts});
 assert.equal(touched.strictContainmentVerified,false);assert.equal(touched.areaSumMatchesRectangle,true);assert.ok(touched.contacts.some(c=>c.touch>0));
});
test('rectangle crossing a real shared administrative edge reports both area shares without claiming union or rights',()=>{
 const locator=createCandidateBoundaryLocator(base);
 const [seam,segment]=base.seams.flatMap(s=>s.segments.map(seg=>[s,seg])).sort((a,b)=>{
   const length=s=>Math.hypot(s[1][1][0]-s[1][0][0],s[1][1][1]-s[1][0][1]);
   return length(b)-length(a);
 })[0];
 const center=segment[0].map((v,i)=>(v+segment[1][i])/2*pixelsPerKm);
 const rectangle=[center[0]-120,center[1]-120,240,240],declaredDistricts=seam.districtIds;
 const report=locator.checkRectangle({rectangle,declaredDistricts});
 assert.deepEqual(report.districtIds,[...declaredDistricts].sort());
 assert.equal(report.status,'cross-district-rectangle');assert.equal(report.strictContainmentVerified,false);
 assert.ok(report.contacts.some(c=>c.interior>0));assert.equal(report.crossDistrictUnionVerified,false);
 assert.equal(report.rectangleAreaM2,100);assert.ok(report.shares.every(s=>s.intersectionM2>0));
 assert.equal(report.areaSumMatchesRectangle,true);
 assert.equal(locator.checkRectangle({rectangle,declaredDistricts:[declaredDistricts[0]]}).status,'undeclared-or-missing-district');
});
