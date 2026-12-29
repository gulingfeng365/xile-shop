import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {manifest} from './xl-map-02-a-object-delta-fixture.mjs';
import {createPublicBuildingAreaReview} from './xl-map-02-a-building-area-review.mjs';
import {adaptDOriginalCampusPublicArea,adaptDOriginalPublicArea} from './xl-map-02-a-building-area-owner.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createPublicBuildingAreaHttpHandler} from './xl-map-02-a-building-area-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url),hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fixture=process.env.XL_MAP_A_CAMPUS_AREA_FIXTURE?JSON.parse(process.env.XL_MAP_A_CAMPUS_AREA_FIXTURE):null;
test('actual same original D school independent single/low-rise/stacked candidate blocks and per-floor areas; no roof/ground/alternative double count',{skip:!fixture},async t=>{
 const archive=openPublicRegistryArchive({directory:fixture.directory,expectedArchiveDigest:fixture.archiveDigest}),pin=archive.pin(),old=openPublicRegistryArchive({directory:fixture.historicalDirectory,expectedArchiveDigest:fixture.historicalArchiveDigest}),oldPin=old.pin();
 assert.equal(fixture.archiveDigest,'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772');
 const id='road-964043736',districtId='YD-XL-XLC-YX',source={building:archive.readObject({...pin,kind:'building',id}),entrance:archive.readObject({...pin,kind:'public-entrance',id})};
 const {readCampusCandidateDistrict}=await import(fixture.campusReader),{readDistrictArchive}=await import(fixture.dReader),{validateFloorGeometry}=await import(fixture.dFloorValidator);
 const dManifest=JSON.parse(fs.readFileSync(fixture.dManifest)),dManifestDigest='a37c5247ab681b67b2514dd159dc8b85521a04ccc4581e5cbadb06fa9d1926cd',dDistrictDigest='1b199e120447e3c8626f5eb976c10fd23ddebf7b865abbf7ec903fa7147c000d';
 assert.equal(hash(fs.readFileSync(fixture.dManifest)),dManifestDigest);
 const dArchive=readDistrictArchive(fs.readFileSync(fixture.dDistrict,'utf8'),dDistrictDigest);assert.ok(dArchive);
 const plan=dArchive.plans.find(p=>p.id===id),singlePin={ownerCommit:'65f1579ae5b2addbfc5ae16e099cdc49ab55e9fd',sourceRevision:manifest.sourceRevision,archiveDigest:dManifestDigest,ownerDistrictDigest:dDistrictDigest,ownerBuildingDigest:hash(plan),scope:'national-district-candidate-archive'};
 const single=adaptDOriginalPublicArea({plan,sourcePin:singlePin,...source,verifyOwnerPlan:(a,b)=>same(a,plan)&&same(b,singlePin),validateFloorGeometry,
   verifyOwnerReferenceCoverage:q=>same(q.plan,plan)&&same(q.ordinals,[1,2])});
 const ownerCommit='644db1914ab7b46ee35dcc13d63ce86d5318434e';
 function campus(directory,expectedManifestDigest,expectedDistrictDigest,expectedCandidateDigest){
   const m=JSON.parse(fs.readFileSync(directory+'/manifest.json')),json=fs.readFileSync(directory+'/'+districtId+'.json','utf8'),d=readCampusCandidateDistrict({manifest:m,expectedManifestDigest,districtId,json});
   assert.ok(d);assert.equal(d.digest,expectedDistrictDigest);assert.equal(m.boundaryManifestDigest,manifest.manifestDigest);assert.equal(m.districts.length,296);
   const c=d.candidates.find(x=>x.sourceBuildingId===id);assert.equal(c.digest,expectedCandidateDigest);
   const sourcePin={ownerCommit,sourceRevision:m.revision,archiveDigest:m.digest,ownerDistrictDigest:d.digest,ownerBuildingDigest:c.digest,scope:'national-district-candidate-archive'};
   const opts={candidate:c,sourcePin,manifestDigest:manifest.manifestDigest,...source,validateFloorGeometry,lowRiseArchiveDigest:m.lowRiseManifestDigest??null,verifyOwnerCampus:(a,b,link)=>same(a,c)&&same(b,sourcePin)&&link.lowRiseArchiveDigest===(m.lowRiseManifestDigest??null)};
   const bundle=adaptDOriginalCampusPublicArea({...opts,verifyOwnerReferenceCoverage:q=>same(q.candidate,c)&&same(q.sourcePin,sourcePin)&&same(q.buildingIds,c.buildings.map(b=>b.candidateBuildingId))&&same(q.floorIds,c.buildings.map(b=>b.levelPlans.map(f=>f.candidateFloorId)))});
   const partial=adaptDOriginalCampusPublicArea(opts);assert.equal(partial.summary.variants[0].coverage,'partial-candidate-reference');
   return {m,d,c,bundle,sourcePin};
 }
 const low=campus(fixture.lowDirectory,'fc3571f0205b6b971929074c1d7714818f34f091db21767cac1e9c65fba3c777','ab17583b07d034e5581ad0de550d06ab1d1bf98abb5e1d6120f9c957c81de8c5','1fc4c4a1c46b0cf85d0dbde8375df0fe5477cf6b9f7be78acbac944657952e0d');
 const stack=campus(fixture.stackedDirectory,'ad7bc86d174f35447acfa46a51ecfa85e819e5328beaa786ac15ae3e5c1405d7','30c02afd24a5092059502ea34ae2fefed35f8b023680bb15470f6454f1c4faac','5651ad026a4d9cf687e09698a1a1e8c0bed88bd6a79aacc1736d036708e16e66');
 assert.equal(stack.m.lowRiseManifestDigest,low.m.digest);assert.equal(stack.m.mutuallyExclusiveWithLowRise,true);assert.equal(stack.c.lowRiseComparison.lowRiseCandidateDigest,low.c.digest);
 assert.equal(low.m.districts.reduce((n,d)=>n+d.candidateCount,0),1417);assert.equal(stack.m.districts.reduce((n,d)=>n+d.candidateCount,0),1261);
 const makeIndex=(ownerCommit,archiveDigest,districts,artifactKind)=>{const r={owner:'D',ownerCommit,sourceRevision:manifest.sourceRevision,archiveDigest,scope:'national-district-candidate-archive',artifactKind,districts};return {...r,indexDigest:hash(r)}};
 const indexes=[makeIndex(singlePin.ownerCommit,singlePin.archiveDigest,dManifest.districts.map(d=>({districtId:d.districtId,ownerDistrictDigest:d.digest,archiveReferenceCount:d.buildingCount})),'specialized-programme-reference'),
   ...[low,stack].map((a,i)=>makeIndex(ownerCommit,a.m.digest,a.m.districts.map(d=>({districtId:d.districtId,ownerDistrictDigest:d.digest,archiveReferenceCount:d.candidateCount})),i?'stacked-campus-reference':'low-rise-campus-reference'))];
 const bundles=[single,low.bundle,stack.bundle],byDigest=new Map(bundles.map(b=>[b.summary.sourcePin.archiveDigest,b]));
 let bad=null,floorReads=0,allowed=true;
 const review=createPublicBuildingAreaReview({manifest,readRegistry:s=>same(s.pin,pin)?archive:same(s.pin,oldPin)?old:null,authorize:()=>allowed,
   readOwnerIndex:()=>indexes,verifyOwnerIndex:r=>indexes.some(x=>same(r,x)),
   readOwnerBuilding:q=>{
     if(q.buildingId!==id)return [];
     if(!bad)return bundles.map(b=>b.summary);
     const raw=structuredClone(low.bundle.summary),v=raw.variants[0];
     if(bad==='duplicate-block')v.buildings[1].candidateBuildingId=v.buildings[0].candidateBuildingId;
     if(bad==='duplicate-floor'){v.buildings[1].floorRefs[0].floorId=v.buildings[0].floorRefs[0].floorId;v.buildings[1].expectedFloorIds=[v.buildings[0].floorRefs[0].floorId]}
     if(bad==='double-gross')v.campusReference.candidateGrossM2+=v.campusReference.buildingGroundM2;
     if(bad==='linked-low'){const raw=structuredClone(stack.bundle.summary);raw.variants[0].linkedAlternative.ownerBuildingDigest='a'.repeat(64);const {evidenceDigest,...b}=raw;return [low.bundle.summary,{...b,evidenceDigest:hash(b)}]}
     if(bad==='roof-count'){const raw=structuredClone(stack.bundle.summary),a=raw.variants[0].buildings[0].roofReference;a.notAdditionalFloor=false;const {evidenceDigest,...b}=raw;return [{...b,evidenceDigest:hash(b)}]}
     const {evidenceDigest,...base}=raw;return [{...base,evidenceDigest:hash(base)}];
   },verifyOwnerBuilding:r=>!!bad||same(r,byDigest.get(r.sourcePin.archiveDigest)?.summary),
   readOwnerFloor:q=>{floorReads++;return byDigest.get(q.sourcePin.archiveDigest)?.readFloor(q)??null},
   verifyOwnerFloor:(r,q)=>same(r,byDigest.get(q.sourcePin.archiveDigest)?.readFloor(q))});
 const scope={version:'current',pin,districtId},reads=archive.stats().blobReads,idx=await review.index({...scope,districtId:null});
 assert.equal(idx.districtCount,296);assert.equal(idx.uniquePublicSourceBuildings,24161);assert.equal(archive.stats().blobReads,reads);
 assert.equal(idx.districts.filter(d=>d.ownerArtifacts.filter(a=>a.owner==='D').length===3).length,296);
 assert.deepEqual(idx.districts[0].ownerArtifacts.filter(a=>a.owner==='D').map(a=>a.artifactKind),['specialized-programme-reference','low-rise-campus-reference','stacked-campus-reference']);
 const summary=await review.readBuilding(scope,{buildingId:id});assert.equal(floorReads,0);assert.equal(summary.originalFootprintM2,152.75);assert.equal(summary.owners.length,3);
 const variants=summary.owners.flatMap(o=>o.variants),s=variants.find(v=>v.scope==='unplaced-alternative'),l=variants.find(v=>v.scope==='unplaced-low-rise-campus'),a=variants.find(v=>v.scope==='unplaced-stacked-campus');
 const total=(v,m='grossM2')=>v.referenceTotals[m].completeCandidateReferenceTotalM2;
 assert.deepEqual([total(s),total(l),total(a)],[546,496,588]);assert.deepEqual([total(s,'functionalRoomM2'),total(l,'functionalRoomM2'),total(a,'functionalRoomM2')],[359,359,359]);
 assert.deepEqual([total(l,'equipmentM2'),total(a,'equipmentM2')],[36,36]);assert.equal(l.expectedBuildingCount,2);assert.equal(a.expectedBuildingCount,2);
 assert.equal(l.floorRefs.length,2);assert.equal(a.floorRefs.length,4);assert.deepEqual(l.buildings.map(b=>b.floorRefs.length),[1,1]);assert.deepEqual(a.buildings.map(b=>b.floorRefs.length),[2,2]);
 assert.equal(l.campusReference.envelopeM2,1452);assert.equal(l.campusReference.buildingGroundM2,496);assert.equal(l.campusReference.internalAccessM2,283.2);
 assert.equal(a.campusReference.envelopeM2,976);assert.equal(a.campusReference.buildingGroundM2,294);assert.equal(a.campusReference.internalAccessM2,211.2);
 assert.equal(a.buildings.reduce((n,b)=>n+b.roofReference.areaM2,0),294);assert.ok(a.buildings.every(b=>b.roofReference.notAdditionalFloor===true&&b.actualPlacement===null));
 assert.equal(a.linkedAlternativeStatus,'exact-original-owner-alternative-link-verified');assert.deepEqual(a.pairedReferenceDelta,{grossM2:92,buildingGroundM2:-202,envelopeM2:-476,actualLandAvailability:null,mutuallyExclusive:true});
 assert.equal(a.mutuallyExclusive,true);assert.equal(l.mutuallyExclusive,true);assert.equal(summary.actualGrossM2,null);assert.equal(summary.actualAvailable,null);
 assert.equal(Object.hasOwn(summary,'candidateGrossM2'),false);assert.equal(JSON.stringify(summary).includes('roomMappings'),false);
 for(const mode of ['duplicate-block','duplicate-floor','double-gross','roof-count','linked-low']){bad=mode;await assert.rejects(review.readBuilding(scope,{buildingId:id}),/inventory|reused|reconcile|storey|linked low-rise/)}bad=null;
 const pick=a.buildings[1].floorRefs[1],q={buildingId:id,owner:'D',variantId:a.variantId,floorId:pick.floorId,expectedSummaryDigest:summary.summaryDigest,expectedFloorDigest:pick.floorDigest};
 const detail=await review.readFloor(scope,q);assert.equal(floorReads,1);assert.equal(detail.candidateBuildingId,a.buildings[1].candidateBuildingId);assert.equal(detail.floorId,pick.floorId);assert.equal(detail.ordinal,2);
 assert.equal(detail.measuredGeometry.grossM2,pick.metrics.grossM2);assert.equal(detail.actualLandRights,null);
 await assert.rejects(review.readFloor(scope,{...q,variantId:l.variantId}),/stale/);assert.equal(floorReads,1);
 const historic=await review.readBuilding({...scope,version:'historical',pin:oldPin},{buildingId:id});assert.notEqual(historic.summaryDigest,summary.summaryDigest);
 await assert.rejects(review.readFloor(scope,{...q,expectedSummaryDigest:historic.summaryDigest}),/changed/);assert.equal(floorReads,1);
 let server,web,browser,httpAllowed=true;
 try{
   const handler=createPublicBuildingAreaHttpHandler({review,readVersionPin:v=>v==='current'?pin:v==='historical'?oldPin:null,authorize:()=>httpAllowed});
   server=http.createServer(async(req,res)=>{const r=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))});
   await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=(action,p,params)=>'http://127.0.0.1:'+server.address().port+'/shadow-building-area/'+action+'?'+new URLSearchParams({version:'current',...p,districtId,...params});
   const resp=await fetch(url('building',pin,{buildingId:id}));assert.equal(resp.status,200);assert.equal((await resp.json()).owners.length,3);
   const floor=await fetch(url('floor',pin,q));assert.equal(floor.status,200);assert.equal((await floor.json()).candidateBuildingId,a.buildings[1].candidateBuildingId);
   const tag=floor.headers.get('etag');assert.equal((await fetch(url('floor',pin,q),{headers:{'if-none-match':tag}})).status,304);
   httpAllowed=false;assert.equal((await fetch(url('floor',pin,q),{headers:{'if-none-match':tag}})).status,403);httpAllowed=true;
   assert.equal((await fetch(url('building',oldPin,{buildingId:id}))).status,409);await new Promise(resolve=>server.close(resolve));server=null;
   const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
   if(fs.existsSync(executablePath)){
     const m=createMapManifestReader(manifest),maps=createShadowMapHttpHandler(manifest,{authorize:()=>allowed}),reg=createPublicRegistryHttpHandler(archive,{authorize:()=>allowed});
     const ctrl=createCandidateConsole({currentVersion:'current',versions:[{key:'current',pin,baseSnapshotDigest:'a'.repeat(64)}],call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
       authorizeOwner:()=>allowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,buildingAreaReview:review});
     web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
     const page=await browser.newPage({viewport:{width:390,height:850}});await page.goto(web.origin);await page.locator('#token').fill(web.token);
     const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
     await done('connect');await page.locator('#districtFilter').fill(districtId);await page.locator('#district').selectOption(districtId);await done('districtSelect');
     const reads=floorReads;await page.locator('#areaBuildingId').fill(id);await done('areaSummary');assert.equal(floorReads,reads);
     const rows=await page.locator('#areaVariantRows').textContent();assert.match(rows,/546.000㎡/);assert.match(rows,/496.000㎡/);assert.match(rows,/588.000㎡/);assert.match(rows,/1452.000㎡/);assert.match(rows,/976.000㎡/);assert.match(rows,/不同方案互斥/);
     assert.equal(await page.locator('#areaComparisonCards .area-reference-card').count(),3);
     assert.match(await page.locator('[data-area-variant="unplaced-low-rise-campus-reference"]').textContent(),/496.000㎡.*1452.000㎡/s);
     assert.match(await page.locator('[data-area-variant="unplaced-stacked-campus-reference"]').textContent(),/588.000㎡.*294.000㎡.*976.000㎡/s);
     const options=page.locator('#areaFloor option');assert.equal(await options.count(),8);const labels=await options.allTextContents();assert.equal(labels.some(x=>x.includes('屋顶参考')),false);
     const i=labels.findIndex(x=>x.includes(pick.floorId));assert.ok(i>=0);await page.locator('#areaFloor').selectOption(String(i));await done('areaReadFloor');
     const viewed=JSON.parse(await page.locator('#areaFloorDetail').textContent());assert.equal(viewed.candidateBuildingId,a.buildings[1].candidateBuildingId);assert.equal(viewed.floorId,pick.floorId);assert.equal(await page.locator('#areaFloorGraph rect').count(),1);
     assert.equal(floorReads,reads+1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
     if(process.env.XL_MAP_A_CAMPUS_AREA_SCREENSHOT==='1')await page.locator('#areaComparisonCards').screenshot({path:'/tmp/ho-map-a-campus-area-reference-390.png'});
   }else t.diagnostic('Chromium unavailable; exact HTTP tested, not browser');
   console.log(JSON.stringify({originalSourceId:id,originalFootprintM2:152.75,sourcePublicPin:pin,districts:idx.districtCount,singleCandidateGrossM2:546,lowCandidateGrossM2:496,
     stackedCandidateGrossM2:588,lowEnvelopeM2:1452,stackedEnvelopeM2:976,lowGroundM2:496,stackedGroundM2:294,stackedRoofReferenceM2:294,roofCountedAsFloor:false,
     lowBuildingCount:2,stackedBuildingCount:2,lowFloorCount:2,stackedFloorCount:4,actualLandRights:null,actualChromium:!!browser}));
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await browser?.close();await web?.close()}
});
