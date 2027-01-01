import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {createRequire} from 'node:module';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createMapManifest} from './xl-map-02-a-manifest.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPinnedShardClient} from './xl-map-02-a-shard-client.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const inputs={regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e'};
const base=createMapManifest(inputs),nextInputs=structuredClone(inputs);
const root='YD-YJ-03-D02',neighbor='YD-YJ-03-D05',destination='YD-XL-XLC-YX';
nextInputs.spatialIndex.find(t=>t.tile==='0/12').areas=nextInputs.spatialIndex.find(t=>t.tile==='0/12').areas.filter(id=>id!==root);
nextInputs.revision='isolated-incidence-removal';
const next=createMapManifest(nextInputs),sameContent=createMapManifest({...inputs,revision:'same-bytes-new-revision'});
const pin=m=>({world:m.world,sourceRevision:m.sourceRevision,sourceGeometryVersion:m.sourceGeometryVersion,manifestDigest:m.manifestDigest});
const expect=(m,ids=[root,destination])=>{
 const out=new Set(ids);
 for(const id of ids){const row=m.shards.find(s=>s.shardId===id),tiles=new Set(row.tileIds);
  for(const s of m.shards)if(s.tileIds.some(t=>tiles.has(t)))out.add(s.shardId);
  for(const seam of m.seams.filter(s=>s.districtIds.includes(id)))for(const h of seam.districtIds)out.add(h);
 }
 return [...out].sort();
};
async function setup(run) {
 let current=base,allow=true,denied=null,hold=null,release=null,onEntered=null,records=[],pinReads=0;
 // null is national authorization by fixture, not a private user grant.
 const auth=(request,scope)=>allow&&(denied===null||scope.districtId!==denied);
 const handlers=new Map([[base,createShadowMapHttpHandler(base,{authorize:auth})],[next,createShadowMapHttpHandler(next,{authorize:auth})],[sameContent,createShadowMapHttpHandler(sameContent,{authorize:auth})]]);
 const module=fs.readFileSync(new URL('./xl-map-02-a-shard-client.mjs',import.meta.url));
 const page='<!doctype html><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><label for="district">原区</label><select id="district"><option>'+root+'</option><option>'+neighbor+'</option></select><label for="destination">目的地区</label><select id="destination"><option>'+destination+'</option></select><button id="load">按需读取</button><button id="clear">清除</button><div id="status"></div><ul id="rows"></ul><script type="module">import {bindPinnedShardSelection} from "/client.mjs";const $=id=>document.getElementById(id);window.client=bindPinnedShardSelection({district:$("district"),destination:$("destination"),load:$("load"),clearButton:$("clear"),status:$("status"),rows:$("rows"),readCurrentPin:async()=>await (await fetch("/pin",{cache:"no-store"})).json()}).client;</script>';
 const server=http.createServer(async(req,res)=>{
   const url=new URL(req.url,'http://127.0.0.1');
   if(url.pathname==='/'){res.setHeader('content-type','text/html; charset=utf-8');res.end(page);return}
   if(url.pathname==='/client.mjs'){res.setHeader('content-type','text/javascript; charset=utf-8');res.end(module);return}
   if(url.pathname==='/pin'){pinReads++;res.setHeader('content-type','application/json');res.setHeader('cache-control','no-store');res.end(JSON.stringify(pin(current)));return}
   if(!url.pathname.startsWith('/shadow-map/')){res.writeHead(404);res.end();return}
   if(hold&&url.pathname.endsWith('/shard')){onEntered();await hold}
   const r=await handlers.get(current)(new Request(url,{method:req.method,headers:req.headers}));
   const body=r.body?Buffer.from(await r.arrayBuffer()):Buffer.alloc(0);
   records.push({path:url.pathname,revision:url.searchParams.get('revision'),id:url.searchParams.get('shardId'),status:r.status,bytes:body.length,conditional:!!req.headers['if-none-match']});
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(body);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const api={origin,readCurrentPin:()=>pin(current),records,pinReads:()=>pinReads,reset:()=>{records.length=0;pinReads=0},switchTo:m=>{current=m},deny:id=>{denied=id},permit:enabled=>{allow=enabled},
   delay:()=>{hold=new Promise(r=>release=r);return new Promise(r=>onEntered=r)},release:()=>{const r=release;hold=null;r?.()}};
 try{await run(api)}finally{api.release();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
test('actual loopback exact version, local+destination dependencies, conditional revalidation and revoked cache',async()=>await setup(async api=>{
 const client=createPinnedShardClient({fetcher:(path,opts)=>fetch(api.origin+path,opts),readCurrentPin:api.readCurrentPin});
 const first=await client.select({districtId:root,destinationDistrictId:destination});
 assert.deepEqual(first.dependencyDistrictIds,expect(base));assert.ok(first.dependencyDistrictIds.length<296);
 assert.equal(first.navRevision,null);assert.equal(first.navigationCompatibility,null);
 assert.deepEqual(first.shards.map(s=>s.digest),expect(base).map(id=>base.shards.find(s=>s.shardId===id).digest));
 assert.ok(api.records.every(r=>r.status===200&&!r.conditional));
 const cold=api.records.reduce((s,r)=>s+r.bytes,0);assert.ok(cold>0);
 api.reset();assert.deepEqual(await client.select({districtId:root,destinationDistrictId:destination}),first);
 assert.ok(api.records.every(r=>r.status===304&&r.conditional&&r.bytes===0));
 assert.equal(api.records.length,first.shards.length+1);
 api.deny(neighbor);api.reset();await assert.rejects(client.select({districtId:root,destinationDistrictId:destination}),/403/);
 assert.equal(client.readSelection(),null);assert.equal(client.stats().entries,0);assert.ok(api.records.some(r=>r.status===403&&r.id===neighbor));
 api.deny(null);api.switchTo(next);api.reset();const second=await client.select({districtId:root,destinationDistrictId:destination});
 assert.deepEqual(second.dependencyDistrictIds,expect(next));assert.equal(second.pin.manifestDigest,next.manifestDigest);
 assert.ok(api.records.every(r=>r.status===200&&!r.conditional&&r.revision===next.sourceRevision));
 assert.notEqual(first.pin.manifestDigest,second.pin.manifestDigest);
 const surviving=second.shards.find(s=>s.districtId===destination);assert.equal(surviving.digest,first.shards.find(s=>s.districtId===destination).digest);
 api.switchTo(base);api.reset();const entered=api.delay();const inFlight=client.select({districtId:root,destinationDistrictId:destination});
 await entered;api.switchTo(next);api.release();await assert.rejects(inFlight,/Source version changed/);assert.equal(client.readSelection(),null);assert.equal(client.stats().entries,0);
 api.switchTo(base);await client.select({districtId:root,destinationDistrictId:destination});api.switchTo(sameContent);api.reset();
 const identical=await client.select({districtId:root,destinationDistrictId:destination});assert.equal(identical.pin.manifestDigest,base.manifestDigest);assert.equal(identical.pin.sourceRevision,sameContent.sourceRevision);
 assert.ok(api.records.every(r=>r.status===200&&!r.conditional&&r.revision===sameContent.sourceRevision));
 console.log(JSON.stringify({coldBytes:cold,initialDependencies:first.shards.length,nextDependencies:second.shards.length,conditionalBytes:0,actualPin:second.pin.manifestDigest}));
}));
test('Chromium candidate client clears old rendered shard scope and authorization at 390/320',async t=>await setup(async api=>{
 const require=createRequire(import.meta.url),{chromium}=require('playwright');
 const executablePath=process.env.CHROMIUM_PATH??chromium.executablePath();
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
 try {
  for(const width of [390,320]){
   api.switchTo(base);api.permit(true);api.deny(null);api.reset();
   const context=await browser.newContext({viewport:{width,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   const p=await context.newPage();await p.goto(api.origin);await p.waitForFunction(()=>!!window.client);
   await p.locator('#load').tap();await p.waitForFunction(()=>!!document.querySelector('#status').textContent);assert.match(await p.locator('#status').textContent(),/导航未知/);
   assert.deepEqual(await p.locator('#rows li').allTextContents(),expect(base));
   api.reset();await p.locator('#load').tap();await p.waitForFunction(()=>!!document.querySelector('#status').textContent);assert.match(await p.locator('#status').textContent(),/导航未知/);
   assert.ok(api.records.every(r=>r.status===304&&r.bytes===0));assert.equal(api.records.length,expect(base).length+1);assert.equal(api.pinReads(),api.records.length+2);
   api.switchTo(next);api.reset();await p.locator('#load').tap();await p.waitForFunction(()=>!!document.querySelector('#status').textContent);assert.match(await p.locator('#status').textContent(),/isolated-incidence-removal/);
   assert.deepEqual(await p.locator('#rows li').allTextContents(),expect(next));assert.ok(api.records.every(r=>r.status===200&&!r.conditional));
   api.permit(false);await p.locator('#load').tap();await p.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('拒绝'));
   assert.equal(await p.locator('#rows li').count(),0);assert.equal(await p.evaluate(()=>client.stats().entries),0);
   await p.locator('#clear').tap();assert.equal(await p.locator('#status').textContent(),'');
   api.permit(true);await p.locator('#load').tap();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('导航未知'));
   await p.locator('#district').selectOption(neighbor);assert.equal(await p.locator('#rows li').count(),0);assert.equal(await p.evaluate(()=>client.stats().entries),0);
   await context.close();
  }
 }finally{await browser.close()}
}));

test('tampered lightweight reverse incidence cannot omit a real holder despite unchanged manifest digest',async()=>await setup(async api=>{
 const client=createPinnedShardClient({readCurrentPin:api.readCurrentPin,fetcher:async(path,opts)=>{
  const response=await fetch(api.origin+path,opts);
  if(!path.startsWith('/shadow-map/manifest'))return response;
  const altered=await response.json();
  const other=altered.shards.find(s=>s.shardId===neighbor);
  assert.ok(other.tileDependencies.includes('0/12'));
  other.tileDependencies=other.tileDependencies.filter(t=>t!=='0/12');
  return new Response(JSON.stringify(altered),{status:200,headers:response.headers});
 }});
 await assert.rejects(client.select({districtId:root,destinationDistrictId:destination}),/source (tile dependency|shard)/i);
 assert.equal(client.readSelection(),null);assert.equal(client.stats().entries,0);
}));


test('bounded conditional cache rejects an unbound304 and clearing in-flight scope cannot publish old data',async()=>await setup(async api=>{
 let forge=false;
 const client=createPinnedShardClient({maxEntries:2,maxBytes:260000,readCurrentPin:api.readCurrentPin,fetcher:async(path,opts)=>{
  const r=await fetch(api.origin+path,opts);
  if(forge&&path.startsWith('/shadow-map/manifest'))return new Response(null,{status:304,headers:r.headers});
  return r;
 }});
 await client.select({districtId:root,destinationDistrictId:destination});
 assert.ok(client.stats().entries<=2&&client.stats().bytes<=260000);
 forge=true;await assert.rejects(client.select({districtId:root,destinationDistrictId:destination}),/Unbound conditional/);
 assert.equal(client.readSelection(),null);assert.equal(client.stats().entries,0);
 forge=false;const entered=api.delay(),pending=client.select({districtId:root,destinationDistrictId:destination});
 await entered;client.clear();api.release();await assert.rejects(pending);assert.equal(client.readSelection(),null);assert.equal(client.stats().entries,0);
}));


test('every national district selects its verified exact local administrative dependencies through the real HTTP client',async()=>await setup(async api=>{
 const client=createPinnedShardClient({readCurrentPin:api.readCurrentPin,fetcher:(path,opts)=>fetch(api.origin+path,opts)});
 let dependencies=0,peak=0,visited=new Set();
 for(const row of base.shards){
   const selected=await client.select({districtId:row.shardId});
   assert.deepEqual(selected.dependencyDistrictIds,expect(base,[row.shardId]));
   assert.equal(selected.destinationDistrictId,null);
   assert.ok(selected.shards.some(s=>s.districtId===row.shardId&&s.digest===row.digest));
   visited.add(row.shardId);dependencies+=selected.dependencyDistrictIds.length;peak=Math.max(peak,client.stats().bytes);
   assert.ok(client.stats().entries<=24&&client.stats().bytes<=4*1024*1024);
 }
 assert.equal(visited.size,296);
 assert.equal(api.records.length,dependencies+296);
 assert.ok(api.records.every(r=>r.status===200||r.status===304));
 console.log(JSON.stringify({nationalDistricts:visited.size,dependencyReads:dependencies,indexReads:296,actualRequests:api.records.length,conditional:api.records.filter(r=>r.status===304).length,coldBodyBytes:api.records.reduce((s,r)=>s+r.bytes,0),peakCacheBytes:peak}));
}));

test('owner supplied access epoch change during a held shard invalidates even an otherwise identical current pin',async()=>await setup(async api=>{
 let epoch=1;
 const client=createPinnedShardClient({readCurrentPin:api.readCurrentPin,readAccessEpoch:()=>epoch,fetcher:(path,opts)=>fetch(api.origin+path,opts)});
 await client.select({districtId:root,destinationDistrictId:destination});
 const entered=api.delay(),pending=client.select({districtId:root,destinationDistrictId:destination});
 await entered;epoch++;api.release();await assert.rejects(pending,/Owner access changed/);assert.equal(client.readSelection(),null);assert.equal(client.stats().entries,0);
 api.reset();await client.select({districtId:root,destinationDistrictId:destination});assert.ok(api.records.every(r=>r.status===200&&!r.conditional));
}));
