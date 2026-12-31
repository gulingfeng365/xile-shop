import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {buildSourcePublicRegistry} from './xl-map-02-a-registry-archive-build.mjs';
import {exportPublicRegistryArchive,openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createSpatialReviewSource} from './xl-map-02-a-spatial-review.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const fixture=process.env.XL_MAP_A_SPATIAL_BATCH_ARCHIVE?JSON.parse(process.env.XL_MAP_A_SPATIAL_BATCH_ARCHIVE):null;
test('H actual 15-road page cold/warm exact response and permission: bounded cache locality, no omitted geometry',async()=>{
 const {registry,manifest}=buildSourcePublicRegistry(),directory=fixture?.directory??fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
 try{
   const {archiveDigest}=fixture??exportPublicRegistryArchive({directory,registry});
   assert.equal(archiveDigest,'9bd6bb1a383479c894a6aaf40a421d0751d1a66aa1d579272534d27d27bd21a8');
   const open=()=>openPublicRegistryArchive({directory,expectedArchiveDigest:archiveDigest,maxCachedBlobs:8,maxCachedBytes:8*1024*1024});
   const legacy=open(),batched=open(),pin=batched.pin();assert.equal(batched.stats().objectCount,22654);
   const map=createMapManifestReader(manifest),{readObjects:unused,...legacyReader}=legacy;
   const options={readMapManifest:map.readMapManifest,readMapShard:map.readMapShard};
   const scope={version:'original',pin,districtId:'YD-BC-01-D01'},query={kind:'road-segment',offset:0,limit:100};
   const old=createSpatialReviewSource({...options,readRegistry:()=>legacyReader,authorize:()=>true});
   let denyBefore=false,denyAfter=false,revokedPin=false,checks=[];
   const optimized=createSpatialReviewSource({...options,readRegistry:()=>revokedPin?{...batched,pin:()=>({...pin,registryDigest:'f'.repeat(64)})}:batched,
     authorize:s=>{checks.push([s.action,s.phase,s.objectId]);return !(denyBefore&&s.action==='object'&&s.phase==='before-read'&&s.objectId==='T0149')&&!(denyAfter&&s.action==='object'&&s.phase==='after-read')}});
   let digest,oldMs=0,newMs=0;
   for(let i=0;i<9;i++){
     const start=performance.now(),a=await old.readDistrict(scope,query);oldMs+=performance.now()-start;
     const next=performance.now(),b=await optimized.readDistrict(scope,query);newMs+=performance.now()-next;
     assert.equal(b.features.length,15);assert.deepEqual(b,a);assert.equal(b.features.some(f=>f.id==='T0149'),true);digest=hash(b);
   }
   const before=legacy.stats(),after=batched.stats();assert.equal(before.blobReads,144);assert.equal(after.blobReads,88);
   assert.equal(after.batchCalls,9);assert.equal(after.batchObjects,135);assert.equal(after.hits,56);
   assert.ok(after.cachedBlobs<=8&&after.cachedBytes<=8*1024*1024&&after.readBytes<before.readBytes);
   assert.equal(checks.filter(x=>x[0]==='object'&&x[1]==='before-read').length,135);
   assert.equal(checks.filter(x=>x[0]==='object'&&x[1]==='after-read').length,135);
   const page=batched.readDistrict({...pin,districtId:scope.districtId,...query}),refs=page.records.map(r=>({kind:r.kind,id:r.id,expectedRecordDigest:r.recordDigest}));
   assert.deepEqual(batched.readObjects({...pin,references:[...refs].reverse()}),[...refs].reverse().map(ref=>legacy.readObject({...pin,...ref})));
   assert.equal(batched.readObjects({...pin,registryDigest:'e'.repeat(64),references:refs}),null);
   assert.equal(batched.readObjects({...pin,references:[...refs,refs[0]]}),null);
   assert.equal(batched.readObjects({...pin,references:[...refs.slice(0,14),{...refs[14],expectedRecordDigest:'a'.repeat(64)}]}),null);
   assert.equal(batched.readObjects({...pin,references:refs.map(r=>({...r,expectedRecordDigest:undefined}))}),null);
   // Only copy the exact requested buckets into a separate throwaway root;
   // never alter the shared source archive. Integrity failure of one bucket
   // rejects the entire array even if earlier buckets were perfectly valid.
   const corruptDir=fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
   try{
     const source=JSON.parse(fs.readFileSync(directory+'/'+archiveDigest+'.json','utf8'));
     fs.copyFileSync(directory+'/'+archiveDigest+'.json',corruptDir+'/'+archiveDigest+'.json');
     const bucketFor=id=>createHash('sha256').update(id).digest('hex').slice(0,2),selected=[...new Set(refs.map(r=>bucketFor(r.id)))];
     for(const k of selected){const m=source.buckets.find(b=>b.bucket===k);fs.copyFileSync(directory+'/'+m.digest+'.json',corruptDir+'/'+m.digest+'.json');}
     const last=source.buckets.find(b=>b.bucket===selected.at(-1));fs.appendFileSync(corruptDir+'/'+last.digest+'.json',' ');
     const corrupt=openPublicRegistryArchive({directory:corruptDir,expectedArchiveDigest:archiveDigest,maxCachedBlobs:8,maxCachedBytes:8*1024*1024});
     assert.equal(corrupt.readObjects({...pin,references:refs}),null);assert.equal(corrupt.stats().corruptReads,1);
   }finally{fs.rmSync(corruptDir,{recursive:true,force:true})}
   const pre=batched.stats().batchCalls;denyBefore=true;await assert.rejects(optimized.readDistrict(scope,query),/permission/);
   assert.equal(batched.stats().batchCalls,pre);denyBefore=false;denyAfter=true;await assert.rejects(optimized.readDistrict(scope,query),/permission/);
   assert.equal(batched.stats().batchCalls,pre+1);denyAfter=false;revokedPin=true;await assert.rejects(optimized.readDistrict(scope,query),/Stale/);
   console.log(JSON.stringify({archiveDigest,features:15,repeatedPages:9,digest,originalBlobReads:before.blobReads,newBlobReads:after.blobReads,
      originalReadBytes:before.readBytes,newReadBytes:after.readBytes,originalLocalMs:oldMs,newLocalMs:newMs,cacheLimitBlobs:8,cacheLimitBytes:8*1024*1024,noProductionLoad:true}));
 }finally{if(!fixture)fs.rmSync(directory,{recursive:true,force:true})}
});
