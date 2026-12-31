// Bounded loopback-only benchmark of the actual A public registry GET adapter.
// Exact original archive, no production host, credentials, writes or load-test
// claims for the real Worker. A fresh process-local LRU per concurrency level.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {performance,monitorEventLoopDelay} from 'node:perf_hooks';
const hash=x=>createHash('sha256').update(x).digest('hex');
const json=x=>JSON.stringify(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const dir=process.env.XL_MAP_A_DIR,archiveDir=process.env.XL_MAP_A_ARCHIVE_DIR,digest=process.env.XL_MAP_A_ARCHIVE_DIGEST;
const concurrency=Number(process.argv[2]);
if(!dir||!archiveDir||!sha(digest)||![1,8,32].includes(concurrency))throw Error('Set XL_MAP_A_DIR, XL_MAP_A_ARCHIVE_DIR, XL_MAP_A_ARCHIVE_DIGEST; argument 1, 8 or 32');
const load=p=>import(pathToFileURL(resolve(dir,p)).href),root=resolve(dir,'../..');
const [{openPublicRegistryArchive},{createPublicRegistryHttpHandler}]=await Promise.all([load('xl-map-02-a-registry-archive.mjs'),load('xl-map-02-a-registry-http.mjs')]);
const open=()=>openPublicRegistryArchive({directory:archiveDir,expectedArchiveDigest:digest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
const original=open(),pin=original.pin(),summary=original.summary(pin);
const ids=JSON.parse(readFileSync(join(root,'design/world/regions.json'),'utf8')).filter(r=>r.tier==='district').map(r=>r.id).sort();
assert.equal(ids.length,296);assert.equal(new Set(ids).size,296);assert.equal(summary.districtCount,296);
const url=(action,q={})=>'/shadow-registry/'+action+'?'+new URLSearchParams({...pin,...q});
const etag=(action,body)=>'"'+hash(json({pin,action,body}))+'"';
const ok=(action,q,v)=>{assert(v&&v.activationEligible===false);const body=json(v);return {action,path:url(action,q),status:200,bodyDigest:hash(body),bytes:Buffer.byteLength(body),etag:etag(action,body),auth:'allow'}};
const cached=c=>({...c,action:c.action+'-conditional',status:304,bytes:0,bodyDigest:hash(''),ifNoneMatch:c.etag});
const blocked=(c,auth,status,error)=>{const body=json({error,activationEligible:false});return {...c,auth,status,bytes:Buffer.byteLength(body),bodyDigest:hash(body),ifNoneMatch:c.etag,etag:null}};
const cases=[],objects=new Set();let emptyBuildingPages=0;
for(const [i,districtId] of ids.entries()){
 const d=original.readDistrictPin({...pin,districtId}),q={districtId,expectedDistrictDigest:d.districtDigest,kind:'building',offset:0,limit:100};
 const page=original.readDistrict({...pin,...q});assert(page&&page.districtDigest===d.districtDigest);
 const meta=ok('district-pin',{districtId,expectedDistrictDigest:d.districtDigest},d);
 const p=ok('district',q,page);
 cases.push(meta,p,cached(p));
 const row=page.records.find(r=>r.status==='source-record');
 if(row){
   const oq={kind:'building',id:row.id,expectedRecordDigest:row.recordDigest},obj=original.readObject({...pin,...oq});
   assert(obj&&obj.recordDigest===row.recordDigest&&obj.districtIds.includes(districtId));objects.add(row.id);
   const o=ok('object',oq,obj);cases.push(o,cached(o));
 }else emptyBuildingPages++;
 // Include exact negative-version and both authority phases with a matching
 // cached tag; these must not disclose even a 304 after revocation.
 if(i%8===0){
   cases.push(blocked(p,'deny-before',403,'forbidden'),blocked(p,'deny-after',403,'forbidden'));
   const stale=blocked(p,'allow',409,'registry-version-mismatch');
   stale.path=url('district',{...q,registryDigest:'0'.repeat(64)});cases.push(stale);
 }
}
assert(objects.size>0&&objects.size<=ids.length-emptyBuildingPages); // seam-shared source IDs need not be distinct
const workloadDigest=hash(json(cases.map(c=>[c.path,c.status,c.auth,c.ifNoneMatch??null,c.bodyDigest,c.etag])));
const reader=open();assert.deepEqual(reader.pin(),pin);const authCounts={before:0,after:0};
let active=0,maxActive=0;
const handler=createPublicRegistryHttpHandler(reader,{authorize:(request,scope)=>{
 const a=request.headers.get('authorization');if(scope.phase==='before-read'){authCounts.before++;return a==='allow'||a==='deny-after'}
 if(scope.phase==='after-read'){authCounts.after++;return a==='allow'}
 return false;
}});
const server=createServer(async(req,res)=>{
 active++;maxActive=Math.max(maxActive,active);
 // Only a local HTTP bridge to the unchanged original request handler.
 try{
   if(req.method!=='GET'||!req.url?.startsWith('/shadow-registry/')){res.writeHead(405);res.end();return}
   const h=new Headers();for(const k of ['authorization','if-none-match'])if(typeof req.headers[k]==='string')h.set(k,req.headers[k]);
   const r=await handler(new Request('http://127.0.0.1'+req.url,{headers:h})),b=Buffer.from(await r.arrayBuffer());
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(b);
 }catch{res.writeHead(500);res.end()}finally{active--}
});
await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
const origin='http://127.0.0.1:'+server.address().port,initial=process.resourceUsage(),startRss=process.memoryUsage().rss,loop=monitorEventLoopDelay({resolution:10});
const stats=v=>{const a=[...v].sort((x,y)=>x-y),p=x=>a[Math.ceil(a.length*x)-1]??null;return {n:a.length,p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),maxMs:a.at(-1)??null}};
const timings=[],counts={},bytes={},grouped={},elapsed=performance.now();let next=0,failures=0;
loop.enable();
try{
 await Promise.all(Array.from({length:concurrency},async()=>{
   while(next<cases.length){
     const c=cases[next++],start=performance.now(),headers={authorization:c.auth};
     if(c.ifNoneMatch)headers['if-none-match']=c.ifNoneMatch;
     try{
       const r=await fetch(origin+c.path,{headers,redirect:'error',signal:AbortSignal.timeout(30000)}),body=Buffer.from(await r.arrayBuffer());
       assert.equal(r.status,c.status);assert.equal(body.length,c.bytes);assert.equal(hash(body),c.bodyDigest);assert.equal(r.headers.get('etag'),c.etag);
       assert.equal(r.headers.get('vary'),'Authorization');assert.equal(r.headers.get('x-content-type-options'),'nosniff');
       const dt=performance.now()-start;timings.push(dt);counts[r.status]=(counts[r.status]??0)+1;bytes[r.status]=(bytes[r.status]??0)+body.length;
       (grouped[c.action]??=[]).push(dt);
     }catch(e){failures++;console.error('case failed',c.action,c.status,String(e));}
   }
 }));
}finally{loop.disable();server.closeAllConnections();await new Promise(r=>server.close(r))}
const elapsedMs=performance.now()-elapsed,final=process.resourceUsage();
const expectBefore=cases.length,expectAfter=cases.filter(c=>c.auth!=='deny-before'&&c.status!==409).length;
assert.equal(failures,0);assert.equal(timings.length,cases.length);assert.deepEqual(authCounts,{before:expectBefore,after:expectAfter});
const cacheStats=reader.stats();
console.log(json({scope:'local-actual-public-registry-http-load-v1',archiveDigest:digest,pin,objectCount:summary.objectCount,districts:ids.length,distinctOriginalBuildingObjects:objects.size,emptyOrUnknownBuildingPages:emptyBuildingPages,workloadDigest,concurrency,requests:cases.length,statusCounts:counts,responseBodyBytes:bytes,failures,authCounts,elapsedMs,requestsPerSecond:cases.length/(elapsedMs/1000),latency:stats(timings),byAction:Object.fromEntries(Object.entries(grouped).map(([k,v])=>[k,stats(v)])),maxActiveBridgeHandlers:maxActive,eventLoopDelayP95Ms:loop.percentile(95)/1e6,nodeCpuMs:(final.userCPUTime-initial.userCPUTime+final.systemCPUTime-initial.systemCPUTime)/1000,startRssBytes:startRss,nodeProcessPeakRssBytes:final.maxRSS*1024,cacheStats,sourceDiscoveryIncludedInProcessPeak:true,filesystemOsCacheNotControlled:true,productionServerLoad:null,workerCpu:null,d1ReadsWrites:null,gameRendererFps:null,formalAuthorization:false}));
