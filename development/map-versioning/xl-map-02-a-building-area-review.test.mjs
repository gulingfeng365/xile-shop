import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {manifest} from './xl-map-02-a-object-delta-fixture.mjs';
import {measurePublicFloorOutline,createPublicBuildingAreaReview} from './xl-map-02-a-building-area-review.mjs';
import {adaptCOriginalRoofPublicArea,adaptDOriginalPublicArea} from './xl-map-02-a-building-area-owner.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicBuildingAreaHttpHandler} from './xl-map-02-a-building-area-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url);
const hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sq=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]];
test('bounded floor geometry math: actual exterior minus holes; reject malformed candidate outlines, never infer legal usability',()=>{
 const polygon={type:'Polygon',frame:'local-metres',coordinates:[sq(0,0,12,8),sq(2,2,2,2),sq(7,2,2,3)]};
 assert.deepEqual(measurePublicFloorOutline(polygon),{grossM2:86,exteriorM2:96,voidM2:10});
 assert.throws(()=>measurePublicFloorOutline({...polygon,coordinates:[polygon.coordinates[0],sq(13,0,1,1)]}),/void not strictly inside/);
 assert.throws(()=>measurePublicFloorOutline({...polygon,coordinates:[polygon.coordinates[0],sq(2,2,4,3),sq(3,3,2,2)]}),/Overlapping floor voids/);
 assert.throws(()=>measurePublicFloorOutline({...polygon,coordinates:[[[0,0],[12,8],[0,8],[12,0],[0,0]]]}),/Self-intersecting floor outline/);
 assert.throws(()=>measurePublicFloorOutline({type:'MultiPolygon',frame:'local-metres',coordinates:[[sq(0,0,3,3)],[sq(3,0,2,2)]]}),/separate component topology/);
});
const fixture=process.env.XL_MAP_A_PUBLIC_AREA_FIXTURE?JSON.parse(process.env.XL_MAP_A_PUBLIC_AREA_FIXTURE):null;
test('actual C35 roof hole/setback + D school complete candidate-only references, national original index and real lazy floor browser',{skip:!fixture},async t=>{
 const archive=openPublicRegistryArchive({directory:fixture.directory,expectedArchiveDigest:fixture.archiveDigest}),pin=archive.pin();
 assert.equal(fixture.archiveDigest,'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772');
 const historic=openPublicRegistryArchive({directory:fixture.historicalDirectory,expectedArchiveDigest:fixture.historicalArchiveDigest}),oldPin=historic.pin();
 const cbytes=fs.readFileSync(fixture.cProof);assert.equal(hash(cbytes),'6c65ad29c621d04b0f9965e76553cf848c77fe56dd43e81873be1f72507677be');
 const c=JSON.parse(cbytes),cId='road-1529179957';assert.equal(c.proofDigest,'8f9815b913886c4bc82af39a2b5577b6f83782198a1bd5721c095bdd3773914a');
 assert.equal(c.ownerCommit,'ca9c57d773003dfd70041400e2ac2dbce6d0f016');assert.equal(c.newQualifiedCandidateRooms,0);
 const dbytes=fs.readFileSync(fixture.dManifest),dManifestDigest='a37c5247ab681b67b2514dd159dc8b85521a04ccc4581e5cbadb06fa9d1926cd';
 assert.equal(hash(dbytes),dManifestDigest);const dm=JSON.parse(dbytes),dd='YD-XL-XLC-YX',dId='road-964043736',districtDigest='1b199e120447e3c8626f5eb976c10fd23ddebf7b865abbf7ec903fa7147c000d';
 assert.equal(dm.districtCount,296);assert.equal(dm.districts.find(x=>x.districtId===dd).digest,districtDigest);
 const {readDistrictArchive}=await import(fixture.dReader),{validateFloorGeometry}=await import(fixture.dFloorValidator);
 const da=readDistrictArchive(fs.readFileSync(fixture.dDistrict,'utf8'),districtDigest);assert.ok(da);
 const plan=da.plans.find(p=>p.id===dId);assert.ok(plan);assert.equal(plan.existingPlateFloorPlans.length,0);
 const sourceBundle=id=>({building:archive.readObject({...pin,kind:'building',id}),entrance:archive.readObject({...pin,kind:'public-entrance',id})});
 const cVerifier=fixture.cVerifier?(await import(fixture.cVerifier)).verifyPublicRoofFloorProof:null;
 if(cVerifier)assert.equal(cVerifier(c,c.proofDigest),true);
 const cb=adaptCOriginalRoofPublicArea({proof:c,...sourceBundle(cId),verifyOwnerProof:x=>same(x,c)&&(!cVerifier||cVerifier(x,c.proofDigest))});
 const dp={ownerCommit:'65f1579ae5b2addbfc5ae16e099cdc49ab55e9fd',sourceRevision:manifest.sourceRevision,archiveDigest:dManifestDigest,ownerDistrictDigest:districtDigest,ownerBuildingDigest:hash(plan),scope:'national-district-candidate-archive'};
 const dArgs={plan,sourcePin:dp,...sourceBundle(dId),verifyOwnerPlan:(p,q)=>same(p,plan)&&same(q,dp),validateFloorGeometry};
 // Original D owner declares these two exact unplaced programme reference
 // levels complete for this candidate, never the actual building storeys.
 const db=adaptDOriginalPublicArea({...dArgs,verifyOwnerReferenceCoverage:q=>same(q.plan,plan)&&same(q.sourcePin,dp)&&same(q.ordinals,[1,2])&&same(q.floorIds,plan.unplacedAlternative.levelPlans.map(f=>f.candidateFloorId))});
 const incompleteD=adaptDOriginalPublicArea(dArgs);
 assert.equal(incompleteD.summary.variants.find(v=>v.scope==='unplaced-alternative').coverage,'partial-candidate-reference');
 const indexBody=[{owner:'C',ownerCommit:c.ownerCommit,sourceRevision:c.sourceRevision,archiveDigest:c.proofDigest,scope:'single-building-source-proof',districts:[{districtId:c.districtId,ownerDistrictDigest:c.sourceDigest,archiveReferenceCount:1}]},
   {owner:'D',ownerCommit:dp.ownerCommit,sourceRevision:dp.sourceRevision,archiveDigest:dp.archiveDigest,scope:'national-district-candidate-archive',
     districts:dm.districts.map(d=>({districtId:d.districtId,ownerDistrictDigest:d.digest,archiveReferenceCount:d.buildingCount}))}];
 const ownerIndex=indexBody.map(r=>({...r,indexDigest:hash(r)})),bundles=new Map([[cId,cb],[dId,db]]);
 let allowed=true,indexReads=0,buildingReads=0,floorReads=0,injectPrivate=false,denyAfterFloor=false;
 const reader=createPublicBuildingAreaReview({manifest,readRegistry:s=>same(s.pin,pin)?archive:same(s.pin,oldPin)?historic:null,authorize:q=>allowed&&!(denyAfterFloor&&q.action==='floor'&&q.phase==='after-read'),
   readOwnerIndex:()=>{indexReads++;return ownerIndex},verifyOwnerIndex:r=>ownerIndex.some(x=>same(x,r)),
   readOwnerBuilding:q=>{buildingReads++;const o=bundles.get(q.buildingId);return o?[injectPrivate?{...o.summary,oldRoomId:'DO-NOT-RETURN'}:o.summary]:[]},
   verifyOwnerBuilding:r=>injectPrivate||bundles.get(r.buildingId)&&same(bundles.get(r.buildingId).summary,r),
   readOwnerFloor:q=>{floorReads++;return bundles.get(q.buildingId)?.readFloor(q)??null},
   verifyOwnerFloor:(r,q)=>same(r,bundles.get(q.buildingId)?.readFloor(q))});
 const scope={version:'original-current',pin,districtId:c.districtId},dScope={...scope,districtId:dd};
 const stats=archive.stats().blobReads,index=await reader.index({...scope,districtId:null});
 assert.equal(index.districtCount,296);assert.equal(index.stateCount,12);assert.equal(index.cityCount,63);assert.equal(index.uniquePublicSourceBuildings,24161);
 assert.equal(archive.stats().blobReads,stats);assert.equal(indexReads,1);assert.equal(buildingReads,0);assert.equal(floorReads,0);
 assert.equal(index.districts.filter(r=>r.ownerArtifacts.find(a=>a.owner==='D').scope==='national-district-candidate-archive').length,296);
 assert.equal(index.districts.filter(r=>r.ownerArtifacts.find(a=>a.owner==='C').archiveReferenceCount===null).length,295);
 assert.equal(index.actualGrossM2,null);
 const cs=await reader.readBuilding(scope,{buildingId:cId}),ds=await reader.readBuilding(dScope,{buildingId:dId});
 assert.equal(floorReads,0);assert.equal(cs.originalFootprintM2,235*228/576);assert.equal(ds.originalFootprintM2,152.75);
 assert.equal(cs.actualUsableM2,null);assert.equal(ds.actualGrossM2,null);
 const cOld=cs.owners[0].variants[0],cRoof=cs.owners[0].variants[1],dAlt=ds.owners[0].variants.find(v=>v.scope==='unplaced-alternative');
 assert.equal(cOld.referenceTotals.grossM2.suppliedSubtotalM2,null);assert.equal(cOld.referenceTotals.rectangleUpperBoundM2.completeCandidateReferenceTotalM2,null);
 assert.equal(cOld.expectedFloorCount,2);assert.equal(cOld.floorRefs.every(f=>f.metrics.grossM2===null),true);
 assert.ok(Math.abs(cRoof.referenceTotals.grossM2.completeCandidateReferenceTotalM2-134.81944444444446)<1e-8);
 assert.equal(cRoof.referenceTotals.privateClearM2.completeCandidateReferenceTotalM2,29.25);
 assert.equal(dAlt.referenceTotals.grossM2.completeCandidateReferenceTotalM2,546);assert.equal(dAlt.referenceTotals.functionalRoomM2.completeCandidateReferenceTotalM2,359);
 assert.equal(dAlt.referenceTotals.privateClearM2.completeCandidateReferenceTotalM2,null);assert.equal(dAlt.referenceTotals.equipmentM2.completeCandidateReferenceTotalM2,36);
 const dExisting=ds.owners[0].variants.find(v=>v.scope==='existing-envelope-reference');assert.equal(dExisting.referenceTotals.grossM2.suppliedSubtotalM2,null);
 const floorRef=cRoof.floorRefs[0],q={buildingId:cId,owner:'C',variantId:cRoof.variantId,floorId:floorRef.floorId,expectedFloorDigest:floorRef.floorDigest,expectedSummaryDigest:cs.summaryDigest};
 const detail=await reader.readFloor(scope,q);assert.equal(floorReads,1);assert.equal(detail.publicGrossOutline.type,'Polygon');assert.equal(detail.publicGrossOutline.coordinates.length,3);
 assert.ok(Math.abs(detail.measuredGeometry.voidM2-1.7777777777777777)<1e-8);assert.equal(detail.actualUsableM2,null);
 const historicSummary=await reader.readBuilding({...scope,version:'historical',pin:oldPin},{buildingId:cId});assert.notEqual(historicSummary.summaryDigest,cs.summaryDigest);
 await assert.rejects(reader.readFloor(scope,{...q,expectedSummaryDigest:historicSummary.summaryDigest}),/changed/);assert.equal(floorReads,1);
 await assert.rejects(reader.readFloor(scope,{...q,expectedFloorDigest:'f'.repeat(64)}),/stale/);assert.equal(floorReads,1);
 denyAfterFloor=true;await assert.rejects(reader.readFloor(scope,q),/permission/);denyAfterFloor=false;assert.equal(floorReads,2);
 injectPrivate=true;await assert.rejects(reader.readBuilding(scope,{buildingId:cId}),/rejected/);injectPrivate=false;
 const unknown=await reader.readBuilding(dScope,{buildingId:'road-965959729'});assert.equal(unknown.ownerStatus,'owner-floor-reference-unavailable');assert.equal(unknown.actualGrossM2,null);
 assert.equal(JSON.stringify(cs).includes('oldRoomId'),false);assert.equal(JSON.stringify(ds).includes('existingPlateFloorPlans'),false);assert.equal(JSON.stringify(detail).includes('rooms'),false);
 // Independent exact local GET protocol; historic and current source pins
 // remain separate, conditional reads authorize again, no write method.
 let httpAllowed=true,activePin=pin;
 const handler=createPublicBuildingAreaHttpHandler({review:reader,readVersionPin:version=>version==='original-current'?activePin:version==='historical'?oldPin:null,authorize:()=>httpAllowed});
 const server=http.createServer(async(req,res)=>{const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
   const url=(action,p,params={})=>'http://127.0.0.1:'+server.address().port+'/shadow-building-area/'+action+'?'+new URLSearchParams({version:'original-current',...p,...params});
   const bUrl=url('building',pin,{districtId:scope.districtId,buildingId:cId});
   assert.equal((await fetch(url('building',oldPin,{districtId:scope.districtId,buildingId:cId}))).status,409);
   const br=await fetch(bUrl);assert.equal(br.status,200);const bs=await br.json();assert.equal(bs.summaryDigest,cs.summaryDigest);
   const floorUrl=url('floor',pin,{districtId:scope.districtId,...q});const fr=await fetch(floorUrl);assert.equal(fr.status,200);assert.equal((await fr.json()).floorId,floorRef.floorId);
   const tag=fr.headers.get('etag');assert.equal((await fetch(floorUrl,{headers:{'if-none-match':tag}})).status,304);
   httpAllowed=false;assert.equal((await fetch(floorUrl,{headers:{'if-none-match':tag}})).status,403);httpAllowed=true;
   assert.equal((await fetch(bUrl,{method:'POST'})).status,405);activePin=oldPin;assert.equal((await fetch(bUrl)).status,409);activePin=pin;
 }finally{await new Promise(resolve=>server.close(resolve))}
 const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 let web,browser;
 try{
   if(fs.existsSync(executablePath)){
     const m=createMapManifestReader(manifest),maps=createShadowMapHttpHandler(manifest,{authorize:()=>allowed}),reg=createPublicRegistryHttpHandler(archive,{authorize:()=>allowed}),oldReg=createPublicRegistryHttpHandler(historic,{authorize:()=>allowed});
     const ctrl=createCandidateConsole({currentVersion:'original-current',versions:[{key:'original-current',pin,baseSnapshotDigest:'a'.repeat(64)},{key:'historical',pin:oldPin,baseSnapshotDigest:'a'.repeat(64)}],
       call:(version,q)=>(q.path.startsWith('/shadow-map/')?maps:version==='historical'?oldReg:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
       authorizeOwner:()=>allowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,buildingAreaReview:reader});
     web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
     const page=await browser.newPage({viewport:{width:390,height:850}});await page.goto(web.origin);await page.locator('#token').fill(web.token);
     const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
     await done('connect');await done('areaIndex');assert.match(await page.locator('#areaIndexMeta').textContent(),/12 州 \/ 63 市 \/ 296 区/);
     await page.locator('#districtFilter').fill(c.districtId);await page.locator('#district').selectOption(c.districtId);await done('districtSelect');
     const beforeFloor=floorReads;await page.locator('#areaBuildingId').fill(cId);await done('areaSummary');assert.equal(floorReads,beforeFloor);
     assert.match(await page.locator('#areaSummaryMeta').textContent(),/93.021㎡/);assert.match(await page.locator('#areaVariantRows').textContent(),/134.819㎡/);
     await page.locator('#areaFloor').selectOption('2');await done('areaReadFloor');assert.equal(floorReads,beforeFloor+1);assert.match(await page.locator('#areaFloorMeta').textContent(),/72.951㎡/);
     assert.match(await page.locator('#areaFloorMeta').textContent(),/1.778㎡/);assert.equal(await page.locator('#areaFloorGraph path').count(),1);
     const roofPath=await page.locator('#areaFloorGraph path').getAttribute('d');assert.equal((roofPath.match(/ Z/g)??[]).length,3);
     await page.locator('#areaFloor').selectOption('3');await done('areaReadFloor');assert.match(await page.locator('#areaFloorMeta').textContent(),/61.868㎡/);
     assert.notEqual(await page.locator('#areaFloorGraph path').getAttribute('d'),roofPath);
     await page.locator('#areaFloor').selectOption('0');await done('areaReadFloor');assert.match(await page.locator('#areaFloorMeta').textContent(),/楼面参考 未知/);assert.equal(await page.locator('#areaFloorGraph path').count(),0);
     await page.locator('#districtFilter').fill(dd);await page.locator('#district').selectOption(dd);await done('districtSelect');
     await page.locator('#areaBuildingId').fill(dId);await done('areaSummary');assert.match(await page.locator('#areaSummaryMeta').textContent(),/152.750㎡/);assert.match(await page.locator('#areaVariantRows').textContent(),/546.000㎡/);
     await page.locator('#areaFloor').selectOption('0');await done('areaReadFloor');assert.match(await page.locator('#areaFloorMeta').textContent(),/功能房参考 168.000㎡/);assert.match(await page.locator('#areaFloorMeta').textContent(),/私有净参考 未知/);
     assert.equal(await page.locator('#areaFloorGraph rect').count(),1);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
     allowed=false;await page.locator('#areaReadFloor').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('拒绝'));
     assert.equal(await page.locator('#areaFloorGraph rect').count(),0);allowed=true;
     await page.locator('#version').selectOption('historical');await done('versionSelect');assert.equal(await page.locator('#areaReadFloor').isDisabled(),true);assert.equal(await page.locator('#areaFloorDetail').textContent(),'');
   }else t.diagnostic('Chromium unavailable; owner evidence and index tested, browser not tested');
   console.log(JSON.stringify({districts:index.districtCount,publicBuildings:index.uniquePublicSourceBuildings,publicRefs:index.publicBuildingDistrictRefs,indexBlobReads:0,dOriginalFootprintM2:ds.originalFootprintM2,dCandidateGrossM2:dAlt.referenceTotals.grossM2.completeCandidateReferenceTotalM2,
     dFunctionalReferenceM2:dAlt.referenceTotals.functionalRoomM2.completeCandidateReferenceTotalM2,cOriginalFootprintM2:cs.originalFootprintM2,cCandidateGrossM2:cRoof.referenceTotals.grossM2.completeCandidateReferenceTotalM2,
     cPrivateClearReferenceM2:29.25,originalActualFloorGrossM2:null,actualLegalRights:null,actualChromium:fs.existsSync(executablePath)}));
 }finally{await browser?.close();await web?.close()}
});
