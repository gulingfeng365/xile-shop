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
