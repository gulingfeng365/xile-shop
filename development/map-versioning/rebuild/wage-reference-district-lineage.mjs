// Source-only administrative lineage for private wage-reference planning.
// No salary values, map activation, current policy or original owner receipt.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createMapManifest} from '../xl-map-02-a-manifest.mjs';
import {ruralDistrictShards} from '../../../site/city2d-rural-shard-index.js';
import {readArtifact} from './artifact.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const pin=Object.freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
const sourceRevision='dcf5642eff4f8f3c0ed7d1c6c9c78e564a242533';
const sources=Object.freeze({
 'design/world/regions.json':'55c96853a7944d40389a8454f7865b5970b4b9a4',
 'design/world/administrative-boundaries.geojson':'76a6775e60b72685b492929bee2d100516d9d8c0',
 'design/world/spatial-index.json':'0fc2adaeddefc8eebac34b35ffbd1abc86b8e891',
 'site/city2d-rural-shard-index.js':'2b0d2b4a392ac406b65ce399e8a44816d5209e47',
 'site/city2d-grid.js':'cddbf6363768f7f649f90759a3458a46eca63b5e',
 'development/map-versioning/xl-map-02-a-manifest.mjs':'1a5c66cb785c15b33fd2ffc9bff3abcbb7b6efa7',
 'development/map-versioning/rebuild/artifact.mjs':'859e3018c19dd8f6ac2092ab25de10d55d1941bd'
});
const ck=(x,m)=>{if(!x)throw Error(m)};
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const unique=(rows,key)=>{const out=new Map(rows.map(r=>[key(r),r]));ck(out.size===rows.length,'duplicate source identity');return out};
export function deriveWageReferenceDistrictLineage(mapRoot=join(root,'development/map-versioning/rebuild/rail-map')){
 const raw={};for(const [path,sha] of Object.entries(sources)){const b=readFileSync(join(root,path));ck(blob(b)===sha,'original source changed '+path);raw[path]=b;}
 const regions=JSON.parse(raw['design/world/regions.json']);
 const base=createMapManifest({regions,boundaries:JSON.parse(raw['design/world/administrative-boundaries.geojson']),spatialIndex:JSON.parse(raw['design/world/spatial-index.json']),ruralIndex:ruralDistrictShards,revision:sourceRevision});
 const parent=readArtifact(mapRoot,pin),m=parent.manifest;
 ck(base.sourceRevision===m.sourceRevision&&base.manifestDigest===m.sourceManifestDigest&&base.sourceGeometryVersion===m.sourceGeometryVersion&&base.seams.length===m.seams&&base.seams.length===405,'signed admin source not original historical reference');
 const old=unique(regions.filter(r=>r.tier==='district'),r=>r.id),admin=unique(base.shards,r=>r.districtId),current=unique(m.districts,r=>r.id);
 ck(old.size===296&&admin.size===296&&current.size===296,'district coverage');
 const rows=[...old.keys()].sort().map(id=>{
  const historical=old.get(id),a=admin.get(id),r=current.get(id);
  ck(a&&r&&r.adminDigest===a.digest&&r.city===a.cityId&&r.state===a.stateId&&r.city===historical.parentId&&
    r.city===historical.cityId&&r.state===historical.stateId&&hex(r.digest)&&hex(r.adminDigest),'unproved source district '+id);
  return {currentDistrictId:r.id,currentCityId:r.city,stateId:r.state,historicalDistrictId:historical.id,historicalCityId:historical.parentId,adminDigest:r.adminDigest,currentDistrictDigest:r.digest};
 });
 ck(new Set(rows.map(x=>x.currentCityId)).size===63&&new Set(rows.map(x=>x.stateId)).size===12,'hierarchy coverage');
 return {format:'wage-reference-administrative-lineage-source-v1',sourceOnly:true,originalMapPin:pin,sourceRevision,sourceManifestDigest:base.manifestDigest,sourceGeometryVersion:base.sourceGeometryVersion,historicalReferenceRegionBlob:sources['design/world/regions.json'],sourceGitBlobs:sources,counts:{districts:296,cities:63,states:12,exactAdministrativeDigests:296},rows,actualCurrentOwnerMappingApproval:null,mappingAuthorityReceiptHash:null,actualSignedPolicy:null,actualQuote:null,authorizesAnyWage:false,mayActivate:false};
}
