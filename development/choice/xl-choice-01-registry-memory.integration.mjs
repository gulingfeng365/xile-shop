// Same source catalogues/edited source ID, same four original preview adapters,
// same 100/1000 client HTTP requests as prior G benchmark. Compare a retained
// single-process owner/map with a lightweight G process reading A actual HTTP.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {fork} from 'node:child_process';
import {request as httpRequest,Agent as HttpAgent} from 'node:http';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {territories} from '../../site/city2d-territories.js';
import {choiceDirectoryAuthority as A,createChoicePublicDirectory,bindPrivateChoiceSource} from './xl-choice-01-public-directory.mjs';
import {createRemoteChoiceRegistry} from './xl-choice-01-registry-reader.mjs';
import {choiceReadAuthority as C,createChoiceReader} from './xl-choice-01-core.mjs';
import {createChoicePreviewHttp,previewQueries as queries} from './xl-choice-01-preview-http.mjs';
const mode=process.env.XL_CHOICE_BENCH_MODE??'remote';assert(['local','remote','archive'].includes(mode));
const districts=territories.filter(t=>t.tier==='district'),domainNames=Object.keys(queries);
let child,owner,provider,plan,summary,remoteCalls=0,AAgent=null;
const nextMessage=type=>new Promise((resolve,reject)=>{const on=m=>{if(m?.type===type){child.off('message',on);child.off('exit',dead);resolve(m)}};const dead=code=>{child.off('message',on);reject(Error('A owner exited '+code))};child.on('message',on);child.once('exit',dead)});
const rss=pid=>Number(readFileSync('/proc/'+pid+'/status','utf8').match(/^VmRSS:\s+(\d+) kB/m)?.[1]??0)*1024;
const readStats=async()=>{if(!child)return {stats:owner.stats,memory:null,maxRssKiB:null};const p=nextMessage('stats');child.send('stats');return p};
try{
 if(mode!=='local'){
  child=fork(fileURLToPath(new URL(mode==='archive'?'./xl-choice-01-archive-registry-fixture.mjs':'./xl-choice-01-remote-registry-fixture.mjs',import.meta.url)),[],{execArgv:['--expose-gc',...(process.env.XL_CHOICE_A_HEAP_MB?['--max-old-space-size='+process.env.XL_CHOICE_A_HEAP_MB,'--max-semi-space-size=8']:[])],stdio:['ignore','inherit','inherit','ipc']});
  const ready=await nextMessage('ready');plan=mode==='archive'?JSON.parse(readFileSync(process.env.XL_CHOICE_PLAN_FILE,'utf8')):ready.plan;summary=ready.summary;
  const transport=process.env.XL_CHOICE_A_TRANSPORT??'fetch';if(transport==='keepalive')AAgent=new HttpAgent({keepAlive:true,maxSockets:8,maxFreeSockets:4});
  const remote=createRemoteChoiceRegistry({getCurrentPin:()=>ready.pin,coalesceServicePins:true,pinBatchMs:Number(process.env.XL_CHOICE_A_PIN_BATCH_MS??0),readAuthorized:async({method,path,query})=>{
    remoteCalls++;const target=ready.url+path+'?'+new URLSearchParams(query);
    if(AAgent)return new Promise((resolve,reject)=>{const req=httpRequest(target,{method,agent:AAgent,headers:{authorization:'Bearer isolated-A-owner-reader'}},res=>{
     const chunks=[];let size=0;res.on('data',c=>{size+=c.length;if(size>1024*1024)req.destroy(Error('oversize public page'));else chunks.push(c)});res.on('error',reject);res.on('end',()=>{try{resolve({status:res.statusCode,data:res.statusCode===200?JSON.parse(Buffer.concat(chunks)):null})}catch(e){reject(e)}})
    });req.setTimeout(15000,()=>req.destroy(Error('public owner timeout')));req.on('error',reject);req.end()});
    const r=await fetch(target,{method,headers:{authorization:'Bearer isolated-A-owner-reader'}});
    return {status:r.status,data:r.ok?await r.json():null}
  }},A);provider=()=>remote;
  console.log(JSON.stringify({ownerStartup:{memory:ready.memory,maxRssKiB:ready.maxRssKiB}}));
  // The real owner must authorize even public candidate reads. A bad pin or
  // missing auth does not load cached data or invent another owner.
  const bad=await fetch(ready.url+'/shadow-registry/district-pin?'+new URLSearchParams({...ready.pin,districtId:districts[0].id}));assert.equal(bad.status,403);
  const wrong=await fetch(ready.url+'/shadow-registry/district-pin?'+new URLSearchParams({...ready.pin,registryDigest:'0'.repeat(64),districtId:districts[0].id}),{headers:{authorization:'Bearer isolated-A-owner-reader'}});assert.equal(wrong.status,409);
 }else{
  const {createOriginalAOwner}=await import('./xl-choice-01-remote-registry-fixture.mjs');owner=await createOriginalAOwner({retainMap:true});provider=()=>owner.registry;plan=owner.plan;summary=owner.registry.summary(owner.registry.pin());if(process.env.XL_CHOICE_PLAN_FILE)writeFileSync(process.env.XL_CHOICE_PLAN_FILE,JSON.stringify(plan),{mode:0o600});
 }
 const expectedObjects=Number(process.env.XL_CHOICE_EXPECTED_OBJECTS??22654),expectedRefs=Number(process.env.XL_CHOICE_EXPECTED_REFS??25404);assert.equal(summary.objectCount,expectedObjects);assert.equal(summary.districtCount,296);
 // All 296 real catalogue districts validated, NO reduced candidate count.
 // Remote G retains at most eight district identities/pages, no map or A
 // registry. Local baseline original all 296 retained directory cache.
 const coverage=createChoicePublicDirectory({getRegistry:provider,maxDistricts:mode==='local'?296:8},A);
 let refs=0,max=0;
 for(const x of districts){const p=await coverage.readPublicReferences({regionId:x.id},A);assert(p.ok,x.id);refs+=p.rows.length;max=Math.max(max,p.rows.length)}
 assert.equal(refs,expectedRefs);if(expectedObjects===22654)assert.equal(max,372);
 console.log(JSON.stringify({mode,registryDigest:summary.registryDigest,objectCount:summary.objectCount,refs,max,coverage:coverage.stats(A),memory:process.memoryUsage()}));
 if(process.env.XL_CHOICE_COVERAGE_ONLY==='1'){console.log(JSON.stringify({mode,coverageOnly:true,owner:await readStats()}));}else{
 const district=districts.find(d=>d.parentId==='YD-XL-XLC')?.id??districts[0].id;
 const directory=createChoicePublicDirectory({getRegistry:provider,maxDistricts:mode==='local'?296:8},A);
 let originalReads=0,fixture;
 const deps=bindPrivateChoiceSource({directory,readPrivateSnapshot:async({domain,scope,query,publicDirectory})=>{
  originalReads++;const actor=Number(scope.actorScope.slice(6)),budget=actor%8<4?100:15;
  return {authorized:true,scope,query,version:'synthetic-fixture-owner-1',complete:true,businessScopeComplete:true,catalogueDigest:publicDirectory.districtDigest,options:fixture.readFixtureOptions(domain,scope,budget)};
 },readPrivateCurrentOption:async()=>null},A),reader=createChoiceReader(deps,C);
 fixture=createChoicePreviewHttp({actualPlan:plan,benchmarkReader:async(q,signal)=>{
  if(!domainNames.includes(q.domain)||q.query!==queries[q.domain]||!/^actor-\d{1,5}$/.test(q.actorScope))return {ok:false};
  return reader.search({domain:q.domain,scope:{...fixture.scope,regionId:district,actorScope:q.actorScope},query:q.query,limit:2,signal},C);
 }});
 await new Promise(r=>fixture.server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+fixture.server.address().port;
 const quantile=(xs,p)=>xs[Math.min(xs.length-1,Math.ceil(xs.length*p)-1)];
 try{
  for(const n of [100,1000]){
   const start=performance.now(),beforeReads=originalReads,stat=directory.stats(A),providerBefore=await readStats(),startRemote=remoteCalls;
   let peakOwn=0,peakOwner=0,peakTotal=0;
   const sample=()=>{const own=rss(process.pid),other=child?rss(child.pid):0;peakOwn=Math.max(peakOwn,own);peakOwner=Math.max(peakOwner,other);peakTotal=Math.max(peakTotal,own+other)};
   sample();const timer=setInterval(sample,10);
   let ds,signatures;
   try{const results=await Promise.all(Array.from({length:n},async(_,i)=>{
    const domain=domainNames[i%4],actorScope='actor-'+i,q={domain,query:queries[domain],actorScope},at=performance.now();
    const res=await fetch(url+'/api/perf?q='+encodeURIComponent(JSON.stringify(q)));assert.equal(res.status,200);const r=await res.json();
    assert(r.ok&&r.scope.actorScope===actorScope&&r.scope.regionId===district);assert.equal(r.authorizesWrite,false);
    if(domain==='shopping'){assert.equal(r.matched,3);assert.equal(r.options.length,2);assert.equal(r.lowestTotalCost,12);assert.equal(r.options.filter(o=>o.availability==='available').length,i%8<4?2:1)}
    else assert.equal(r.lowestTotalCost,null);
    assert(r.options.every(o=>!Object.hasOwn(o,'budget')&&!Object.hasOwn(o,'actorScope')));
    return {duration:performance.now()-at,signature:[r.matched,r.lowestTotalCost,r.options.map(o=>[o.id,o.availability,o.metrics])]};
   }));ds=results.map(x=>x.duration).sort((a,b)=>a-b);signatures=results.map(x=>x.signature)}
   finally{sample();clearInterval(timer)}
   const p=await readStats(),after=directory.stats(A);assert.equal(originalReads-beforeReads,n);
   const {createHash}=await import('node:crypto');const resultDigest=createHash('sha256').update(JSON.stringify(signatures)).digest('hex');
   console.log(JSON.stringify({mode,n,Atransport:process.env.XL_CHOICE_A_TRANSPORT??'fetch',pinBatchMs:Number(process.env.XL_CHOICE_A_PIN_BATCH_MS??0),candidateOutputDigest:resultDigest,requests:n,privateReads:originalReads-beforeReads,publicPages:after.registryPageReads-stat.registryPageReads,cacheHits:after.cacheHits-stat.cacheHits,coalesced:after.coalesced-stat.coalesced,AHttpReads:remoteCalls-startRemote,AAuthChecks:p.stats.authorizations-providerBefore.stats.authorizations,elapsedMs:performance.now()-start,p50:quantile(ds,.5),p95:quantile(ds,.95),peakGRequestRSS:peakOwn,peakAOwnerRSS:peakOwner,peakCombinedRSS:peakTotal,GHeap:process.memoryUsage().heapUsed,AHeap:p.memory?.heapUsed??null,AStartupAndRunMaxRssKiB:p.maxRssKiB,localProcessAllTimeMaxRssKiB:process.resourceUsage().maxRSS}));
  }
 }finally{await new Promise(r=>fixture.server.close(r))}
}
}finally{AAgent?.destroy();if(child){child.send('stop');await new Promise(r=>child.once('exit',r))}}
