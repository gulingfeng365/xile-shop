// Independent process consumption benchmark: this import graph never loads
// source world/map. Run from same exact tree and compare aggregate bytes/hash
// with the original in-memory registry over identical complete query sequence.
import {createHash} from 'node:crypto';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
const quantile=(a,p)=>a[Math.min(a.length-1,Math.floor(a.length*p))]??null;
export function scanRegistry(registry,districtIds){
 const pin=registry.pin(),hash=createHash('sha256'),times=[];let pages=0,rows=0,bytes=0;const start=performance.now();
 for(const districtId of districtIds){
   const dp=registry.readDistrictPin({...pin,districtId});if(!dp)throw Error('Missing district pin');
   for(let offset=0;;){
     const t=performance.now(),page=registry.readDistrict({...pin,districtId,offset,limit:200,expectedDistrictDigest:dp.districtDigest});times.push(performance.now()-t);
     if(!page)throw Error('Missing district page');
     const text=JSON.stringify(page);hash.update(text);bytes+=Buffer.byteLength(text);rows+=page.records.length;pages++;
     if(page.nextOffset===null)break;offset=page.nextOffset;
   }
 }
 times.sort((a,b)=>a-b);
 return {rows,pages,bytes,responseDigest:hash.digest('hex'),wallMs:performance.now()-start,p50Ms:quantile(times,.5),p95Ms:quantile(times,.95),rss:process.memoryUsage().rss};
}
if(process.argv.length===3&&process.argv[2]==='--source'&&process.argv[1]?.endsWith('xl-map-02-a-registry-archive-scan.mjs')){
 const {buildSourcePublicRegistry}=await import('./xl-map-02-a-registry-archive-build.mjs');
 const {registry}=buildSourcePublicRegistry();
 console.log(JSON.stringify(scanRegistry(registry,registry.compareIndex().districtPins.map(x=>x.districtId))));
}
if(process.argv.length===4&&process.argv[1]?.endsWith('xl-map-02-a-registry-archive-scan.mjs')){
 const registry=openPublicRegistryArchive({directory:process.argv[2],expectedArchiveDigest:process.argv[3],maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
 const ids=registry.districtPagePins(registry.pin()).map(x=>x.districtId);
 const result=scanRegistry(registry,ids);
 console.log(JSON.stringify({...result,stats:registry.stats()}));
}
