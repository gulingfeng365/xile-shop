// Test-only original map and exact F output fixture; not a formal writer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {districtSites} from '../../site/city2d-development.js';
import {createMapManifest} from './xl-map-02-a-manifest.mjs';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {createShadowObjectIndex} from './xl-map-02-a-object-delta.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const input={regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'};
const manifest=createMapManifest(input),pin={world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest};
const map=expand(region(simulate(0)),0,()=>{}),resolver=createDevelopmentMapObjectResolver({manifest,map,
 ownerPin:{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
const physical=districtSites.map(site=>{
 const row=resolver.resolveMapObject({...pin,id:site.id});assert.ok(row);
 return {id:row.id,layer:'physical',sourceId:row.id,districtIds:[row.districtId],dependencies:[{districtId:row.districtId,shardDigest:row.shardDigest}],
  geometry:{type:'source-stop-box',entrance:row.geometry.entrance,stopBox:row.geometry.stopBox,tileKey:row.geometry.tileKey},
  appearance:null,evidenceDigest:row.geometryDigest};
});
const rawById=new Map(physical.map(x=>[x.id,x]));
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
// This is a small output of the existing F visual generator at exact F
// commit ee509917..., not new visual geometry. Its existing A pin is checked.
const f=JSON.parse(fs.readFileSync(new URL('./xl-map-02-a-f-visual-fixture.json',import.meta.url)));
assert.equal(f.aPin.sourceRevision,manifest.sourceRevision);assert.equal(f.aPin.manifestDigest,manifest.manifestDigest);
assert.equal(f.shardDigest,manifest.shards.find(s=>s.districtId===f.districtId).digest);
assert.equal(f.oneObject.geometryDigest,f.sourceBlock.geometryDigest);assert.equal(f.geometryChanged,false);assert.equal(f.rightsChanged,false);
const visual={id:f.oneObject.id,layer:'visual',sourceId:String(f.sourceBlock.blockKey),districtIds:[f.districtId],
 dependencies:[{districtId:f.districtId,shardDigest:f.shardDigest}],
 geometry:{type:'source-geometry-ref',sourceGeometryDigest:f.sourceBlock.geometryDigest},
 appearance:{sourceFCommit:f.sourceFCommit,sourceDigest:f.sourceDigest,layerDigest:f.layerDigest,object:f.oneObject,style:f.style},
 evidenceDigest:f.layerDigest};
// Isolated one-unit source stop-box move. This is test-only proposed geometry,
// not F's actual visual output, a legal new structure or a formal source edit.
const before=physical.find(r=>r.districtIds[0]!==f.districtId),after=structuredClone(before);
after.geometry.stopBox[0]+=1;after.evidenceDigest=sha({scope:'isolated-physical-candidate-fixture',geometry:after.geometry});
const owner=(record,{operation,previous,pin:got})=>{
 if(got.world!==pin.world||got.revision!==pin.revision||got.manifestDigest!==pin.manifestDigest)return false;
 if(operation==='base')return JSON.stringify(record)===JSON.stringify(rawById.get(record.id));
 if(operation==='replace-physical-geometry')return previous?.id===before.id&&JSON.stringify(record)===JSON.stringify(after);
 if(operation==='add-visual')return JSON.stringify(record)===JSON.stringify(visual);
 return false;
};
const base=createShadowObjectIndex({manifest,records:physical,verifyOwnerRecord:owner});
const ops=[{operation:'replace-physical-geometry',id:before.id,expectedObjectDigest:base.objects.find(x=>x.id===before.id).objectDigest,record:after},
 {operation:'add-visual',id:visual.id,expectedObjectDigest:null,record:visual}];
const declared=[before.districtIds[0],visual.districtIds[0]];
const stage={expectedBaseDigest:base.snapshotDigest,requestId:'isolated-physical-and-f-visual',operations:ops,declaredDistricts:declared};

export {manifest,map,physical,base,owner,stage,ops,declared,before,after,visual,rawById,pin,f};
