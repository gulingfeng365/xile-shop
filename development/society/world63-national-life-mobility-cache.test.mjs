import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';
import {createNationalMobilityMaterializer,mobilityCacheAuthority} from './world63-national-life-mobility-cache.mjs';
import {lifeNamespace} from './world63-national-life-report.mjs';
import {fingerprint} from './world63-national-life-checkpoint.mjs';
const encode=x=>new TextEncoder().encode(JSON.stringify(x)),parse=b=>JSON.parse(new TextDecoder().decode(b));
const enabled=Boolean(process.env.WORLD63_MOBILITY_ARCHIVE_DIR&&process.env.WORLD63_MOBILITY_SOURCE_DIR&&process.env.WORLD63_MOBILITY_CATALOGUE&&process.env.WORLD63_MOBILITY_PROGRESS_SHA);
test('actual original sealed source and private cache owner across fresh invocations, exact source rollback and signature checks',{skip:!enabled},async()=>{
const dir=process.env.WORLD63_MOBILITY_ARCHIVE_DIR+'/',sourceDir=process.env.WORLD63_MOBILITY_SOURCE_DIR+'/',cataloguePath=process.env.WORLD63_MOBILITY_CATALOGUE;
const readFile=p=>new Uint8Array(fs.readFileSync(p)),progress=readFile(dir+process.env.WORLD63_MOBILITY_PROGRESS_SHA),p=parse(progress),closure=parse(readFile(dir+p.closedHash));
const scope={ok:true,source:'formal-committed-processed-clock-v1',root:p.root,epochId:p.epochId,epochAt:p.epochAt,worldVersion:p.worldVersion,processedWorldMs:p.processedWorldMs,readyForActualActivities:true,paused:false};
const file=async b=>({size:b.length,customMetadata:{digest:await fingerprint(b)},arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)});
const sourcePrefix=lifeNamespace(scope,p.root);
const inputs={get:async k=>{const pre='national-life-inputs/'+p.root+'/';assert.ok(k.startsWith(pre));const f=k.slice(pre.length);return file(readFile(f==='catalogue.json'?cataloguePath:sourceDir+f.slice(10)))}};
let current=p;
const archive={get:async k=>{assert.ok(k.startsWith(sourcePrefix));const part=k.slice(sourcePrefix.length);if(part==='progress')return file(encode(current));if(part==='reports/'+(p.day-1))return file(readFile(dir+p.reportHash));const key='national-life/'+p.root+'/'+(p.day-1)+'/';assert.ok(part.startsWith(key));const f=part.slice(key.length);return file(readFile(dir+(f==='complete'?p.closedHash:closure.entries.find(x=>x.district===f).hash))) }};
const map=new Map(),cache={get:async k=>map.get(k)??null,put:async(k,b,opts)=>{assert.equal(opts.onlyIf.etagDoesNotMatch,'*');if(map.has(k))return null;map.set(k,{...await file(b),customMetadata:opts.customMetadata});return {etag:'native-isolated-owner-cache'}}};
const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']),opts={enabled:true,root:p.root,inputs,archive,cache,key,readScope:async()=>scope};
const t=performance.now(),open=()=>createNationalMobilityMaterializer(opts,mobilityCacheAuthority);let host=await open();
assert.ok(host);assert.equal((await host.project(0,Symbol())).code,'scope');assert.equal(await host.read(mobilityCacheAuthority),null);assert.equal((await host.group(0,mobilityCacheAuthority)).ok,false);
const completeDistrict=async i=>{
 host=await open();let q=await host.project(i,mobilityCacheAuthority);
 if(q.code==='bounded-range-required'){
  const plan=await host.rangePlan(i,mobilityCacheAuthority);assert.ok(plan.ok,JSON.stringify(plan));
  assert.equal((await host.rangeScan(i,0,mobilityCacheAuthority)).ok,false);
  for(let first=0;first<plan.rangeCount;first+=8){host=await open();const v=await host.rangeExtract(i,first,mobilityCacheAuthority);assert.ok(v.ok,JSON.stringify(v))}
  assert.equal((await host.rangeExtract(i,0,mobilityCacheAuthority)).code,'range-extract-replayed');
  for(let j=0;j<plan.rangeCount;j++){host=await open();const v=await host.rangeScan(i,j,mobilityCacheAuthority);assert.ok(v.ok,JSON.stringify(v))}
  assert.equal((await host.rangeScan(i,0,mobilityCacheAuthority)).code,'range-scan-replayed');
  assert.equal((await host.rangeProject(i,0,mobilityCacheAuthority)).ok,false);
  assert.ok((await host.rangeQuota(i,mobilityCacheAuthority)).ok);
  for(let j=0;j<plan.rangeCount;j++){host=await open();const v=await host.rangeProject(i,j,mobilityCacheAuthority);assert.ok(v.ok,JSON.stringify(v))}
  q=await host.rangeCloseDistrict(i,mobilityCacheAuthority);
 }
 assert.ok(q.ok,JSON.stringify(q));return q
};
for(let i=0;i<8;i++)await completeDistrict(i)
const replay=await host.project(0,mobilityCacheAuthority);assert.equal(replay.code,'district-replayed');
const k=[...map.keys()].find(k=>k.endsWith('/district/'+closure.entries[0].district)),old=map.get(k),rawBytes=new Uint8Array(await old.arrayBuffer()),e=parse(rawBytes);e.body.scenarioVehicles++;
map.set(k,await file(encode(e)));assert.equal((await host.group(0,mobilityCacheAuthority)).ok,false);map.set(k,old);
host=await open();const g=await host.group(0,mobilityCacheAuthority);assert.ok(g.ok,JSON.stringify(g));assert.equal((await host.group(0,mobilityCacheAuthority)).code,'group-replayed');assert.equal((await host.close(mobilityCacheAuthority)).ok,false);assert.equal(await host.read(mobilityCacheAuthority),null);
for(let i=8;i<296;i++)await completeDistrict(i)
 for(let i=1;i<37;i++){host=await open();const q=await host.group(i,mobilityCacheAuthority);assert.ok(q.ok,JSON.stringify(q))}
 host=await open();const o=await host.close(mobilityCacheAuthority);assert.ok(o.ok,JSON.stringify(o));if(process.env.WORLD63_MOBILITY_EXPECTED_DIGEST)assert.equal(o.digest,process.env.WORLD63_MOBILITY_EXPECTED_DIGEST);
 const v=await host.read(mobilityCacheAuthority);assert.ok(v);assert.equal(v.overlayDigest,o.digest);assert.equal(v.people,25000000);assert.equal(v.actualRegisteredVehicles,null);assert.equal((await host.close(mobilityCacheAuthority)).code,'complete-replayed');assert.equal([...map.keys()].filter(k=>!k.includes('/ranges/')).length,334);assert.ok(map.size>334);
 const orig=current;current={...current,day:current.day+1,closedHash:'a'.repeat(64)};assert.equal(await host.read(mobilityCacheAuthority),null);current=orig;
 console.log('ACTUAL original all 296 independent signed cache restart,37 group aggregation, stale head and exact digest',o.digest,map.size,'ms',Math.round(performance.now()-t),'rss',process.memoryUsage().rss);

});
