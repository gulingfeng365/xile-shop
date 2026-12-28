import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildSourcePublicRegistry} from './xl-map-02-a-registry-archive-build.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {exportPublicRegistryArchive,openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {scanRegistry} from './xl-map-02-a-registry-archive-scan.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const {registry,manifest,catalogues}=buildSourcePublicRegistry(),pin=registry.pin(),index=registry.compareIndex();
test('national actual 22654 public objects and 25404 district refs, independently pinned content archive and equal reads',async()=>{
 const directory=fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
 try{
   const receipt=exportPublicRegistryArchive({directory,registry});assert.equal(receipt.objectCount,22654);assert.equal(receipt.districtRefs,25404);
   const archived=openPublicRegistryArchive({directory,expectedArchiveDigest:receipt.archiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
   assert.deepEqual(archived.pin(),pin);assert.deepEqual(archived.summary(pin),registry.summary(pin));
   assert.equal(archived.stats().blobReads,0);
   const ids=index.districtPins.map(x=>x.districtId);
   for(const districtId of ids)assert.deepEqual(archived.readDistrictPin({...pin,districtId}),registry.readDistrictPin({...pin,districtId}));
   assert.equal(archived.stats().blobReads,0); // hot district pin never reads payload
   const testQuery={...pin,districtId:ids[0],limit:200};
   archived.readDistrict(testQuery);const reads=archived.stats().blobReads;archived.readDistrict(testQuery);
   assert.equal(archived.stats().blobReads,reads);assert.ok(archived.stats().hits>0);
   for(const districtId of ids){
     const p={...pin,districtId};assert.deepEqual(archived.readDistrictPin(p),registry.readDistrictPin(p));
     const full=registry.readDistrict({...p,limit:200});let offset=0;
     do{const q={...p,offset,limit:137};const expected=registry.readDistrict(q);assert.deepEqual(archived.readDistrict(q),expected);offset=expected.nextOffset}while(offset!==null);
     for(const kind of ['building','bus-stop','development-site','road-segment','metro-station','admin-district']){
       let offset=0;do{const q={...p,kind,offset,limit:71};const v=registry.readDistrict(q);assert.deepEqual(archived.readDistrict(q),v);offset=v.nextOffset}while(offset!==null);
     }
     assert.equal(archived.readDistrict({...p,offset:full.total+1}),null);
   }
   for(const ref of [...index.records].sort((a,b)=>sha(a.id).slice(0,2).localeCompare(sha(b.id).slice(0,2)))){
     const q={...pin,kind:ref.kind,id:ref.id};assert.deepEqual(archived.readObject(q),registry.readObject(q));
     assert.deepEqual(archived.inspectId({...pin,id:ref.id}),registry.inspectId({...pin,id:ref.id}));
   }
   assert.ok(archived.stats().cachedBlobs<=8);assert.ok(archived.stats().cachedBytes<=4*1024*1024);
   const source=spawnSync(process.execPath,[fileURLToPath(new URL('./xl-map-02-a-registry-archive-scan.mjs',import.meta.url)),'--source'],{encoding:'utf8'});
   assert.equal(source.status,0,source.stderr);const original=JSON.parse(source.stdout);
   const child=spawnSync(process.execPath,[fileURLToPath(new URL('./xl-map-02-a-registry-archive-scan.mjs',import.meta.url)),directory,receipt.archiveDigest],{encoding:'utf8'});
   assert.equal(child.status,0,child.stderr);const isolated=JSON.parse(child.stdout);
   for(const k of ['rows','pages','bytes','responseDigest'])assert.equal(isolated[k],original[k]);
   assert.ok(isolated.stats.cachedBytes<=4*1024*1024);
   console.log(JSON.stringify({baseline:original,independentArchive:isolated,archiveReceipt:receipt,files:fs.readdirSync(directory).length}));
   let allow=true,after=0;const handler=createPublicRegistryHttpHandler(archived,{authorize:(req,scope)=>{if(scope.phase==='after-read')after++;return allow&&req.headers.get('authorization')==='Bearer local'}});
   const server=http.createServer(async(req,res)=>{const r=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))});
   await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
   try{
     const districtId=ids[0],url='http://127.0.0.1:'+server.address().port+'/shadow-registry/district?'+new URLSearchParams({...pin,districtId,limit:200});
     const first=await fetch(url,{headers:{authorization:'Bearer local'}});assert.equal(first.status,200);assert.deepEqual(await first.json(),registry.readDistrict({...pin,districtId,limit:200}));
     const tag=first.headers.get('etag');assert.equal((await fetch(url,{headers:{authorization:'Bearer local','if-none-match':tag}})).status,304);
     allow=false;assert.equal((await fetch(url,{headers:{authorization:'Bearer local','if-none-match':tag}})).status,403);assert.equal(after,2);
   }finally{await new Promise(resolve=>server.close(resolve))}
 }finally{fs.rmSync(directory,{recursive:true,force:true})}
});
test('one isolated physical source change invalidates only exact district pages, old version remains pinned; corrupt page fails closed',()=>{
 const directory=fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
 try{
   const old=exportPublicRegistryArchive({directory,registry}),oldReader=openPublicRegistryArchive({directory,expectedArchiveDigest:old.archiveDigest});
   const nextManifest={...manifest,sourceRevision:'isolated-archive-candidate'};
   const nextCatalogues=catalogues.map(c=>({...structuredClone(c),sourceRevision:nextManifest.sourceRevision}));
   const record=nextCatalogues.find(c=>c.owner==='original-development-sites').records[0],districtId=record.districtIds[0];
   record.geometry.coordinates[0]+=1;
   const next=createPublicMapRegistry({manifest:nextManifest,catalogues:nextCatalogues,verifyCatalogue:c=>nextCatalogues.includes(c)});
   const candidate=exportPublicRegistryArchive({directory,registry:next}),reader=openPublicRegistryArchive({directory,expectedArchiveDigest:candidate.archiveDigest});
   const a=new Map(oldReader.districtPagePins(pin).map(p=>[p.districtId,p])),b=reader.districtPagePins(reader.pin());
   const changed=b.filter(p=>JSON.stringify(p)!==JSON.stringify(a.get(p.districtId)));
   assert.deepEqual(changed.map(p=>p.districtId),[districtId]);
   assert.equal(b.length-changed.length,295);
   assert.equal(reader.readDistrictPin({...pin,districtId}),null);
   const oldPin=oldReader.readDistrictPin({...pin,districtId});assert.equal(reader.readDistrictPin({...reader.pin(),districtId,expectedDistrictDigest:oldPin.districtDigest}),null);
   assert.deepEqual(oldReader.readObject({...pin,kind:record.kind,id:record.id}),registry.readObject({...pin,kind:record.kind,id:record.id}));
   const oldMetadata=JSON.parse(fs.readFileSync(directory+'/'+old.archiveDigest+'.json','utf8'));
   const victim=oldMetadata.districts.find(x=>x.districtId===districtId).groups['all'].pages[0].digest;
   fs.appendFileSync(directory+'/'+victim+'.json',' ');
   const cold=openPublicRegistryArchive({directory,expectedArchiveDigest:old.archiveDigest});
   assert.equal(cold.readDistrict({...pin,districtId,limit:200}),null);assert.equal(cold.stats().corruptReads,1);
   const objectBucket=oldMetadata.buckets.find(b=>b.bucket===sha(record.id).slice(0,2));
   fs.appendFileSync(directory+'/'+objectBucket.digest+'.json',' ');
   assert.equal(cold.readObject({...pin,kind:record.kind,id:record.id}),null);assert.equal(cold.stats().corruptReads,2);
   assert.throws(()=>openPublicRegistryArchive({directory,expectedArchiveDigest:'0'.repeat(64)}));
   console.log(JSON.stringify({changedDistricts:changed.length,unchangedDistricts:295,oldArchive:old.archiveDigest,newArchive:candidate.archiveDigest}));
 }finally{fs.rmSync(directory,{recursive:true,force:true})}
});
