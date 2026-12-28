import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createCampusPreviewReader,createCampusPreviewHandler} from './xl-map-02-d-campus-preview.mjs';
import {createCampusRoadContext} from './xl-map-02-d-campus-road-context.mjs';
const f=JSON.parse(process.env.XL_MAP_D_CAMPUS_ROAD_FIXTURE??'null'),sha=x=>createHash('sha256').update(x).digest('hex');
test('actual B source bus marker and registry gap shown without granting new campus entrances',{skip:!f},async()=>{
 const {compactCampusExternalSummary}=await import(f.bDir?pathToFileURL(f.bDir+'/xl-map-02-b-campus-external-review.mjs').href:new URL('./xl-map-02-b-campus-external-review.mjs',import.meta.url).href);
 const summaryJson=readFileSync(f.roadDir+'/summary.json','utf8'),compact=readFileSync(f.compact,'utf8');assert.equal(sha(summaryJson),f.roadDigest);assert.equal(sha(compact),f.compactDigest);
 const manifest=JSON.parse(readFileSync(f.campusDir+'/manifest.json','utf8')),reader=createCampusPreviewReader({manifest,expectedManifestDigest:manifest.digest,readArchive:q=>readFileSync(f.campusDir+'/'+q.districtId+'.json','utf8')});
 const road=createCampusRoadContext({summaryJson,expectedSummaryDigest:f.roadDigest,readDistrictEvidence:q=>readFileSync(f.roadDir+'/'+q.districtId+'.json','utf8'),verifyOwnerSummary:(s,d)=>d===f.roadDigest&&isDeepStrictEqual(compactCampusExternalSummary(s),JSON.parse(compact))});
 const pin=districtId=>({...reader.pin(districtId),roadEvidenceDigest:f.roadDigest}),d=pin('YD-XL-02-D01'),industrial=await reader.readCampus(d,'district-1-7'),logistics=await reader.readCampus(d,'district-1-8'),p=await road.read(d,industrial),l=await road.read(d,logistics);
 assert.ok(p&&l);assert.equal(p.originalBusMarkerProof.stationId,'stop222703473');assert.ok(Math.abs(p.originalBusMarkerProof.distanceMetres-22.9146)<.01);assert.ok(Math.abs(l.originalBusMarkerProof.distanceMetres-5.9512)<.01);assert.equal(p.originalBusMarkerProof.actualBoardingPermission,null);assert.equal(p.actualRoadAccess,null);assert.equal(p.newTwoEntranceProof,false);assert.equal(road.stats().reads,1);
 const mallPin=pin('YD-XL-XLC-YX'),mall=await reader.readCampus(mallPin,'road-965959729'),m=await road.read(mallPin,mall);assert.ok(m);assert.equal(m.originalMapSourceVerified,true);assert.equal(m.originalPublicRegistryVerified,false);assert.equal(m.reason,'original-public-campus-source-pin-unverified');assert.equal(m.actualLandRights,null);
 assert.equal(await road.read({...d,roadEvidenceDigest:'0'.repeat(64)},industrial),null);assert.equal(await road.read(d,{...industrial,digest:'0'.repeat(64)}),null);
 let rotate=false;const handler=createCampusPreviewHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:id=>({...pin(id),...(rotate?{roadEvidenceDigest:'0'.repeat(64)}:{})}),reader,roadContext:road});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-campus-plan',q='?'+new URLSearchParams({...d,buildingId:industrial.sourceBuildingId}),mq='?'+new URLSearchParams({...mallPin,buildingId:mall.sourceBuildingId}),headers={authorization:'Bearer isolated'};
  assert.equal((await fetch(path+q)).status,403);assert.match(await (await fetch(path+q,{headers})).text(),/22.91m/);assert.match(await (await fetch(path+mq,{headers})).text(),/原A公开目录：未核/);
  rotate=true;assert.equal((await fetch(path+q,{headers})).status,409);rotate=false;
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(path+q)).status(),200);assert.match(await page.locator('body').textContent(),/新双入口未核/);assert.match(await page.locator('body').textContent(),/22.91m/);await page.getByRole('combobox').selectOption(logistics.sourceBuildingId);await Promise.all([page.waitForURL(/buildingId=district-1-8/),page.getByRole('button',{name:'查看设施'}).click()]);assert.match(await page.locator('body').textContent(),/5.95m/);assert.equal((await page.goto(path+mq)).status(),200);assert.match(await page.locator('body').textContent(),/原A公开目录：未核/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}}
 }finally{await new Promise(r=>server.close(r))}
 assert.equal(road.stats().reads,2);
 console.log(JSON.stringify({industrial:p.originalBusMarkerProof,logistics:l.originalBusMarkerProof,commercialRegistryVerified:m.originalPublicRegistryVerified,roadStats:road.stats(),campusStats:reader.stats()}));
});
const refresh=JSON.parse(process.env.XL_MAP_D_CAMPUS_ROAD_REFRESH_FIXTURE??'null');
test('current A32/B29 source registry renewal keeps B27 historical and never creates actual campus doors',{skip:!f||!refresh},async()=>{
 const B=await import(pathToFileURL(refresh.bDir+'/xl-map-02-b-source-registry-refresh.mjs').href),oldB=await import(pathToFileURL(refresh.bDir+'/xl-map-02-b-campus-external-review.mjs').href);
 const raw=readFileSync(refresh.roadDir+'/summary.json','utf8'),compact=readFileSync(refresh.compact,'utf8'),oldRaw=readFileSync(f.roadDir+'/summary.json','utf8'),oldCompact=readFileSync(f.compact,'utf8');
 assert.equal(sha(raw),refresh.digest);assert.equal(sha(compact),refresh.compactDigest);
 const m=JSON.parse(readFileSync(f.campusDir+'/manifest.json','utf8')),reader=createCampusPreviewReader({manifest:m,expectedManifestDigest:m.digest,readArchive:q=>readFileSync(f.campusDir+'/'+q.districtId+'.json','utf8')});
 const old=createCampusRoadContext({summaryJson:oldRaw,expectedSummaryDigest:f.roadDigest,readDistrictEvidence:q=>readFileSync(f.roadDir+'/'+q.districtId+'.json','utf8'),verifyOwnerSummary:(s,d)=>d===f.roadDigest&&isDeepStrictEqual(oldB.compactCampusExternalSummary(s),JSON.parse(oldCompact))});
 const current=createCampusRoadContext({summaryJson:raw,expectedSummaryDigest:refresh.digest,readDistrictEvidence:q=>readFileSync(refresh.roadDir+'/'+q.districtId+'.json','utf8'),verifyOwnerSummary:(s,d)=>d===refresh.digest&&isDeepStrictEqual(B.compactOriginalRegistryRefreshSummary(s).summary,JSON.parse(compact))});
 const q=(districtId,p=refresh.digest)=>({...reader.pin(districtId),roadEvidenceDigest:p});
 const summary=JSON.parse(raw),result=[];
 for(const e of summary.campus.newProofs){
  const p=q(e.districtId),c=await reader.readCampus(p,e.sourceBuildingId),next=await current.read(p,c),prior=await old.read(q(e.districtId,f.roadDigest),c);
  assert.ok(next&&prior);assert.equal(prior.originalBusMarkerProof,null);assert.equal(next.originalBusMarkerProof.stationId,e.originalConnection.stationId);assert.equal(next.originalBusMarkerProof.distanceMetres,e.originalConnection.walk.distanceMetres);assert.equal(next.newTwoEntranceProof,false);assert.equal(next.actualRoadAccess,null);
  result.push({id:e.sourceBuildingId,station:next.originalBusMarkerProof.stationId,distance:next.originalBusMarkerProof.distanceMetres});
 }
 const mallPin=q('YD-XL-XLC-YX'),mall=await reader.readCampus(mallPin,'road-965959729'),previous=await old.read(q('YD-XL-XLC-YX',f.roadDigest),mall),next=await current.read(mallPin,mall);
 assert.equal(previous.originalPublicRegistryVerified,false);assert.equal(next.originalPublicRegistryVerified,true);assert.equal(next.newTwoEntranceProof,false);assert.equal(next.actualLandRights,null);
 assert.equal(await current.read(q('YD-XL-XLC-YX',f.roadDigest),mall),null);
 for(const id of ['district-1-7','district-1-8']){const q0=q('YD-XL-02-D01'),c=await reader.readCampus(q0,id),before=await old.read(q('YD-XL-02-D01',f.roadDigest),c),after=await current.read(q0,c);assert.equal(before.originalBusMarkerProof.distanceMetres,after.originalBusMarkerProof.distanceMetres);}
 let generation=refresh.digest;
 const dispatch={read:(pin,c)=>pin.roadEvidenceDigest===refresh.digest?current.read(pin,c):old.read(pin,c)},handler=createCampusPreviewHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:id=>q(id,generation),reader,roadContext:dispatch});
 const server=createServer(async(req,res)=>{const response=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-campus-plan',url=path+'?'+new URLSearchParams({...mallPin,buildingId:mall.sourceBuildingId}),oldUrl=path+'?'+new URLSearchParams({...q('YD-XL-XLC-YX',f.roadDigest),buildingId:mall.sourceBuildingId}),headers={authorization:'Bearer isolated'};
  assert.equal((await fetch(oldUrl,{headers})).status,409);assert.match(await (await fetch(url,{headers})).text(),/当前原登记证据更新/);
  generation=f.roadDigest;assert.match(await (await fetch(oldUrl,{headers})).text(),/历史原登记证据/);generation=refresh.digest;
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(url)).status(),200);assert.match(await page.locator('body').textContent(),/原A公开目录：已核/);const e=summary.campus.newProofs[0];assert.equal((await page.goto(path+'?'+new URLSearchParams({...q(e.districtId),buildingId:e.sourceBuildingId}))).status(),200);assert.match(await page.locator('body').textContent(),/原门到原公交站标记/);assert.match(await page.locator('body').textContent(),/新双入口未核/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}}
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({currentRegistry:summary.registryDigest,historyRegistry:summary.campus.oldRegistryDigest,sourceProofs:result,currentReads:current.stats(),historyReads:old.stats()}));
});
