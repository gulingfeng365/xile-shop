import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {buildSourcePublicRegistry} from './xl-map-02-a-registry-archive-build.mjs';
import {openPublicRegistryArchive,exportPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createSpatialReviewSource} from './xl-map-02-a-spatial-review.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url);
const currentIntegration={release:'R858',revision:'8932b1c4d2c1262f0ced25bbff9442037e2c5046'};
const actualArchive=process.env.XL_MAP_A_SPATIAL_ARCHIVE?JSON.parse(process.env.XL_MAP_A_SPATIAL_ARCHIVE):null;
test('national actual public source spatial index and exact district/geometry/pin/permission through real Chromium',async t=>{
 const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 const {registry:original,manifest}=buildSourcePublicRegistry(),directory=actualArchive?.directory??fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
 let web,browser,allowed=true,denyObjectAfter=false,corrupt=false,registryReads=0,mapReads=0,shardReads=0,objectReads=0;
 try{
   const receipt=actualArchive??exportPublicRegistryArchive({directory,registry:original});
   const archive=openPublicRegistryArchive({directory,expectedArchiveDigest:receipt.archiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
   const pin=archive.pin(),mapReader=createMapManifestReader(manifest);
   const spatial=createSpatialReviewSource({readRegistry:()=>{registryReads++;return {...archive,readObject:q=>{objectReads++;return archive.readObject(q)}}},
    readMapManifest:q=>{mapReads++;return mapReader.readMapManifest(q)},readMapShard:q=>{shardReads++;const p=mapReader.readMapShard(q);
      if(corrupt)p.boundary.coordinates[0][0][0]+=1;return p},
    readIntegrationBaseline:()=>currentIntegration,authorize:s=>allowed&&!(denyObjectAfter&&s.action==='object'&&s.phase==='after-read')});
   const fullScope={version:'original',pin,districtId:null};
   allowed=false;await assert.rejects(spatial.index(fullScope),/permission/);assert.equal(registryReads,0);assert.equal(mapReads,0);
   allowed=true;const index=await spatial.index(fullScope);
   assert.equal(index.districtCount,296);assert.equal(index.cityCount,63);assert.equal(index.stateCount,12);
   assert.equal(index.sourceFrame,'XL-KM-SE-1');assert.equal(index.integrationBaseline.release,'R858');assert.equal(index.pin.revision,manifest.sourceRevision);assert.equal(shardReads,0);
   const bad={...fullScope,pin:{...pin,registryDigest:'f'.repeat(64)}};const beforeMaps=mapReads;await assert.rejects(spatial.index(bad),/Stale/);assert.equal(mapReads,beforeMaps);
   let projectedDistricts=0,districtsWithSourceSample=0;
   for(const d of index.districts){
     const projection=await spatial.readDistrict({...fullScope,districtId:d.districtId},{kind:actualArchive?'building':'development-site',offset:0,limit:1});
     assert.equal(projection.districtId,d.districtId);assert.equal(projection.shardDigest,d.shardDigest);assert.ok(projection.candidateBoundaryM2>0);
     projectedDistricts++;if(projection.features.length)districtsWithSourceSample++;
   }
   assert.equal(projectedDistricts,296);assert.equal(districtsWithSourceSample,actualArchive?296:63);
   const originalId=actualArchive?'road-964043736':original.compareIndex().records.find(r=>r.kind==='development-site').id;
   const kind=actualArchive?'building':'development-site',originalObject=archive.readObject({...pin,kind,id:originalId});assert.ok(originalObject);
   const districtId=originalObject.districtIds[0],scope={...fullScope,districtId};
   const sourcePage=archive.readDistrict({...pin,districtId,kind,offset:0,limit:200});
   let position=sourcePage.records.findIndex(x=>x.id===originalId);
   if(position<0){let next=sourcePage.nextOffset;while(next!==null){const p=archive.readDistrict({...pin,districtId,kind,offset:next,limit:200});const found=p.records.findIndex(x=>x.id===originalId);if(found>=0){position=next+found;break;}next=p.nextOffset}}
   assert.ok(position>=0);
   const offset=Math.floor(position/100)*100;
   const beforeReads=objectReads;allowed=false;await assert.rejects(spatial.readDistrict(scope,{kind,offset,limit:100}),/permission/);assert.equal(objectReads,beforeReads);
   allowed=true;corrupt=true;await assert.rejects(spatial.readDistrict(scope,{kind,offset,limit:100}),/Corrupt/);corrupt=false;
   denyObjectAfter=true;await assert.rejects(spatial.readDistrict(scope,{kind,offset,limit:100}),/permission/);denyObjectAfter=false;
   const projection=await spatial.readDistrict(scope,{kind,offset,limit:100});
   const originalFeature=projection.features.find(x=>x.id===originalId);assert.ok(originalFeature);assert.equal(originalFeature.geometryRevision,originalObject.geometryRevision);
   assert.deepEqual(originalFeature.geometryKm.coordinates,originalObject.geometry.coordinates.map(x=>x/24000));
   assert.ok(Math.abs(originalFeature.sourceRectangleM2-originalObject.geometry.coordinates[2]*originalObject.geometry.coordinates[3]/576)<1e-7);
   assert.equal(originalFeature.formalRights,null);assert.equal(originalFeature.actualCapacity,null);assert.equal(projection.sourceCompleteness,false);
   const roads=archive.readDistrict({...pin,districtId,kind:'road-segment',limit:100});
   const roadDistrict=roads.total?districtId:index.districts.find(d=>archive.readDistrict({...pin,districtId:d.districtId,kind:'road-segment',limit:1}).total>0).districtId;
   const roadPage=await spatial.readDistrict({...fullScope,districtId:roadDistrict},{kind:'road-segment',limit:50});
   const road=roadPage.features.find(r=>r.geometryKm.type==='LineString');assert.ok(road);assert.equal(road.operatingStatus,null);
   const auth=()=>allowed,maps=createShadowMapHttpHandler(manifest,{authorize:auth}),reg=createPublicRegistryHttpHandler(archive,{authorize:auth});
   const controller=createCandidateConsole({currentVersion:'original',versions:[{key:'original',pin,baseSnapshotDigest:'a'.repeat(64)}],
     call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
     authorizeOwner:()=>allowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,spatialReview:spatial});
   web=await startCandidateConsoleWeb({controller,authorize:()=>true});
   browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
   for(const width of [1100,390,320]){
     const page=await browser.newPage({viewport:{width,height:850}});
     const errors=[];page.on('pageerror',e=>errors.push(e.message));
     await page.goto(web.origin);await page.locator('#token').fill(web.token);
     const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
     await done('connect');await done('spatialIndex');assert.match(await page.locator('#spatialIndexSummary').textContent(),/12 州 \/ 63 市 \/ 296 区/);assert.match(await page.locator('#spatialIndexSummary').textContent(),/R858/);
     await page.locator('#districtFilter').fill(districtId);await page.locator('#district').selectOption(districtId);await done('districtSelect');
     await page.locator('#spatialKind').selectOption(kind);await page.locator('#spatialLimit').fill('100');await done('spatialLoad');
     for(let at=0;at<offset;at+=100)await done('spatialNext');
     const node=page.locator('#spatialGraph [data-object-id="'+originalId+'"]');assert.equal(await node.count(),1);
     await node.focus();await page.keyboard.press('Enter');
     const shown=JSON.parse(await page.locator('#spatialObject').textContent());assert.equal(shown.id,originalId);assert.equal(shown.geometryRevision,originalObject.geometryRevision);
     assert.deepEqual(shown.geometryKm.coordinates,originalFeature.geometryKm.coordinates);
     const fullBox=await page.locator('#spatialGraph').getAttribute('viewBox');
     await done('spatialZoomObject');const zoomBox=await page.locator('#spatialGraph').getAttribute('viewBox');assert.notEqual(zoomBox,fullBox);
     assert.ok(Number(zoomBox.split(' ')[2])<Number(fullBox.split(' ')[2]));
     assert.equal(JSON.parse(await page.locator('#spatialObject').textContent()).geometryRevision,originalFeature.geometryRevision);
     if(process.env.XL_MAP_A_SPATIAL_SCREENSHOTS==='1')await page.locator('#spatialGraph').screenshot({path:'/tmp/ho-map-a-spatial-'+kind+'-zoom-'+width+'.png'});
     await done('spatialReset');assert.equal(await page.locator('#spatialGraph').getAttribute('viewBox'),fullBox);
     if(process.env.XL_MAP_A_SPATIAL_SCREENSHOTS==='1')await page.locator('#spatialGraph').screenshot({path:'/tmp/ho-map-a-spatial-'+kind+'-'+width+'.png'});
     await page.locator('#districtFilter').fill(roadDistrict);await page.locator('#district').selectOption(roadDistrict);await done('districtSelect');
     await page.locator('#spatialKind').selectOption('road-segment');await page.locator('#spatialLimit').fill('50');await done('spatialLoad');
     assert.ok(await page.locator('#spatialGraph polyline').count()>0);
     assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
     if(process.env.XL_MAP_A_SPATIAL_SCREENSHOTS==='1'){await page.locator('#spatialGraph').screenshot({path:'/tmp/ho-map-a-spatial-road-'+width+'.png'});await page.screenshot({path:'/tmp/ho-map-a-spatial-'+width+'.png',fullPage:true});}
     allowed=false;await page.locator('#spatialLoad').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('拒绝'));assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),0);allowed=true;
     await page.close();
   }
   console.log(JSON.stringify({districts:index.districtCount,projectedDistricts,districtsWithSourceSample,sourceRevision:pin.revision,integrationBaseline:currentIntegration,objectCount:archive.summary(pin).objectCount,
      originalId,kind,districtId,roadDistrict,sourceRectangleM2:originalFeature.sourceRectangleM2,viewportWidths:[1100,390,320],geometryPageLimit:100,formalGeometryVerified:false}));
 }finally{await browser?.close();await web?.close();if(!actualArchive)fs.rmSync(directory,{recursive:true,force:true})}
});
