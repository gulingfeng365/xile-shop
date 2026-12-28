import test from 'node:test';import {createServer} from 'node:http';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {blockCoords} from '../../site/city2d-grid.js';import {region,simulate,width,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';import {collectResidentialSurveyRecords} from './xl-map-02-c-national-source.mjs';import {deriveNewHousingTemplates} from './xl-map-02-c-new-housing.mjs';import {reviewDeficientAlternativeBuilding} from './xl-map-02-c-deficient-alternatives.mjs';import {createDeficientDemoIndex,createDeficientDemoHandler} from './xl-map-02-c-deficient-demo.mjs';
import {pinRectilinearResidentialReview,reviewRectilinearResidentialExtension,withdrawRectilinearResidentialReview} from './xl-map-02-c-rectilinear-owner-review.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url))),regions=read('regions.json'),revision='df9f7d64ef055fa51ee71226381734b749f8b79e';
const map=expand(region(simulate(0)),0,()=>{}),library=deriveNewHousingTemplates(map,collectResidentialSurveyRecords(map,regions,[]).records);
function actual(id){const c=blockCoords(Math.floor(Number(id.slice(5))/4)),tile=map.at(c.i*width+420,originY(c.j)+220);return reviewResidentialLot(tile.lots.find(l=>l.plotId===id));}
const subtract=(a,b)=>{const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),r=Math.min(a[0]+a[2],b[0]+b[2]),h=Math.min(a[1]+a[3],b[1]+b[3]);if(r<=x||h<=y)return [a];return [[a[0],a[1],x-a[0],a[3]],[r,a[1],a[0]+a[2]-r,a[3]],[x,a[1],r-x,y-a[1]],[x,h,r-x,a[1]+a[3]-h]].filter(r=>r[2]>0&&r[3]>0);};
function receipts(q){
 const same={requestDigest:q.requestDigest,componentDigest:q.componentDigest,mappingDigest:q.mappingDigest,reviewMode:q.reviewMode,mapRevision:q.mapRevision,manifestDigest:q.manifestDigest,sourceGeometryVersion:q.sourceGeometryVersion,rightsRevision:q.rightsRevision,roadRevision:q.roadRevision,topologyRevision:q.topologyRevision,candidateOnly:true,formalWriteAuthorized:false};
 const added=q.components.flatMap(c=>subtract(c,q.originalRect)),parcels=[{lotId:q.buildingId,rectWorld:q.originalRect,operation:'existing-preserve',candidateRightsCleared:true,conflictingRights:false,receiptId:'isolated-preserve'}].concat(added.map((r,i)=>({lotId:'isolated-component-'+i,rectWorld:r,operation:'approved-extension',candidateRightsCleared:true,conflictingRights:false,receiptId:'isolated-component-receipt-'+i})));
 return {readTopologyReview:()=>({...same,scope:'candidate-rectilinear-topology-review-v1',componentUnionConnected:true,originalFootprintPreserved:true,originalDoorPreserved:true,requiredRoomAndCoreSpacesRetained:true,oldAddressMappingVerified:true,receiptId:'isolated-topology',actualConstructionApproved:false}),
 readParcelRights:()=>({...same,scope:'candidate-rectilinear-parcel-rights-review-v1',parcels,actualRightsGranted:false}),
 readComponentRoadGeometry:()=>({...same,scope:'candidate-rectilinear-road-geometry-review-v1',originalMarker:q.originalMarker,originalDoorPreserved:true,geometryCoverageComplete:true,connectedWalkAccess:true,vehicleEmergencyReviewed:true,blockingRects:[],receiptId:'isolated-road',actualConstructionApproved:false})};
}
test('actual sole observed-clear rectilinear candidate requires new exact A/B/parcel/topology owner review; isolated matching fixture only',async t=>{
 let A,AM,B;try{[A,AM,B]=await Promise.all([import('./xl-map-02-a-boundary.mjs'),import('./xl-map-02-a-manifest.mjs'),import('./xl-map-02-b-access.mjs')]);}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'){t.skip('exact source owners not composed');return;}throw e;}
 const manifest=AM.createMapManifest({regions,boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision}),locator=A.createCandidateBoundaryLocator(manifest),options={boundaryLocator:locator,localDoorAccess:B.localDoorAccess};
 const r=reviewDeficientAlternativeBuilding(map,actual('road-1529179957'),library,options),frame={requestId:'isolated-review-no-live-approval',reviewMode:'isolated-fixture',mapRevision:revision,manifestDigest:manifest.manifestDigest,sourceGeometryVersion:manifest.sourceGeometryVersion,rightsRevision:'isolated-rights-pin',roadRevision:'isolated-road-pin',topologyRevision:'isolated-topology-pin',districtId:'YD-FY-05-D01'};
 assert.equal(r.chosen.observedConflict,false);assert.equal(r.actualLandRights,null);
 const q=pinRectilinearResidentialReview(r,frame);assert.ok(q);assert.equal(q.components.length,5);assert.equal(q.oldAddressCount,8);assert.ok(!JSON.stringify(q).includes('#10'));assert.equal(q.actualLandRights,null);
 const unavailable=await reviewRectilinearResidentialExtension(q,{checkRectangle:x=>locator.checkRectangle(x)});assert.equal(unavailable.status,'blocked');assert.equal(unavailable.reason,'rectilinear-original-owners-required');
 const owner=receipts(q),review=await reviewRectilinearResidentialExtension(q,{...owner,checkRectangle:x=>locator.checkRectangle(x)});assert.equal(review.status,'candidate-rectilinear-review-complete-only',review.reason);assert.equal(review.reviewMode,'isolated-fixture');assert.equal(review.actualOwnership,null);assert.equal(review.constructionEligible,false);
 const withdrawn=withdrawRectilinearResidentialReview(q,review,{expectedReviewDigest:review.reviewDigest});assert.equal(withdrawn.rollbackReferenceOnly,true);assert.equal(withdrawn.placement,null);assert.deepEqual(withdrawn.originalMarker,q.originalMarker);
 // R857 rules 7/7.1: display calendar never enters candidate authority or
 // resets a lease/owner state; same source/request pins deterministic.
 const a=pinRectilinearResidentialReview(r,{...frame,displayDate:'1999-01-01'}),b=pinRectilinearResidentialReview(r,{...frame,displayDate:'2009-01-01'});
 assert.equal(a.requestDigest,b.requestDigest);assert.equal((await reviewRectilinearResidentialExtension(a,{...owner,checkRectangle:x=>locator.checkRectangle(x)})).reviewDigest,review.reviewDigest);
 const fail=(reader,change)=>reviewRectilinearResidentialExtension(q,{...owner,checkRectangle:x=>locator.checkRectangle(x),[reader]:()=>change(structuredClone(owner[reader]()))});
 assert.equal((await fail('readTopologyReview',x=>({...x,componentDigest:'wrong'}))).status,'blocked');
 assert.equal((await fail('readTopologyReview',x=>({...x,actualConstructionApproved:true}))).status,'blocked');
 assert.equal((await fail('readParcelRights',x=>({...x,parcels:x.parcels.slice(0,-1)}))).status,'blocked');
 assert.equal((await fail('readParcelRights',x=>({...x,actualRightsGranted:true}))).status,'blocked');
 assert.equal((await fail('readComponentRoadGeometry',x=>({...x,blockingRects:[[0,0,1,1]]}))).status,'blocked');
 assert.equal((await fail('readComponentRoadGeometry',x=>({...x,roadRevision:'stale'}))).status,'blocked');
 assert.equal((await reviewRectilinearResidentialExtension(q,{...owner,checkRectangle:()=>({strictContainmentVerified:false})})).status,'blocked');
 const conflicting=reviewDeficientAlternativeBuilding(map,actual('road-964293701'),library,options);assert.equal(pinRectilinearResidentialReview(conflicting,frame),null);
 console.log({actualSource:r.door,originalMarker:q.originalMarker,components:q.components.length,oldAddresses:q.oldAddressCount,actualNoOwner:unavailable.reason,isolatedFixtureReview:review.status,actualRights:null,withdrawalReferenceOnly:true,calendarInvariant:true,formalWrites:0});
});
test('actual Chromium rectilinear witness no owner stays blocked; explicit isolated fixture review/withdraw only',async t=>{
 let A,AM,B;try{[A,AM,B]=await Promise.all([import('./xl-map-02-a-boundary.mjs'),import('./xl-map-02-a-manifest.mjs'),import('./xl-map-02-b-access.mjs')]);}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND'){t.skip('exact source owners not composed');return;}throw e;}
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url);let chromium;try{({chromium}=require('playwright'));}catch{t.skip('Playwright unavailable');return;}
 const {existsSync}=await import('node:fs'),executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();if(!existsSync(executablePath)){t.skip('Chromium unavailable');return;}
 const district='YD-FY-05-D01',building='road-1529179957',review=actual(building),manifest=AM.createMapManifest({regions,boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision}),locator=A.createCandidateBoundaryLocator(manifest),index=createDeficientDemoIndex({map,regions,records:[{district,review}],library,revision,options:{boundaryLocator:locator,localDoorAccess:B.localDoorAccess}});
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});t.after(()=>browser.close());
 const BObservation=process.env.XL_MAP_C_B_OBSERVATION?JSON.parse(readFileSync(process.env.XL_MAP_C_B_OBSERVATION)):null;
 for(const fixture of [false,true,...(BObservation?['B-original-observation']:[])]){
  const frame=fixture==='B-original-observation'?BObservation.request:fixture?{requestId:'isolated-browser-topology-demo',reviewMode:'isolated-fixture',mapRevision:revision,manifestDigest:manifest.manifestDigest,sourceGeometryVersion:manifest.sourceGeometryVersion,rightsRevision:'isolated-rights',roadRevision:'isolated-road',topologyRevision:'isolated-topology',districtId:district}:null;
  const readers=fixture==='B-original-observation'?{readComponentRoadGeometry:q=>{assert.equal(q.requestDigest,BObservation.request.requestDigest);return BObservation.receipt;}}:fixture?{checkRectangle:x=>locator.checkRectangle(x),readTopologyReview:q=>receipts(q).readTopologyReview(),readParcelRights:q=>receipts(q).readParcelRights(),readComponentRoadGeometry:q=>receipts(q).readComponentRoadGeometry()}:{};
  const handler=createDeficientDemoHandler({revision,index,authorize:r=>({allowed:r.headers.get('x-scope')==='candidate',scope:'candidate'}),clientSource:readFileSync(new URL('./xl-map-02-c-deficient-demo-client.mjs',import.meta.url),'utf8'),rectilinearOwnerFrame:frame,rectilinearOwnerReaders:readers,secret:Buffer.alloc(32,19)});
  const server=createServer(async(req,res)=>{try{let body='';for await(const c of req)body+=c;const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'?{}:{body})}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());}catch{res.writeHead(500);res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  try{for(const viewport of [{width:1100,height:850},{width:390,height:700}]){const page=await browser.newPage({viewport,extraHTTPHeaders:{'x-scope':'candidate'}}),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));try{
   const click=async(id,txt)=>{await page.locator('#'+id).click();await page.waitForFunction(v=>document.querySelector('#status').textContent.includes(v),txt);};
   await page.goto(origin+'/xl-map-02-c-deficient-demo');await page.locator('#district').fill(district);await click('load','公开不足层原楼栋');await page.locator('#building').selectOption(building);await click('open','保持原四房号');await click('alternative','观察未见冲突');await page.waitForFunction(()=>document.querySelector('#svg').naturalWidth>0);
   await click('componentReview',fixture==='B-original-observation'?'独立B跨图块人行冲突 54/747':fixture?'隔离合成owner证据':'正交候选复核拒绝：rectilinear-original-owner-frame-unavailable');
   if(fixture===true)await click('componentWithdraw','已撤回正交候选复核');
   assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   console.log({realBrowser:true,viewport,actualSource:building,ownerFixture:fixture,actualOwnerAvailable:false,reviewBlocked:fixture!==true,withdrawnFixture:fixture===true,formalWrites:0});
  }finally{await page.close();}}}finally{await new Promise(r=>{server.closeAllConnections();server.close(r);});}
 }
});
