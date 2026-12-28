import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import http from 'node:http';
import {spawnSync} from 'node:child_process';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {districtSites} from '../../site/city2d-development.js';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createMapManifest,planMapChange,createShadowMapStore} from './xl-map-02-a-manifest.mjs';
import {createShadowMapHttpHandler,archiveShadowCandidate,restoreShadowCandidate,shadowArchivePin} from './xl-map-02-a-http.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const input={regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'};
const base=createMapManifest(input);
const expectedBase={sourceRevision:base.sourceRevision,sourceGeometryVersion:base.sourceGeometryVersion,manifestDigest:base.manifestDigest};
const queryFor=m=>new URLSearchParams({world:m.world,revision:m.sourceRevision,manifestDigest:m.manifestDigest});
async function withServer(handler,run){
 const server=http.createServer(async(req,res)=>{
  try{
   const response=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));
   res.writeHead(response.status,Object.fromEntries(response.headers));
   res.end(response.body?Buffer.from(await response.arrayBuffer()):undefined);
  }catch(error){res.writeHead(500);res.end('test adapter failure');}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 try{return await run('http://127.0.0.1:'+server.address().port);}
 finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
}
test('real loopback HTTP nationwide index/shard, permission and cache isolation',async()=>{
 const first=base.shards[0], second=base.shards[1], query=queryFor(base);
 let enabled=true,authCalls=0;
 const handler=createShadowMapHttpHandler(base,{authorize:(request,scope)=>{authCalls++;return enabled&&(
   request.headers.get('authorization')==='Bearer fixture-all'||
   request.headers.get('authorization')==='Bearer fixture-single'&&scope.districtId===first.shardId)}});
 const auth={'authorization':'Bearer fixture-all'},single={'authorization':'Bearer fixture-single'};
 await withServer(handler,async origin=>{
   const manifestUrl=origin+'/shadow-map/manifest?'+query;
   const get=(url,headers=auth)=>fetch(url,{headers});
   let response=await get(manifestUrl);assert.equal(response.status,200);
   const tag=response.headers.get('etag'),index=await response.json();
   assert.equal(index.selectedCount,296);assert.equal(index.activationEligible,false);
   assert.ok(index.shards.every(s=>!Object.hasOwn(s,'payload')));
   response=await get(manifestUrl,{...auth,'if-none-match':tag});
   assert.equal(response.status,304);assert.equal(await response.text(),'');
   assert.equal((await get(manifestUrl,single)).status,403);
   const districtUrl=manifestUrl+'&districtId='+first.shardId;
   response=await get(districtUrl,single);assert.equal(response.status,200);assert.notEqual(response.headers.get('etag'),tag);
   assert.equal((await response.json()).selectedCount,1);
   const shardUrl=(s,digest=s.digest)=>origin+'/shadow-map/shard?'+query+'&shardId='+s.shardId+'&digest='+digest;
   response=await get(shardUrl(first),single);assert.equal(response.status,200);
   const shardTag=response.headers.get('etag');assert.deepEqual(await response.json(),first.payload);
   const tags=new Map(),cold=[],warm=[],beforeCold=authCalls;
   async function replay(samples,conditional) {
     const wall=performance.now();
     for(let i=0;i<base.shards.length;i+=8) await Promise.all(base.shards.slice(i,i+8).map(async s=>{
       const start=performance.now();
       const r=await get(shardUrl(s),conditional?{...auth,'if-none-match':tags.get(s.shardId)}:auth);
       const body=await r.text();
       if(conditional){assert.equal(r.status,304);assert.equal(body,'');}
       else{assert.equal(r.status,200);assert.deepEqual(JSON.parse(body),s.payload);tags.set(s.shardId,r.headers.get('etag'));}
       samples.push({ms:performance.now()-start,bytes:Buffer.byteLength(body,'utf8')});
     }));
     return performance.now()-wall;
   }
   const coldWall=replay(cold,false);const elapsedCold=await coldWall;
   assert.equal(authCalls-beforeCold,296);
   const beforeWarm=authCalls,elapsedWarm=await replay(warm,true);
   assert.equal(authCalls-beforeWarm,296);
   const report=(samples,wallMs)=>{
     const times=samples.map(s=>s.ms).sort((a,b)=>a-b);
     const percentile=p=>times[Math.ceil(times.length*p)-1];
     return {requests:samples.length,concurrency:8,bodyBytes:samples.reduce((n,s)=>n+s.bytes,0),wallMs:+wallMs.toFixed(2),p50Ms:+percentile(.5).toFixed(2),p95Ms:+percentile(.95).toFixed(2)};
   };
   console.log(JSON.stringify({loopbackCold:report(cold,elapsedCold),loopbackConditional:report(warm,elapsedWarm),scope:'local-candidate-only'}));
   assert.equal((await get(shardUrl(second),single)).status,403);
   assert.equal((await get(shardUrl(first,'wrong'),single)).status,404);
   assert.equal((await get(shardUrl(first),{...single,'if-none-match':shardTag})).status,304);
   enabled=false;
   response=await get(shardUrl(first),{...single,'if-none-match':shardTag});
   assert.equal(response.status,403);assert.equal(response.headers.get('etag'),null);
   assert.equal(response.headers.get('cache-control'),'private, no-store');
   enabled=true;
   assert.equal((await get(manifestUrl+'&revision=duplicate')).status,400);
   assert.equal((await get(manifestUrl.replace(base.sourceRevision,'stale'),{...auth,'if-none-match':tag})).status,409);
   assert.equal((await fetch(manifestUrl,{method:'POST',headers:auth})).status,405);
   assert.equal((await get(origin+'/formal?'+query)).status,404);
   // Same shard digest from another revision must produce 200 not stale 304.
   const newer=createMapManifest({...input,revision:'other-source-fixture'});
   const newHandler=createShadowMapHttpHandler(newer,{authorize:()=>true});
   await withServer(newHandler,async nextOrigin=>{
     const u=nextOrigin+'/shadow-map/shard?'+queryFor(newer)+'&shardId='+first.shardId+'&digest='+first.digest;
     const r=await get(u,{...auth,'if-none-match':shardTag});assert.equal(r.status,200);assert.notEqual(r.headers.get('etag'),shardTag);
   });
 });
});
test('serialize to temporary archive and recover exact stage after independent store recreation',()=>{
 const candidateInput=structuredClone(input);candidateInput.revision='shadow-persisted-fixture';
 const id=base.shards[0].shardId,feature=candidateInput.boundaries.features.find(f=>f.id===id);
 const ring=feature.geometry.type==='Polygon'?feature.geometry.coordinates[0]:feature.geometry.coordinates[0][0];
 ring[1][0]+=.000001;
 const candidate=createMapManifest(candidateInput),plan=planMapChange(base,candidate,{expectedBase,declaredDistricts:[id]});
 const firstStore=createShadowMapStore(base,{expectedBase});
 const original=firstStore.stageMapChange(plan,candidate,{expectedBase,requestId:'persisted'});
 const archive=archiveShadowCandidate({base,candidate,plan,expectedBase,requestId:'persisted'});
 const expectedArchiveDigest=shadowArchivePin(archive);
 const dir=fs.mkdtempSync('/tmp/xl-map-02-a-archive-');
 try {
   fs.writeFileSync(dir+'/candidate.json',archive);
   const recovered=restoreShadowCandidate(fs.readFileSync(dir+'/candidate.json','utf8'),{base,expectedBase,expectedArchiveDigest});
   assert.deepEqual(recovered.receipt,original);assert.deepEqual(recovered.store.stats(),firstStore.stats());
   assert.equal(recovered.activationEligible,false);assert.equal(recovered.formalValidationComplete,false);
   assert.deepEqual(recovered.store.stageMapChange(plan,candidate,{expectedBase,requestId:'persisted'}),original);
   for(const s of candidate.shards) assert.deepEqual(recovered.store.readStagedShard(original.stageId,s.shardId,s.digest),s.payload);
   const corrupt=JSON.parse(archive);corrupt.payload.candidate.shards[0].payload.cityId='corrupt';
   assert.throws(()=>restoreShadowCandidate(JSON.stringify(corrupt),{base,expectedBase,expectedArchiveDigest}),/External archive pin/);
   assert.throws(()=>restoreShadowCandidate(JSON.stringify(corrupt),{base,expectedBase,expectedArchiveDigest:shadowArchivePin(JSON.stringify(corrupt))}),/integrity/);
   corrupt.archiveDigest=createHash('sha256').update(JSON.stringify(corrupt.payload)).digest('hex');
   assert.throws(()=>restoreShadowCandidate(JSON.stringify(corrupt),{base,expectedBase,expectedArchiveDigest}),/External archive pin/);
   assert.throws(()=>restoreShadowCandidate(JSON.stringify(corrupt),{base,expectedBase,expectedArchiveDigest:shadowArchivePin(JSON.stringify(corrupt))}),/Invalid shadow shard/);
   assert.throws(()=>restoreShadowCandidate(archive,{base,expectedBase}),/External archive pin/);
   assert.throws(()=>restoreShadowCandidate(archive,{base:createMapManifest({...input,revision:'new-base'}),expectedBase,expectedArchiveDigest}),/base mismatch/);
   assert.throws(()=>restoreShadowCandidate(archive,{base,expectedBase,expectedArchiveDigest,maxArchiveBytes:100}),/budget/);
   // Actual independent Node process: no original store object survives.
   const child=spawnSync(process.execPath,['--input-type=module','-e',`
     import fs from 'node:fs';
     import {createMapManifest} from './development/map-versioning/xl-map-02-a-manifest.mjs';
     import {restoreShadowCandidate} from './development/map-versioning/xl-map-02-a-http.mjs';
     import {ruralDistrictShards} from './site/city2d-rural-shard-index.js';
     const read=p=>JSON.parse(fs.readFileSync('design/world/'+p));
     const base=createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:process.argv[2]});
     const expectedBase={sourceRevision:base.sourceRevision,sourceGeometryVersion:base.sourceGeometryVersion,manifestDigest:base.manifestDigest};
     const recovered=restoreShadowCandidate(fs.readFileSync(process.argv[1],'utf8'),{base,expectedBase,expectedArchiveDigest:process.argv[3]});
     for(const s of recovered.candidate.shards) if(!recovered.store.readStagedShard(recovered.receipt.stageId,s.shardId,s.digest)) throw Error('Missing recovered shard');
     console.log(JSON.stringify({receipt:recovered.receipt,stats:recovered.store.stats()}));
   `,dir+'/candidate.json',base.sourceRevision,expectedArchiveDigest],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000});
   assert.equal(child.status,0,child.stderr);
   assert.deepEqual(JSON.parse(child.stdout),{receipt:original,stats:firstStore.stats()});
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('object HTTP uses original public site resolver only after ID authorization, then checks district and cache again',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),resolver=createDevelopmentMapObjectResolver({manifest:base,map,ownerPin:expectedBase});
 const site=districtSites[0],other=districtSites[1],q=queryFor(base);
 const expected=resolver.resolveMapObject({...Object.fromEntries(q),id:site.id});
 let reads=0,allowed=true,allowedDistrict=true;
 const handler=createShadowMapHttpHandler(base,{
   authorize:(request,scope)=>request.headers.get('authorization')==='Bearer public-fixture'&&allowed&&scope.kind==='object'&&
    scope.objectId===site.id&&(scope.phase==='before-read'||allowedDistrict&&scope.districtId===expected.districtId),
   resolveMapObject:query=>{reads++;const result=resolver.resolveMapObject(query);return result?{...result,room:'private#101',owner:'private-owner',registeredAddress:'private-address'}:null;}
 });
 await withServer(handler,async origin=>{
   const url=id=>origin+'/shadow-map/object?'+q+'&id='+encodeURIComponent(id);
   const auth={'authorization':'Bearer public-fixture'};
   const response=await fetch(url(site.id),{headers:auth});
   assert.equal(response.status,200);const etag=response.headers.get('etag'),body=await response.json();
   assert.deepEqual(body,expected);assert.ok(!JSON.stringify(body).includes('private'));assert.equal(reads,1);
   assert.equal((await fetch(url(other.id),{headers:auth})).status,403);assert.equal(reads,1);
   assert.equal((await fetch(url(site.id+'#101'),{headers:auth})).status,403);assert.equal(reads,1);
   assert.equal((await fetch(url(site.id),{headers:{...auth,'if-none-match':etag}})).status,304);assert.equal(reads,2);
   allowedDistrict=false;
   assert.equal((await fetch(url(site.id),{headers:{...auth,'if-none-match':etag}})).status,403);assert.equal(reads,3);
   allowed=true;allowedDistrict=true;
   assert.equal((await fetch(url(site.id).replace(base.sourceRevision,'stale'),{headers:auth})).status,409);assert.equal(reads,3);
   allowed=false;
   const denied=await fetch(url(site.id),{headers:{...auth,'if-none-match':etag}});assert.equal(denied.status,403);assert.equal(denied.headers.get('etag'),null);assert.equal(reads,3);
 });
});

test('cancelled original read is denied before source object lookup even if authorization finishes later',async()=>{
 let release,entered,lookups=0;
 const waiting=new Promise(r=>release=r),started=new Promise(r=>entered=r);
 const handler=createShadowMapHttpHandler(base,{
  authorize:async()=>{entered();await waiting;return true},
  resolveMapObject:()=>{lookups++;throw Error('cancelled lookup must not run')}
 });
 const abort=new AbortController(),q=new URLSearchParams({...Object.fromEntries(queryFor(base)),id:districtSites[0].id});
 const pending=handler(new Request('http://127.0.0.1/shadow-map/object?'+q,{signal:abort.signal}));
 await started;abort.abort();release();
 const result=await pending;assert.equal(result.status,408);assert.equal(result.headers.get('etag'),null);assert.equal(lookups,0);
});
