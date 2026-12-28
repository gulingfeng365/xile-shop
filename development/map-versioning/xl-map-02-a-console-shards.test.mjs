import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {manifest,base} from './xl-map-02-a-object-delta-fixture.mjs';
import {createMapManifest,createMapManifestReader,planMapChange} from './xl-map-02-a-manifest.mjs';
import {archiveShadowCandidate,restoreShadowCandidate,shadowArchivePin,createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createSpatialReviewSource} from './xl-map-02-a-spatial-review.mjs';
import {createPublicBuildingAreaReview} from './xl-map-02-a-building-area-review.mjs';
import {resolvePinnedShardDependencies} from './xl-map-02-a-shard-client.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const fixture=process.env.XL_MAP_A_CONSOLE_SHARD_FIXTURE?JSON.parse(process.env.XL_MAP_A_CONSOLE_SHARD_FIXTURE):null;
const read=p=>JSON.parse(fs.readFileSync(new URL('../../design/world/'+p,import.meta.url)));
const root='YD-XL-XLC-YX',destination='YD-YJ-03-D02',school='road-964043736';
const pinFor=m=>({world:m.world,sourceRevision:m.sourceRevision,sourceGeometryVersion:m.sourceGeometryVersion,manifestDigest:m.manifestDigest});
const queryFor=m=>({world:m.world,revision:m.sourceRevision,manifestDigest:m.manifestDigest});
test('actual A console: original area/spatial, historical shard archive switch, exact scoped conditional GET and revoked source',{skip:!fixture},async t=>{
 const require=createRequire(import.meta.url),{chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??chromium.executablePath();
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 assert.equal(fixture.archiveDigest,'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772');
 const original=openPublicRegistryArchive({directory:fixture.directory,expectedArchiveDigest:fixture.archiveDigest}),originalPin=original.pin();
 const inputs={regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:'isolated-incidence-removal'};
 const tile=inputs.spatialIndex.find(t=>t.tile==='0/12');tile.areas=tile.areas.filter(id=>id!==destination);
 const candidate=createMapManifest(inputs);
 const expectedBase={sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest};
 const plan=planMapChange(manifest,candidate,{expectedBase,declaredDistricts:[destination]});
 const serialized=archiveShadowCandidate({base:manifest,candidate,plan,expectedBase,requestId:'actual-console-scope'});
 const restored=restoreShadowCandidate(serialized,{base:manifest,expectedBase,expectedArchiveDigest:shadowArchivePin(serialized)});
 assert.equal(restored.receipt.reusedShardCount,294);assert.equal(restored.receipt.newContentObjects,2);
 const alternative=restored.candidate,adminOnly=createPublicMapRegistry({manifest:alternative}),alternativePin=adminOnly.pin();
 const manifests=new Map([['original',manifest],['isolated-archive',alternative]]),registries=new Map([['original',original],['isolated-archive',adminOnly]]);
 const readers=new Map([...manifests].map(([k,m])=>[k,createMapManifestReader(m)]));
 const records=[];let sourceAllowed=true,webAllowed=true,mapAllowed=true;
 const maps=new Map([...manifests].map(([k,m])=>[k,createShadowMapHttpHandler(m,{authorize:()=>mapAllowed})]));
 const registryHandlers=new Map([...registries].map(([k,r])=>[k,createPublicRegistryHttpHandler(r,{authorize:()=>true})]));
 const index=readers.get('original').readMapManifest(queryFor(manifest)),nextIndex=readers.get('isolated-archive').readMapManifest(queryFor(alternative));
 const expected=await resolvePinnedShardDependencies(index,pinFor(manifest),{districtId:root,destinationDistrictId:destination});
 const after=await resolvePinnedShardDependencies(nextIndex,pinFor(alternative),{districtId:root,destinationDistrictId:destination});
 const spatial=createSpatialReviewSource({readRegistry:s=>registries.get(s.version),readMapManifest:q=>[...readers.values()].map(r=>r.readMapManifest(q)).find(Boolean),readMapShard:q=>[...readers.values()].map(r=>r.readMapShard(q)).find(Boolean),authorize:()=>true});
 const area=createPublicBuildingAreaReview({manifest,readRegistry:s=>s.version==='original'?original:null,authorize:()=>true,readOwnerBuilding:()=>[],verifyOwnerBuilding:()=>false,readOwnerFloor:()=>null,verifyOwnerFloor:()=>false});
 const controller=createCandidateConsole({currentVersion:'original',versions:[
   {key:'original',pin:originalPin,baseSnapshotDigest:base.snapshotDigest},{key:'isolated-archive',pin:alternativePin,baseSnapshotDigest:base.snapshotDigest}],
   call:(key,q)=>(q.path.startsWith('/shadow-map/')?maps:registryHandlers).get(key)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
   readMapHttp:async(key,request)=>{
    const r=await maps.get(key)(request),copy=r.clone(),body=copy.body?await copy.arrayBuffer():new ArrayBuffer(0);
    records.push({key,path:new URL(request.url).pathname,id:new URL(request.url).searchParams.get('shardId'),status:r.status,bytes:body.byteLength,conditional:request.headers.has('if-none-match')});
    return r;
   },authorizeOwner:action=>action!=='map-shard-client'||sourceAllowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,spatialReview:spatial,buildingAreaReview:area});
 const web=await startCandidateConsoleWeb({controller,authorize:()=>webAllowed});
 let browser;
 try{
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
  for(const width of [390,320]){
   sourceAllowed=true;webAllowed=true;mapAllowed=true;records.length=0;
   const ctx=await browser.newContext({viewport:{width,height:850},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));await page.goto(web.origin);await page.locator('#token').fill(web.token);
   const done=async id=>{await page.locator('#'+id).tap();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
   await done('connect');await page.locator('#version').selectOption('original');await done('versionSelect');
   await page.locator('#districtFilter').fill(root);await page.locator('#district').selectOption(root);await done('districtSelect');
   await page.locator('#shardDestination').selectOption(destination);await done('shardLoad');
   assert.deepEqual(await page.locator('#shardRows li').allTextContents(),expected.dependencyDistrictIds);
   assert.match(await page.locator('#shardStatus').textContent(),/实际导航未知/);
   assert.ok(records.every(r=>r.key==='original'&&r.status===200&&!r.conditional));
   assert.equal(records.length,expected.dependencyDistrictIds.length+1);
   // Existing area/spatial paths use the same selected version; no alternate
   // measurements or duplicate owner catalogue for the shard client.
   await done('spatialIndex');await page.locator('#spatialKind').selectOption('building');await page.locator('#spatialLimit').fill('10');await done('spatialLoad');
   assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),10);
   await done('areaIndex');await page.locator('#areaBuildingId').fill(school);await done('areaSummary');
   assert.match(await page.locator('#areaSummaryMeta').textContent(),/152.75/);
   assert.equal(await page.locator('#shardRows li').count(),expected.dependencyDistrictIds.length);
   records.length=0;await done('shardLoad');assert.equal(records.length,expected.dependencyDistrictIds.length+1);assert.ok(records.every(r=>r.status===304&&r.bytes===0));
   // Unauthorized arbitrary source shard with valid original digest is never
   // passed through to the original map owner.
   const outside=manifest.shards.find(s=>!expected.dependencyDistrictIds.includes(s.shardId));
   const headers={authorization:'Bearer '+web.token};
   const beforeWrong=records.length;
   const req=(m,s)=>fetch(web.origin+'/shadow-map/shard?'+new URLSearchParams({...queryFor(m),shardId:s.shardId,digest:s.digest}),{headers});
   assert.equal((await req(manifest,outside)).status,422);assert.equal(records.length,beforeWrong);
   assert.equal((await fetch(web.origin+'/api/shard-source-pin')).status,403);
   webAllowed=false;assert.equal((await req(manifest,manifest.shards.find(s=>s.shardId===destination))).status,403);assert.equal(records.length,beforeWrong);
   webAllowed=true;mapAllowed=false;assert.equal((await req(manifest,manifest.shards.find(s=>s.shardId===destination))).status,403);mapAllowed=true;
   assert.equal(records.at(-1).status,403);
   await page.locator('#version').selectOption('isolated-archive');assert.equal(await page.locator('#shardRows li').count(),0);await done('versionSelect');
   assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),0);
   await page.locator('#districtFilter').fill(root);await page.locator('#district').selectOption(root);await done('districtSelect');
   await page.locator('#shardDestination').selectOption(destination);records.length=0;await done('shardLoad');
   assert.deepEqual(await page.locator('#shardRows li').allTextContents(),after.dependencyDistrictIds);
   assert.match(await page.locator('#shardStatus').textContent(),/isolated-incidence-removal/);
   assert.ok(records.every(r=>r.key==='isolated-archive'&&r.status===200&&!r.conditional));
   const old=manifest.shards.find(s=>s.shardId===destination),size=records.length;
   assert.equal((await req(manifest,old)).status,422);assert.equal(records.length,size);
   // Cross-owner original school area provider rejects this map version.
   await page.locator('#areaBuildingId').fill(school);await page.locator('#areaSummary').tap();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('拒绝'));
   sourceAllowed=false;await page.locator('#shardLoad').tap();await page.waitForFunction(()=>document.querySelector('#shardStatus').textContent.includes('拒绝'));
   assert.equal(await page.locator('#shardRows li').count(),0);
   sourceAllowed=true;records.length=0;await done('shardLoad');assert.ok(records.every(r=>r.status===200&&!r.conditional));
   await page.locator('#shardClear').tap();await page.waitForFunction(()=>document.querySelector('#shardRows').children.length===0);
   // Wait for server-side scope clear, not only DOM withdrawal.
   await page.waitForFunction(async()=>!(await fetch('/api/shard-source-pin',{headers:{authorization:'Bearer '+document.querySelector('#token').value}})).ok);
   const afterClear=records.length;
   assert.equal((await req(alternative,alternative.shards.find(s=>s.shardId===destination))).status,422);assert.equal(records.length,afterClear);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(errors,[]);await ctx.close();
  }
  console.log(JSON.stringify({originalArchiveDigest:fixture.archiveDigest,candidateArchiveDigest:shadowArchivePin(serialized),originalShards:expected.dependencyDistrictIds.length,candidateShards:after.dependencyDistrictIds.length,unchangedShards:restored.receipt.reusedShardCount}));
 }finally{await browser?.close();await web.close()}
});
