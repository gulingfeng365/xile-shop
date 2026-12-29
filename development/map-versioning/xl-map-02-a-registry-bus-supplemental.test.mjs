import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {createRequire} from 'node:module';
import {manifest,map} from './xl-map-02-a-object-delta-fixture.mjs';
import {adaptOriginalLocalBusMarkerSource} from './xl-map-02-a-registry-bus-supplemental.mjs';
import {extendPublicRegistryArchiveByOriginalBusMarkers,openPublicRegistryArchive,verifyPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {pinPublicRegistryDependencies,validatePublicRegistryDependencies} from './xl-map-02-a-public-registry.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createSpatialReviewSource} from './xl-map-02-a-spatial-review.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fixture=process.env.XL_MAP_A_B_MARKER_FIXTURE?JSON.parse(process.env.XL_MAP_A_B_MARKER_FIXTURE):null;
test('B28 actual 63-city/87 route original source marker coverage, 147 unchanged plus 14 real omitted markers, independent complete archive and real read-only UI',{skip:!fixture},async t=>{
 const sourceDirectory=fixture.sourceDirectory,expectedArchiveDigest=fixture.expectedArchiveDigest,sourcePin={
   ownerCommit:'1d53c1578c9e32cff2453512fd179b1eae1521b2',sourceRevision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,
   historicalRegistryDigest:'b7fcf4e3cba1a32f53f05d32b3e64679fc8b2d7da5808760b6c7c1817708e0a6',
   catalogueFileDigest:'7e219637f502f8d345e38b77fadbdf57162148e388d5164edf48d01fd7db22dd',summaryDigest:'55d26d61f9e0833b55eef68d98fa6252b0d95da68da7ebf69b3a88ea5514b19a',
   sourceCatalogueDigest:'47e993c1c4228bb6255257485ff9e389c3b0ad4080b0e0d42bdf07a88c37d324',missingCatalogueDigest:'255368ab6ca9d42a62492e38847e332612442609f84f0b1c6e3571dc9d01da21'
 };
 assert.equal(expectedArchiveDigest,'7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088');
 const old=openPublicRegistryArchive({directory:sourceDirectory,expectedArchiveDigest}),pin=old.pin();
 const args={manifest,map,currentRegistry:old,sourcePin,catalogueText:fs.readFileSync(fixture.catalogues,'utf8'),summaryText:fs.readFileSync(fixture.summary,'utf8'),
   verifyOwnerSource:q=>same(q.sourcePin,sourcePin)&&q.summaryDigest===sourcePin.summaryDigest&&q.catalogueFileDigest===sourcePin.catalogueFileDigest};
 assert.throws(()=>adaptOriginalLocalBusMarkerSource({...args,verifyOwnerSource:()=>false}),/owner evidence/);
 assert.throws(()=>adaptOriginalLocalBusMarkerSource({...args,summaryText:args.summaryText+' '}),/pins required/);
 const supplemental=adaptOriginalLocalBusMarkerSource(args);assert.equal(supplemental.receipt.receiptDigest,'dbfb6468b231d74c738a47ce2988e266a64ea2b751683e749a818ab8ee187717');
 assert.equal(supplemental.receipt.sourceRouteCount,87);assert.equal(supplemental.receipt.sourceCityCount,63);assert.equal(supplemental.receipt.sourceMarkerCount,161);
 assert.equal(supplemental.receipt.originalHistoricalBothEndpointPinnedRoutes,76);assert.equal(supplemental.receipt.existingOriginalMarkers.length,147);assert.equal(supplemental.records.length,14);
 assert.equal(supplemental.receipt.freshOwnerRouteProofRequired,true);assert.equal(supplemental.receipt.actualOperatingTransit,null);
 const districts=['YD-BC-04-D01','YD-JH-03-D01','YD-XL-XLC-YX','YD-YL-04-D01'];
 const targetDirectory=fixture.outputDirectory??fs.mkdtempSync('/tmp/xl-map-02-a-registry-'),rejectDir=fs.mkdtempSync('/tmp/xl-map-02-a-registry-');
 let keep=false,web,browser,server,allow=true;
 try{
   const before=pinPublicRegistryDependencies(old,{objects:[{kind:'building',id:'road-965959729'}]}),unchanged=pinPublicRegistryDependencies(old,{objects:[{kind:'admin-district',id:'YD-FY-05-D01'}]});
   const inputs={sourceDirectory,expectedArchiveDigest,targetDirectory:rejectDir,records:supplemental.records,verifyOriginalOwner:()=>false};
   assert.throws(()=>extendPublicRegistryArchiveByOriginalBusMarkers(inputs),/unverified/);assert.deepEqual(fs.readdirSync(rejectDir),[]);
   const fake=structuredClone(supplemental.records);fake[0].geometry.type='Rectangle';assert.throws(()=>extendPublicRegistryArchiveByOriginalBusMarkers({...inputs,records:fake,verifyOriginalOwner:()=>true}),/required|geometry/);
   assert.deepEqual(fs.readdirSync(rejectDir),[]);
   const result=extendPublicRegistryArchiveByOriginalBusMarkers({...inputs,targetDirectory,verifyOriginalOwner:q=>same(q.records,supplemental.records)&&same(q.sourcePin,pin)&&q.sourceArchiveDigest===expectedArchiveDigest});
   assert.equal(result.objectCount,70992);assert.equal(result.districtRefs,73742);assert.deepEqual([...result.changedDistrictIds].sort(),districts);assert.equal(result.unchangedDistrictCount,292);assert.equal(result.changedBuckets.length,14);
   assert.equal(result.fullyVerified,true);assert.equal(result.formalWriteAuthorized,false);assert.equal(result.activationEligible,false);
   const next=openPublicRegistryArchive({directory:targetDirectory,expectedArchiveDigest:result.archiveDigest}),nextPin=next.pin();
   const oldMeta=JSON.parse(fs.readFileSync(sourceDirectory+'/'+expectedArchiveDigest+'.json')),newMeta=JSON.parse(fs.readFileSync(targetDirectory+'/'+result.archiveDigest+'.json'));
   assert.equal(newMeta.summary.counts['bus-stop'],oldMeta.summary.counts['bus-stop']+14);assert.equal(newMeta.summary.counts.building,24161);assert.equal(newMeta.summary.counts['public-entrance'],24161);
   assert.deepEqual(newMeta.districts.filter(d=>!districts.includes(d.districtId)),oldMeta.districts.filter(d=>!districts.includes(d.districtId)));
   const bucketIds=result.changedBuckets.map(b=>b.bucket);assert.deepEqual(newMeta.buckets.filter(b=>!bucketIds.includes(b.bucket)),oldMeta.buckets.filter(b=>!bucketIds.includes(b.bucket)));
   const addedIds=new Set(supplemental.records.map(r=>r.id));
   for(const b of result.changedBuckets){
     const oldRecords=b.oldBucketDigest?JSON.parse(fs.readFileSync(sourceDirectory+'/'+b.oldBucketDigest+'.json')).records:[];
     const newRecords=JSON.parse(fs.readFileSync(targetDirectory+'/'+b.newBucketDigest+'.json')).records;
     assert.deepEqual(newRecords.filter(r=>!addedIds.has(r.id)),oldRecords);assert.equal(newRecords.length,oldRecords.length+b.addedRecords);
   }
   for(const d of districts){const a=oldMeta.districts.find(x=>x.districtId===d),b=newMeta.districts.find(x=>x.districtId===d);
     for(const k of Object.keys(a.groups).filter(k=>!['all','bus-stop'].includes(k)))assert.deepEqual(b.groups[k],a.groups[k]);}
   for(const r of supplemental.receipt.existingOriginalMarkers){const prior=old.readObject({...pin,kind:'bus-stop',id:r.id,expectedRecordDigest:r.recordDigest});assert.ok(prior);assert.deepEqual(next.readObject({...nextPin,kind:'bus-stop',id:r.id}),prior)}
   for(const r of supplemental.records){assert.equal(old.inspectId({...pin,id:r.id}),null);assert.deepEqual(next.readObject({...nextPin,kind:'bus-stop',id:r.id}),r);}
   for(const kind of ['building','public-entrance'])assert.deepEqual(next.readObject({...nextPin,kind,id:'road-965959729'}),old.readObject({...pin,kind,id:'road-965959729'}));
   const stale=validatePublicRegistryDependencies(next,before),stable=validatePublicRegistryDependencies(next,unchanged);
   assert.equal(stale.requiresFreshPin,true);assert.deepEqual(stale.staleObjects,[]);assert.deepEqual(stale.staleDistricts,['YD-XL-XLC-YX']);assert.equal(stable.requiresFreshPin,true);assert.deepEqual(stable.staleObjects,[]);assert.deepEqual(stable.staleDistricts,[]);
   // Fresh public pin may establish source marker presence, not re-label the
   // previously computed B route proof or infer transit is operating.
   const fresh=pinPublicRegistryDependencies(next,{objects:supplemental.records.map(r=>({id:r.id,kind:r.kind}))});assert.equal(validatePublicRegistryDependencies(next,fresh).valid,true);
   assert.equal(supplemental.receipt.freshOwnerRouteProofRequired,true);
   const checkId='stop241385845',d='YD-XL-XLC-YX',auth=()=>allow,oldHandler=createPublicRegistryHttpHandler(old,{authorize:auth}),newHandler=createPublicRegistryHttpHandler(next,{authorize:auth});
   server=http.createServer(async(req,res)=>{const url=new URL(req.url,'http://127.0.0.1'),handler=url.pathname.startsWith('/old/')?oldHandler:newHandler;
     const response=await handler(new Request('http://127.0.0.1'+url.pathname.replace(/^\/(old|new)/,'')+url.search,{headers:req.headers}));
     res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))});
   await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=(side,p)=>'http://127.0.0.1:'+server.address().port+'/'+side+'/shadow-registry/object?'+new URLSearchParams({...p,kind:'bus-stop',id:checkId});
   assert.equal((await fetch(url('old',pin))).status,404);assert.equal((await fetch(url('new',pin))).status,409);
   const response=await fetch(url('new',nextPin));assert.equal(response.status,200);assert.equal((await response.json()).id,checkId);
   const etag=response.headers.get('etag');assert.equal((await fetch(url('new',nextPin),{headers:{'if-none-match':etag}})).status,304);allow=false;
   assert.equal((await fetch(url('new',nextPin),{headers:{'if-none-match':etag}})).status,403);allow=true;await new Promise(resolve=>server.close(resolve));server=null;
   const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
   if(fs.existsSync(executablePath)){
     const m=createMapManifestReader(manifest),spatial=createSpatialReviewSource({readRegistry:()=>next,readMapManifest:m.readMapManifest,readMapShard:m.readMapShard,authorize:auth});
     const maps=createShadowMapHttpHandler(manifest,{authorize:auth}),ctrl=createCandidateConsole({currentVersion:'supplemented-bus',versions:[{key:'supplemented-bus',pin:nextPin,baseSnapshotDigest:'b'.repeat(64)}],
       call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:newHandler)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),authorizeOwner:()=>allow,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,spatialReview:spatial});
     web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
     const page=await browser.newPage({viewport:{width:390,height:850}});await page.goto(web.origin);await page.locator('#token').fill(web.token);
     const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
     await done('connect');await done('spatialIndex');await page.locator('#districtFilter').fill(d);await page.locator('#district').selectOption(d);await done('districtSelect');
     const refs=[];for(let offset=0;;){const p=next.readDistrict({...nextPin,districtId:d,kind:'bus-stop',offset,limit:200});refs.push(...p.records);if(p.nextOffset===null)break;offset=p.nextOffset}
     const position=refs.findIndex(r=>r.id===checkId);assert.ok(position>=0);
     await page.locator('#spatialKind').selectOption('bus-stop');await page.locator('#spatialLimit').fill('100');await done('spatialLoad');
     for(let offset=0;offset<Math.floor(position/100)*100;offset+=100)await done('spatialNext');
     const node=page.locator('#spatialGraph [data-object-id="'+checkId+'"]');assert.equal(await node.count(),1);await node.focus();await page.keyboard.press('Enter');
     const shown=JSON.parse(await page.locator('#spatialObject').textContent());assert.equal(shown.id,checkId);assert.deepEqual(shown.geometryKm.coordinates,[7890420/24000,8343729/24000]);assert.equal(shown.operatingStatus,null);
     await done('spatialZoomObject');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   }else t.diagnostic('Chromium unavailable; exact HTTP verified, browser not verified');
   assert.equal(verifyPublicRegistryArchive({directory:sourceDirectory,expectedArchiveDigest}).objectCount,70978);
   keep=!!fixture.outputDirectory;
   console.log(JSON.stringify({sourceReceiptDigest:supplemental.receipt.receiptDigest,actualCityCount:63,actualRouteCount:87,originalMarkers:161,existingUnchanged:147,
     originalMissing:14,archive:result,newDirectory:targetDirectory,actualChromium:fs.existsSync(executablePath),freshBProofRequired:true,formalOperatingTransit:null}));
 }finally{await browser?.close();await web?.close();if(server)await new Promise(resolve=>server.close(resolve));fs.rmSync(rejectDir,{recursive:true,force:true});if(!keep)fs.rmSync(targetDirectory,{recursive:true,force:true})}
});
