// Candidate-only, bounded actual A pinned-shard client over loopback HTTP.
// Every real district gets one cold and one identical repeated selection.
// No production host, credentials, write, traffic simulation, or FPS claim.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {performance,monitorEventLoopDelay} from 'node:perf_hooks';
const dir=process.env.XL_MAP_A_DIR,concurrency=Number(process.argv[2]);
if(!dir||![1,4,8].includes(concurrency))throw Error('Set XL_MAP_A_DIR; choose 1, 4 or 8 local concurrent loops');
const root=resolve(dir,'../..'),load=p=>import(pathToFileURL(resolve(dir,p)).href),read=name=>JSON.parse(readFileSync(join(root,'design/world',name),'utf-8'));
const [{createMapManifest},{createShadowMapHttpHandler},{createPinnedShardClient},{ruralDistrictShards}]=await Promise.all([load('xl-map-02-a-manifest.mjs'),load('xl-map-02-a-http.mjs'),load('xl-map-02-a-shard-client.mjs'),import(pathToFileURL(join(root,'site/city2d-rural-shard-index.js')).href)]);
const manifest=createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'});
const ids=manifest.shards.map(s=>s.shardId).sort();assert.equal(ids.length,296);assert.equal(new Set(ids).size,296);
const pin={world:manifest.world,sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const byId=new Map(manifest.shards.map(s=>[s.shardId,s])),expected=new Map();
for(const id of ids){
 const deps=new Set([id]),tileIds=new Set(byId.get(id).tileIds);
 for(const s of manifest.shards)if(s.tileIds.some(t=>tileIds.has(t)))deps.add(s.shardId);
 for(const seam of manifest.seams.filter(s=>s.districtIds.includes(id)))for(const h of seam.districtIds)deps.add(h);
 const list=[...deps].sort();expected.set(id,{list,digests:list.map(id=>byId.get(id).digest)});
}
const digest=hash([...expected.entries()]),scopes=new Map(),counts={cold:{requests:0,bodyBytes:0,status:{}},warm:{requests:0,bodyBytes:0,status:{}}};
let authorizedCalls=0,callsOutsideScope=0,bridgeActive=0,maxActive=0;
const handler=createShadowMapHttpHandler(manifest,{authorize:(request,scope)=>{
 authorizedCalls++;const id=request.headers.get('x-h-fixture-district'),s=scopes.get(id);
 if(!s||scope.kind==='object'||scope.districtId&&!s.ids.has(scope.districtId)){callsOutsideScope++;return false}
 return true;
}});
const server=createServer(async(req,res)=>{
 bridgeActive++;maxActive=Math.max(maxActive,bridgeActive);
 try{
   const id=req.headers['x-h-fixture-district'],s=scopes.get(id);
   if(req.method!=='GET'||!req.url?.startsWith('/shadow-map/')||!s){res.writeHead(403);res.end();return}
   const h=new Headers();for(const k of ['x-h-fixture-district','if-none-match'])if(typeof req.headers[k]==='string')h.set(k,req.headers[k]);
   const r=await handler(new Request('http://127.0.0.1'+req.url,{headers:h})),b=Buffer.from(await r.arrayBuffer()),c=counts[s.phase];
   c.requests++;c.bodyBytes+=b.length;c.status[r.status]=(c.status[r.status]??0)+1;s.requests++;s.bodyBytes+=b.length;
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(b);
 }catch{res.writeHead(500);res.end()}finally{bridgeActive--}
});
await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
const origin='http://127.0.0.1:'+server.address().port,loop=monitorEventLoopDelay({resolution:10}),start=performance.now(),cpu0=process.resourceUsage();
const timing={cold:[],warm:[]};let peakClientCache=0,next=0;
const observations=[];
loop.enable();
try{
 await Promise.all(Array.from({length:concurrency},async()=>{
  while(next<ids.length){
    const districtId=ids[next++],e=expected.get(districtId),s={ids:new Set(e.list),phase:'cold',requests:0,bodyBytes:0};scopes.set(districtId,s);
    // Each district is an independent simulated candidate operator with private
    // default-bounded client cache. Never share results or grant production auth.
    const client=createPinnedShardClient({readCurrentPin:()=>pin,readHeaders:()=>({'x-h-fixture-district':districtId}),fetcher:(path,opts)=>fetch(origin+path,{...opts,signal:AbortSignal.timeout(30000)})});
    const t=performance.now(),first=await client.select({districtId});timing.cold.push(performance.now()-t);
    assert.deepEqual(first.dependencyDistrictIds,e.list);assert.deepEqual(first.shards.map(x=>x.digest),e.digests);assert.deepEqual(first.pin,pin);
    assert.equal(first.navRevision,null);assert.equal(first.navigationCompatibility,null);assert.equal(s.requests,e.list.length+1);
    const coldBytes=s.bodyBytes,cache1=client.stats();s.phase='warm';s.requests=0;s.bodyBytes=0;
    const warmStart=performance.now(),second=await client.select({districtId});timing.warm.push(performance.now()-warmStart);
    assert.deepEqual(second,first);assert.equal(s.requests,e.list.length+1);
    const cache2=client.stats();peakClientCache=Math.max(peakClientCache,cache1.bytes,cache2.bytes);
    observations.push({districtId,sourceDigest:hash({ids:e.list,digests:e.digests}),dependencies:e.list.length,coldBytes,warmBytes:s.bodyBytes,cache2Bytes:cache2.bytes});
    client.clear();assert.equal(client.readSelection(),null);assert.equal(client.stats().entries,0);scopes.delete(districtId);
  }
 }));
}finally{loop.disable();server.closeAllConnections();await new Promise(r=>server.close(r))}
const cpu1=process.resourceUsage(),elapsed=performance.now()-start;
observations.sort((a,b)=>a.districtId.localeCompare(b.districtId));assert.equal(observations.length,296);assert.equal(scopes.size,0);assert.equal(callsOutsideScope,0);
const reads=observations.reduce((s,x)=>s+x.dependencies+1,0);assert.equal(counts.cold.requests,reads);assert.equal(counts.warm.requests,reads);assert.equal(counts.cold.status[200],reads);assert.equal((counts.warm.status[200]??0)+(counts.warm.status[304]??0),reads);assert.equal(authorizedCalls,reads*2);
const stats=a=>{a.sort((a,b)=>a-b);return {n:a.length,p50Ms:a[Math.ceil(a.length*.5)-1],p95Ms:a[Math.ceil(a.length*.95)-1],maxMs:a.at(-1)}};
console.log(JSON.stringify({scope:'local-actual-pinned-shard-client-load-v1',pin,sourceDependencyDigest:digest,observationDigest:hash(observations),districts:296,concurrency,defaultPrivateClientCache:true,independentColdAndRepeatedSelection:true,counts,authorizedCalls,callsOutsideScope,peakClientCache,elapsedMs:elapsed,selectionLatency:{cold:stats(timing.cold),warm:stats(timing.warm)},requestRate:(reads*2)/(elapsed/1000),nodeCpuMs:(cpu1.userCPUTime-cpu0.userCPUTime+cpu1.systemCPUTime-cpu0.systemCPUTime)/1000,nodeProcessPeakRssBytes:cpu1.maxRSS*1024,eventLoopDelayP95Ms:loop.percentile(95)/1e6,maxActiveBridgeHandlers:maxActive,productionServerLoad:null,workerCpu:null,d1ReadsWrites:null,navigationVerified:false,formalAuthorization:false,observations}));
