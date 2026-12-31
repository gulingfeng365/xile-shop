// Independent nationwide exact source comparison between two A candidate readers.
// All actual public pages in the nine spatial-review kinds, no synthetic
// buildings/roads, no browser/production write and no normal game FPS claim.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const oldDir=process.env.XL_MAP_A_OLD_DIR,newDir=process.env.XL_MAP_A_NEW_DIR,archiveDir=process.env.XL_MAP_A_ARCHIVE_DIR,archiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST;
if(!oldDir||!newDir||!archiveDir||!/^[0-9a-f]{64}$/.test(archiveDigest??''))throw Error('Exact old/new A directories and public archive required');
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',kinds=['building','development-site','public-entrance','road-segment','bus-stop','metro-station','rail-station','airport-terminal','bus-curb'];
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const h=()=>createHash('sha256');
async function open(dir){
 const root=resolve(dir,'../..'),load=n=>import(pathToFileURL(join(dir,n)).href),[M,A,S]=await Promise.all(['xl-map-02-a-manifest.mjs','xl-map-02-a-registry-archive.mjs','xl-map-02-a-spatial-review.mjs'].map(load)),{ruralDistrictShards}=await import(pathToFileURL(join(root,'site/city2d-rural-shard-index.js')).href);
 const read=n=>JSON.parse(readFileSync(join(root,'design/world',n),'utf8')),manifest=M.createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision}),reader=A.openPublicRegistryArchive({directory:archiveDir,expectedArchiveDigest:archiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024}),m=M.createMapManifestReader(manifest),source=S.createSpatialReviewSource({readRegistry:()=>reader,readMapManifest:m.readMapManifest,readMapShard:m.readMapShard,authorize:()=>true,readIntegrationBaseline:()=>({release:'explicit R850 original candidate comparison',revision})});
 return {reader,source,pin:reader.pin()};
}
const [a,b]=await Promise.all([open(oldDir),open(newDir)]);assert.deepEqual(a.pin,b.pin);assert.deepEqual(a.reader.summary(a.pin),b.reader.summary(b.pin));
const scope=(r,districtId=null)=>({version:'original',pin:r.pin,districtId}),[ai,bi]=await Promise.all([a.source.index(scope(a)),b.source.index(scope(b))]);assert.deepEqual(ai,bi);assert.equal(ai.districts.length,296);
const routeDigest=h(),oldWire=h(),newWire=h(),counts=Object.fromEntries(kinds.map(k=>[k,{pages:0,features:0,unresolved:0,areaValues:0,areaFloatingDeltas:0}]));
let areaDeltaMax=0,pages=0,features=0,unresolved=0,oldMs=0,newMs=0;
const started=performance.now();
for(const d of ai.districts){
 for(const kind of kinds){
  let offset=0;
  do{
   const args={kind,offset,limit:100};
   let t=performance.now();const x=await a.source.readDistrict(scope(a,d.districtId),args);oldMs+=performance.now()-t;
   t=performance.now();const y=await b.source.readDistrict(scope(b,d.districtId),args);newMs+=performance.now()-t;
   oldWire.update(JSON.stringify(x)+'\n');newWire.update(JSON.stringify(y)+'\n');
   assert.equal(x.features.length,y.features.length);assert.equal(x.unresolved.length,y.unresolved.length);
   for(let i=0;i<x.features.length;i++){
     const one=x.features[i],two=y.features[i];assert(Object.hasOwn(one,'sourceRectangleM2')&&Object.hasOwn(two,'sourceRectangleM2'));
     if(one.sourceRectangleM2===null||two.sourceRectangleM2===null)assert.equal(one.sourceRectangleM2,two.sourceRectangleM2);
     else{
       assert(Number.isFinite(one.sourceRectangleM2)&&Number.isFinite(two.sourceRectangleM2));
       const delta=Math.abs(one.sourceRectangleM2-two.sourceRectangleM2),coords=one.geometryKm.coordinates;
       assert.equal(one.geometryKm.type,'Rectangle');const expected=coords[2]*coords[3]*1e6;
       assert(Math.abs(expected-one.sourceRectangleM2)<1e-7&&Math.abs(expected-two.sourceRectangleM2)<1e-7);
       assert(delta<1e-7,`Non-rounding area mismatch ${d.districtId} ${one.id}: ${delta}`);
       counts[kind].areaValues++;if(delta>0)counts[kind].areaFloatingDeltas++;areaDeltaMax=Math.max(areaDeltaMax,delta);
     }
     // The only numeric tolerance is metre conversion; IDs, geometry, area
     // type/metadata, flags, arrays, source refs and every other field exact.
     delete one.sourceRectangleM2;delete two.sourceRectangleM2;
   }
   assert.deepEqual(x,y,`Source mismatch ${d.districtId} ${kind} page ${offset}`);
   routeDigest.update(JSON.stringify(canonical(x))+'\n');pages++;features+=x.features.length;unresolved+=x.unresolved.length;
   counts[kind].pages++;counts[kind].features+=x.features.length;counts[kind].unresolved+=x.unresolved.length;
   assert.equal(x.nextOffset,y.nextOffset);offset=x.nextOffset;
  }while(offset!==null)
 }
}
console.log(JSON.stringify({scope:'local-national-public-spatial-source-equivalence-v1',mapRevision:revision,archiveDigest,pin:a.pin,sourceObjectCount:a.reader.summary(a.pin).objectCount,districts:296,pages,features,unresolved,counts,areaDeltaMaxM2:areaDeltaMax,canonicalExceptRectangleFloatingConversionDigest:routeDigest.digest('hex'),oldWireDigest:oldWire.digest('hex'),newWireDigest:newWire.digest('hex'),oldQueryMs:oldMs,newQueryMs:newMs,wallMs:performance.now()-started,oldArchiveStats:a.reader.stats(),newArchiveStats:b.reader.stats(),formalNavigationVerified:false,officialBrowserAccepted:false}));
