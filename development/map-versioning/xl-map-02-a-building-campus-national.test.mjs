import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {manifest} from './xl-map-02-a-object-delta-fixture.mjs';
import {createOriginalCampusAreaArchiveSource} from './xl-map-02-a-building-campus-source.mjs';
import {createPublicBuildingAreaReview} from './xl-map-02-a-building-area-review.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fixture=process.env.XL_MAP_A_NATIONAL_CAMPUS_FIXTURE?JSON.parse(process.env.XL_MAP_A_NATIONAL_CAMPUS_FIXTURE):null;
test('actual nationwide D campus area read: 296 district owner artifacts, 1417 original sources, 8385 candidate storeys and 156 explicit not-applicable, bounded one district cache',{skip:!fixture},async t=>{
 const archive=openPublicRegistryArchive({directory:fixture.directory,expectedArchiveDigest:fixture.archiveDigest}),pin=archive.pin();
 assert.equal(fixture.archiveDigest,'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772');
 const ownerCommit='644db1914ab7b46ee35dcc13d63ce86d5318434e',expectedLowDigest='fc3571f0205b6b971929074c1d7714818f34f091db21767cac1e9c65fba3c777',expectedStackedDigest='ad7bc86d174f35447acfa46a51ecfa85e819e5328beaa786ac15ae3e5c1405d7';
 const lowManifest=JSON.parse(fs.readFileSync(fixture.lowDirectory+'/manifest.json')),stackedManifest=JSON.parse(fs.readFileSync(fixture.stackedDirectory+'/manifest.json'));
 const {readCampusCandidateDistrict}=await import(fixture.campusReader),{validateFloorGeometry}=await import(fixture.dFloorValidator);
 const expectedPins={ownerCommit,sourceRevision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,lowManifestDigest:expectedLowDigest,stackedManifestDigest:expectedStackedDigest};
 let reads=0,allowed=true;
 const opts={manifest,ownerCommit,lowManifest,stackedManifest,expectedLowDigest,expectedStackedDigest,readCampusCandidateDistrict,validateFloorGeometry,
   readRegistry:q=>same(q.pin,pin)?archive:null,authorizeSource:()=>allowed,verifyManifestPins:p=>same(p,expectedPins),
   readDistrictText:q=>{reads++;return fs.readFileSync((q.variant==='low'?fixture.lowDirectory:fixture.stackedDirectory)+'/'+q.districtId+'.json','utf8')}};
 assert.throws(()=>createOriginalCampusAreaArchiveSource({...opts,verifyManifestPins:()=>false}),/owner evidence/);
 const coalesced=createOriginalCampusAreaArchiveSource(opts),probe={version:'current',pin,districtId:'YD-XL-XLC-YX'};
 const two=await Promise.all([coalesced.readDistrictSourceIds(probe),coalesced.readDistrictSourceIds(probe)]);assert.deepEqual(two[0],two[1]);assert.equal(coalesced.stats().archiveReads,2);assert.equal(coalesced.stats().districtLoads,1);
 allowed=false;await assert.rejects(coalesced.readDistrictSourceIds(probe),/permission/);allowed=true;reads=0;
 const provider=createOriginalCampusAreaArchiveSource(opts),review=createPublicBuildingAreaReview({manifest,readRegistry:opts.readRegistry,authorize:()=>allowed,...provider});
 const zero=archive.stats().blobReads,index=await review.index({version:'current',pin,districtId:null});
 assert.equal(index.districts.length,296);assert.equal(index.uniquePublicSourceBuildings,24161);assert.equal(archive.stats().blobReads,zero);assert.equal(reads,0);
 const lowCount=index.districts.reduce((s,d)=>s+d.ownerArtifacts.find(a=>a.artifactKind==='low-rise-campus-reference').archiveReferenceCount,0),
   stackCount=index.districts.reduce((s,d)=>s+d.ownerArtifacts.find(a=>a.artifactKind==='stacked-campus-reference').archiveReferenceCount,0),
   notApplicableCount=index.districts.reduce((s,d)=>s+d.ownerArtifacts.find(a=>a.artifactKind==='stacked-campus-reference').notApplicableReferenceCount,0);
 assert.deepEqual([lowCount,stackCount,notApplicableCount],[1417,1261,156]);
 const audit=[],seen=new Set(),counts={districts:0,sourceDistricts:0,sourceBuildings:0,lowBlocks:0,stackedBlocks:0,lowFloors:0,stackedFloors:0,stackedSources:0,notApplicable:0,exactOriginalFootprints:0,exactOwnerFloorResponses:0};let example=null;
 const started=performance.now();
 for(const row of index.districts){
   const scope={version:'current',pin,districtId:row.districtId};
   const ids=await provider.readDistrictSourceIds(scope);counts.districts++;if(ids.length)counts.sourceDistricts++;
   const lowRef=row.ownerArtifacts.find(a=>a.artifactKind==='low-rise-campus-reference');assert.equal(ids.length,lowRef.archiveReferenceCount);
   const districtRows=[];
   for(const buildingId of ids){
     try{
       assert.ok(!seen.has(buildingId));seen.add(buildingId);counts.sourceBuildings++;
       const b=await review.readBuilding(scope,{buildingId});assert.equal(b.buildingId,buildingId);assert.equal(b.actualGrossM2,null);assert.equal(b.actualUsableM2,null);assert.equal(b.actualLandRights,null);assert.equal(b.owners.length,2);
       const original=archive.readObject({...pin,kind:'building',id:buildingId,expectedRecordDigest:b.sourceRecordDigest}),door=archive.readObject({...pin,kind:'public-entrance',id:buildingId,expectedRecordDigest:b.sourceEntranceRecordDigest});
       assert.ok(original&&door);assert.ok(b.originalFootprintM2>0);counts.exactOriginalFootprints++;
       const low=b.owners.find(o=>o.sourcePin.archiveDigest===expectedLowDigest),stack=b.owners.find(o=>o.sourcePin.archiveDigest===expectedStackedDigest);
       assert.ok(low&&stack);assert.equal(low.variants.length,1);const lv=low.variants[0];assert.equal(lv.scope,'unplaced-low-rise-campus');assert.equal(lv.coverage,'complete-candidate-reference');
       counts.lowBlocks+=lv.buildings.length;counts.lowFloors+=lv.floorRefs.length;
       if(stack.referenceAvailability){
         counts.notApplicable++;assert.equal(stack.variants.length,0);assert.equal(stack.referenceAvailability.reason,'no-original-functional-group-spans-multiple-levels');
         assert.equal(stack.referenceAvailability.lowRiseLinkStatus,'exact-original-owner-alternative-link-verified');assert.equal(stack.referenceAvailability.actualAvailable,null);
         if(!example)example={districtId:scope.districtId,buildingId};
       }else{
         counts.stackedSources++;assert.equal(stack.variants.length,1);const sv=stack.variants[0];
         assert.equal(sv.scope,'unplaced-stacked-campus');assert.equal(sv.coverage,'complete-candidate-reference');assert.equal(sv.linkedAlternativeStatus,'exact-original-owner-alternative-link-verified');
         counts.stackedBlocks+=sv.buildings.length;counts.stackedFloors+=sv.floorRefs.length;
         assert.ok(sv.buildings.every(b=>b.roofReference.notAdditionalFloor===true&&b.actualPlacement===null));assert.equal(sv.pairedReferenceDelta.mutuallyExclusive,true);
       }
       const floors=[];
       for(const o of b.owners)for(const v of o.variants)for(const f of v.floorRefs){
         const detail=await review.readFloor(scope,{buildingId,owner:o.owner,variantId:v.variantId,floorId:f.floorId,expectedSummaryDigest:b.summaryDigest,expectedFloorDigest:f.floorDigest});
         assert.equal(detail.candidateBuildingId,f.candidateBuildingId);assert.equal(detail.floorId,f.floorId);assert.equal(detail.ordinal,f.ordinal);assert.ok(same(detail.metrics,f.metrics));
         assert.ok(Math.abs(detail.measuredGeometry.grossM2-f.metrics.grossM2)<1e-6);assert.equal(detail.actualGrossM2,null);assert.equal(detail.activationEligible,false);
         floors.push(detail.floorDigest);counts.exactOwnerFloorResponses++;
       }
       districtRows.push({buildingId,summaryDigest:b.summaryDigest,floorDigestList:hash(floors),actualGrossM2:null});
     }catch(e){throw Error('Original nationwide campus '+row.districtId+'/'+buildingId+': '+String(e?.message??e),{cause:e})}
   }
   audit.push({districtId:row.districtId,sourceCount:ids.length,districtAreaReviewDigest:hash(districtRows)});
 }
 assert.equal(counts.districts,296);assert.equal(counts.sourceDistricts,63);assert.equal(counts.sourceBuildings,1417);assert.equal(counts.exactOriginalFootprints,1417);
 assert.deepEqual([counts.lowBlocks,counts.stackedBlocks,counts.lowFloors,counts.stackedFloors,counts.stackedSources,counts.notApplicable,counts.exactOwnerFloorResponses],[2835,2523,2835,5550,1261,156,8385]);
 const stats=provider.stats(),auditDigest=hash(audit);
 assert.equal(auditDigest,'c04934305fd8fa3a2b1e00d6c38df514773c3a2c6c24df975579b285db9236ff');
 assert.equal(stats.districtLoads,296);assert.equal(stats.archiveReads,592);assert.equal(stats.bundleBuilds,1417);assert.equal(stats.floorReads,8385);
 assert.equal(stats.cachedDistrictCount,1);assert.ok(stats.cachedSourceBundlesCount<=1);assert.ok(stats.peakCombinedDistrictBytes<2*1024*1024);
 console.log(JSON.stringify({counts,auditDigest,stats,elapsedMs:performance.now()-started,actualGrossM2:null,formalWriteAuthorized:false}));
 // Independently prove actual not-applicable is visible on one existing
 // source building with original low-rise refs, not empty zero-sized stack.
 assert.ok(example);
 const sampleScope={version:'current',pin,districtId:example.districtId},sample=await review.readBuilding(sampleScope,{buildingId:example.buildingId}),beforeUnknownFloor=provider.stats().floorReads;
 await assert.rejects(review.readFloor(sampleScope,{buildingId:example.buildingId,owner:'D',variantId:'unplaced-stacked-campus-reference',floorId:'not-applicable',expectedSummaryDigest:sample.summaryDigest,expectedFloorDigest:'a'.repeat(64)}),/unknown\/stale/i);
 assert.equal(provider.stats().floorReads,beforeUnknownFloor);
 const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 let web,browser;
 try{
   if(fs.existsSync(executablePath)){
     const m=createMapManifestReader(manifest),maps=createShadowMapHttpHandler(manifest,{authorize:()=>allowed}),reg=createPublicRegistryHttpHandler(archive,{authorize:()=>allowed});
     const ctrl=createCandidateConsole({currentVersion:'current',versions:[{key:'current',pin,baseSnapshotDigest:'a'.repeat(64)}],
       call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
       authorizeOwner:()=>allowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,buildingAreaReview:review});
     web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
     const page=await browser.newPage({viewport:{width:390,height:850}});await page.goto(web.origin);await page.locator('#token').fill(web.token);
     const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
     await done('connect');await page.locator('#districtFilter').fill(example.districtId);await page.locator('#district').selectOption(example.districtId);await done('districtSelect');
     await page.locator('#areaBuildingId').fill(example.buildingId);await done('areaSummary');assert.match(await page.locator('#areaVariantRows').textContent(),/叠层方案不适用/);
     assert.match(await page.locator('#areaVariantRows').textContent(),/非0楼面/);assert.equal(await page.locator('#areaComparisonCards .area-reference-card').count(),1);
     const labels=await page.locator('#areaFloor option').allTextContents();assert.ok(labels.length>0);assert.equal(labels.some(x=>x.includes('未放置叠层')),false);
     await page.locator('#areaFloor').selectOption('0');await done('areaReadFloor');assert.match(await page.locator('#areaFloorMeta').textContent(),/未放置低层/);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   }else t.diagnostic('Chromium unavailable; national actual source area reads passed, not browser');
 }finally{await browser?.close();await web?.close()}
});
