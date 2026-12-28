import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createServer} from 'node:http';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';
import {buildRuralCandidateHouse,routeRuralCandidateHouse,ruralCandidateCursor,surveyRuralCandidateHouses,readRuralCandidateFloorSvg} from './xl-map-02-c-rural-journey.mjs';
import {createRuralDemoIndex,createRuralDemoHandler} from './xl-map-02-c-rural-demo.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url))),base='/xl-map-02-c-rural-demo';
const map=expand(region(simulate(0)),0,()=>{}),records=collectResidentialSurveyRecords(map,regions,[]).records.filter(r=>r.review.kind==='rural');
const witness=records.find(r=>r.review.door==='road-203880457');
test('national existing rural source 296 districts, exact original house address, connected native bedroom/bed and same door',()=>{
 const s=surveyRuralCandidateHouses(map,regions,records,ruralDistrictShards);assert.equal(s.districts.length,296);
 const stats=s.districts.reduce((a,r)=>{for(const k of ['sourceRuralHouses','sourceRuralFloors','localGeometryFloors','unknownFloors','sourceBedStops','reachableBedStopsFromOriginalDoor','sourceBedroomStops','unknownHouseGraphs','linkedAdjacentFloors','lazyShardCandidateHomes'])a[k]=(a[k]??0)+(r[k]??0);return a;},{});
 assert.deepEqual(stats,{sourceRuralHouses:491,sourceRuralFloors:544,localGeometryFloors:514,unknownFloors:30,sourceBedStops:980,reachableBedStopsFromOriginalDoor:980,sourceBedroomStops:628,unknownHouseGraphs:15,linkedAdjacentFloors:38,lazyShardCandidateHomes:43106});
 const g=s.witness.graph;assert.equal(g.door,witness.review.door);assert.equal(g.oldWholeHouseKey,g.door+'#101');assert.equal(g.mayEnter,false);
 const a=g.nodes.find(n=>n.kind==='original-outdoor-marker'),b=g.nodes.find(n=>n.floor===2&&n.kind==='bed'),r=routeRuralCandidateHouse(g,{from:a.id,to:b.id});
 assert.ok(r.steps.some(e=>e.kind==='candidate-original-rural-adjacent-floor'));assert.equal(ruralCandidateCursor(g,r,r.steps.length).current.id,b.id);
 const back=routeRuralCandidateHouse(g,{from:b.id,to:a.id});assert.deepEqual(ruralCandidateCursor(g,back,back.steps.length).current.point,g.originalDoorPoint);
 assert.equal(routeRuralCandidateHouse(g,{from:a.id,to:'another-house'}).status,'blocked');assert.equal(ruralCandidateCursor(g,r,999).status,'blocked');const tampered=structuredClone(g);tampered.nodes[0].point[0]++;assert.equal(ruralCandidateCursor(tampered,r,0).status,'blocked');
 assert.match(readRuralCandidateFloorSvg(map,witness.review,g,2),/<polygon/);
 console.log({stats,witness:{district:witness.district,door:g.door,originalMarker:g.originalDoorPoint,routeSteps:r.steps.length,returnSteps:back.steps.length},actualCapacity:null});
});
test('real loopback and Chromium rural original whole-house two floors, cached selected layer and receipt refresh',async t=>{
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url);let chromium;try{({chromium}=require('playwright'));}catch{t.skip('Playwright unavailable');return;}
 const {existsSync}=await import('node:fs'),executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();if(!existsSync(executablePath)){t.skip('Chromium unavailable');return;}
 let registryDigest='isolated-registry-one',svgReads=0;
 const index=createRuralDemoIndex({map,records,regions,revision,readRegistryDistrict:(d,v)=>({district:d,revision:v,registryDigest,rows:records.filter(r=>r.district===d).map(r=>({id:r.review.door}))})});
 const readSvg=index.readSvg;index.readSvg=(...a)=>{svgReads++;return readSvg(...a);};
 const handler=createRuralDemoHandler({revision,index,authorize:r=>({allowed:['scope-a','scope-b'].includes(r.headers.get('x-scope')),scope:r.headers.get('x-scope')}),clientSource:readFileSync(new URL('./xl-map-02-c-rural-demo-client.mjs',import.meta.url),'utf8'),secret:Buffer.alloc(32,5)});
 const server=createServer(async(req,res)=>{try{let body='';for await(const c of req)body+=c;const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'?{}:{body})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());}catch{res.writeHead(500);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.closeAllConnections();server.close(r)}));
 const origin='http://127.0.0.1:'+server.address().port,district=witness.district,house=witness.review.door;
 const send=(p,b,scope='scope-a')=>fetch(origin+base+p,{method:'POST',headers:{'content-type':'application/json','x-scope':scope},body:JSON.stringify({revision,district,house,...b})});
 const publicRead=await (await fetch(origin+base+'/district?revision='+revision+'&district='+district)).text();assert.ok(!publicRead.includes('#101')&&!publicRead.includes('bed'));
 assert.equal((await send('/house',{},'unknown')).status,403);
 const g=await (await send('/house',{})).json(),p={sourcePin:g.sourcePin,graphDigest:g.graphDigest};
 assert.equal(g.oldWholeHouseKey,house+'#101');assert.deepEqual(g.floors,[1,2]);
 const cold=await (await send('/floor',{...p,floor:2,showSvg:true})).text(),a=JSON.parse(cold),warm=await (await send('/floor',{...p,floor:2,showSvg:true,ifAssetDigest:a.assetDigest})).text();
 assert.equal(JSON.parse(warm).notModified,true);assert.equal(svgReads,1);assert.ok(warm.length<cold.length);
 const selected=a.stops.find(s=>s.kind==='bed'),r=await (await send('/route',{...p,target:selected.selector})).json();
 assert.equal((await send('/resume',{...p,receipt:r.receipt},'scope-b')).status,409);
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});t.after(()=>browser.close());
 for(const viewport of [{width:1100,height:850},{width:390,height:700}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:{'x-scope':'scope-a'}}),errs=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errs.push(e.message));try{
   const click=async(id,txt)=>{await page.locator('#'+id).click();await page.waitForFunction(v=>document.querySelector('#status').textContent.includes(v),txt);};
   await page.goto(origin+base);await page.locator('#district').fill(district);await click('load','公开原屋来源');await page.locator('#house').selectOption(house);await click('open','整屋旧址 '+house+'#101');
   await page.locator('#floor').selectOption('2');await page.waitForFunction(()=>document.querySelector('#stop').options.length>1);await click('preview','仅原屋候选平面');
   const bed=await page.locator('#stop option').evaluateAll(x=>x.find(o=>o.textContent.includes('单人床位')).value);await page.locator('#stop').selectOption(bed);await click('route','步 0');
   await click('advance','步 1');await click('advance','步 2');await page.reload();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('步 2'));
   for(let i=3;i<=10;i++){if((await page.locator('#status').textContent()).includes('完成'))break;await click('advance','步 '+i);}
   assert.match(await page.locator('#status').textContent(),/单人床位.*2层.*完成/);assert.equal(await page.locator('#marker').isVisible(),true);
   await click('outside','步 0');for(let i=1;i<=10;i++){if((await page.locator('#status').textContent()).includes('完成'))break;await click('advance','步 '+i);}
   assert.match(await page.locator('#status').textContent(),/原户外门.*0层.*完成/);assert.deepEqual(errs,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   console.log({realBrowser:true,viewport,district,house,wholeOldKey:house+'#101',twoFloorBedReturn:true,formalWrites:0});
  }finally{await page.close();}
 }
 registryDigest='isolated-registry-two';const g2=await (await send('/house',{})).json();assert.notEqual(g2.sourcePin,p.sourcePin);assert.equal((await send('/resume',{sourcePin:g2.sourcePin,graphDigest:g2.graphDigest,receipt:r.receipt})).status,409);
 console.log({cachedSvgBytes:Buffer.byteLength(warm),coldSvgBytes:Buffer.byteLength(cold),metrics:handler.metrics()});
});
test('optional precise A source registry rural directory readback all districts, no private old household address',async t=>{
 let A,AM,RS;try{[A,AM,RS]=await Promise.all([import('./xl-map-02-a-public-registry.mjs'),import('./xl-map-02-a-manifest.mjs'),import('./xl-map-02-a-registry-sources.mjs')]);}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'){t.skip('A source registry owner branch not composed');return;}throw e;}
 const {publicResidentialBuildingDirectory}=await import('./xl-map-02-c-public-directory.mjs'),{createARegistryDistrictReader}=await import('./xl-map-02-c-candidate-demo.mjs');
 const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url))),manifest=AM.createMapManifest({regions,boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision});
 const directory=publicResidentialBuildingDirectory(map,records),catalogue=RS.adaptResidentialPublicDirectory(directory,{sourceCommit:'35d8df849aa9e5d4eca0a63fc3028f28e087be0f',sourceRevision:revision});
 const registry=A.createPublicMapRegistry({manifest,catalogues:[catalogue],verifyCatalogue:c=>c===catalogue}),index=createRuralDemoIndex({map,records,regions,revision,readRegistryDistrict:createARegistryDistrictReader(registry)});
 let n=0;for(const d of regions.filter(r=>r.tier==='district')){const r=await index.readDistrict(d.id);assert.ok(r);n+=r.rows.length;assert.ok(r.rows.every(x=>Object.keys(x).join(',')==='id,sourceRural'&&!x.id.includes('#')));}
 assert.equal(n,491);console.log({actualPublicRegistry:registry.pin().registryDigest,districts:296,actualOriginalRuralPublicIds:n,privateRoomKeys:0});
});
