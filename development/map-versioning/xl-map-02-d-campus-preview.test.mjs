import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createCampusPreviewReader,createCampusPreviewHandler} from './xl-map-02-d-campus-preview.mjs';
const dir=process.env.XL_MAP_D_CAMPUS_DIR,sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('actual per-district campus archive preview and individual candidate building/level, no whole-country reads',{skip:!dir},async()=>{
 const manifest=JSON.parse(readFileSync(dir+'/manifest.json','utf8')),overlay=new Map(),reader=createCampusPreviewReader({manifest,expectedManifestDigest:manifest.digest,readArchive:q=>overlay.get(q.digest)??readFileSync(dir+'/'+q.districtId+'.json','utf8')});
 const d=manifest.districts.find(d=>d.districtId==='YD-XL-XLC-YX'),other=manifest.districts.find(x=>x.districtId!==d.districtId&&x.candidateCount>0),pin=reader.pin(d.districtId),otherPin=reader.pin(other.districtId);
 assert.equal(reader.stats().archiveReads,0);const idx=await reader.readIndex(pin);
 assert.ok(idx.candidates.length);assert.equal(reader.stats().archiveReads,1);
 const school=idx.candidates.find(c=>c.buildingId==='road-964043736'),b=school.buildings.find(b=>b.levels.length>=2)??school.buildings[0];
 assert.ok(await reader.readCampusSvg(pin,school.buildingId));assert.ok(await reader.readFloorSvg(pin,school.buildingId,b.candidateBuildingId,b.levels[0]));
 const cold=reader.stats();assert.equal(cold.archiveReads,1);
 for(let i=0;i<20;i++)assert.ok(await reader.readFloorSvg(pin,school.buildingId,b.candidateBuildingId,b.levels[0]));assert.equal(reader.stats().archiveReads,1);
 assert.equal(await reader.readCampus(otherPin,school.buildingId),null);assert.equal(reader.stats().archiveReads,2);
 // Explicit isolated content revision changes only one district; old pin and
 // stale boundary cannot be served. The archive is never written here.
 const next=structuredClone(manifest),ref=next.districts.find(r=>r.districtId===d.districtId),dr=JSON.parse(readFileSync(dir+'/'+d.districtId+'.json','utf8'));delete dr.digest;dr.isolatedRefreshLabel='test';dr.digest=sha(dr);overlay.set(dr.digest,JSON.stringify(dr));ref.digest=dr.digest;delete next.digest;next.digest=sha(next);
 reader.refresh(next,next.digest,manifest.digest);assert.equal(await reader.readIndex(pin),null);assert.ok(await reader.readIndex(reader.pin(other.districtId)));assert.equal(reader.stats().archiveReads,2);assert.ok(await reader.readIndex(reader.pin(d.districtId)));assert.equal(reader.stats().archiveReads,3);
 reader.refresh(manifest,manifest.digest,next.digest);assert.ok(await reader.readIndex(pin));assert.equal(reader.stats().archiveReads,4);
 let current=pin,allow=true,validLink=true,capacityHandler=null,policyDigest='1'.repeat(64);
 if(process.env.XL_MAP_D_CAMPUS_E==='1'){
  const {createCampusCapacityProjection,createCampusCapacityHandler}=await import('./xl-map-02-e-campus-capacity.mjs'),{createFunctionalPolicyCatalog}=await import('./xl-map-02-e-functional-capacity-policy.mjs'),{readCampusCandidateDistrict}=await import('./xl-map-02-d-multiparcel-campus.mjs'),catalog=createFunctionalPolicyCatalog();
  policyDigest=catalog.digest;
  const p=createCampusCapacityProjection({revision:manifest.revision,boundaryManifestDigest:manifest.boundaryManifestDigest,baseManifestDigest:manifest.baseManifestDigest,specializedManifestDigest:manifest.specializedManifestDigest,catalog,readDistrictArchive:q=>readFileSync(dir+'/'+q.districtId+'.json','utf8'),verifyDistrict:readCampusCandidateDistrict});
  await p.refresh(manifest,manifest.digest);
  const capPin={revision:pin.revision,campusManifestDigest:pin.campusManifestDigest,boundaryManifestDigest:pin.boundaryManifestDigest,policyDigest};
  capacityHandler=createCampusCapacityHandler({authorize:(req,q)=>req.headers.get('authorization')==='Bearer isolated'&&q.id===d.districtId,readCurrentPin:()=>capPin,readScope:p.readScope,verifyScope:p.verifyScope});
 }
 const handler=createCampusPreviewHandler({authorize:(req,q)=>req.headers.get('authorization')==='Bearer isolated'&&allow&&q.districtId===d.districtId,readCurrentPin:()=>current,reader,readCapacityLink:q=>'/candidate-campus-comparison/preview?'+new URLSearchParams({scopeId:q.districtId,revision:q.revision,boundaryManifestDigest:q.boundaryManifestDigest,campusManifestDigest:validLink?q.campusManifestDigest:'0'.repeat(64),policyDigest})});
 const server=createServer(async(req,res)=>{const result=await (req.url.startsWith('/candidate-campus-comparison')&&capacityHandler?capacityHandler:handler)(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-campus-plan',q='?'+new URLSearchParams({...pin,buildingId:school.buildingId}),headers={authorization:'Bearer isolated'},fq='?'+new URLSearchParams({...pin,buildingId:school.buildingId,candidateBuildingId:b.candidateBuildingId,level:b.levels[0]});
  assert.equal((await fetch(path+q)).status,403);assert.equal((await fetch(path+'/svg'+q,{headers})).status,200);assert.equal((await fetch(path+'/floor-svg'+fq,{headers})).status,200);
  const raw=await fetch(path+'/json'+q,{headers});assert.equal(raw.status,200);const data=await raw.json();assert.equal(data.sourceDistrictId,d.districtId);assert.equal(data.placement,null);assert.equal(data.actualOperatingCapacity,null);
  assert.equal((await fetch(path+'/floor-svg?'+new URLSearchParams({...pin,buildingId:school.buildingId,candidateBuildingId:'wrong',level:1}),{headers})).status,404);
  current={...pin,campusManifestDigest:'0'.repeat(64)};assert.equal((await fetch(path+q,{headers})).status,409);current=pin;
  validLink=false;assert.doesNotMatch(await (await fetch(path+q,{headers})).text(),/查看本区候选容量对照/);validLink=true;
  if(process.env.CHROMIUM_PATH){
   const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
   try{for(const width of [1280,390]){
    const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(path+'?'+new URLSearchParams(pin))).status(),200);
    await page.getByRole('combobox').selectOption(school.buildingId);await Promise.all([page.waitForURL(/buildingId=road-964043736/),page.getByRole('button',{name:'查看设施'}).click()]);
    assert.ok(await page.getByAltText('未放置多栋候选总平面').isVisible());await page.getByRole('navigation',{name:'候选楼栋'}).getByRole('link',{name:b.functionalGroup}).click();
    assert.ok(await page.getByAltText('未放置候选单层平面').isVisible());assert.ok(await page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0)));
    if(b.levels.length>1){await page.getByRole('link',{name:b.levels[1]+'层'}).click();assert.ok(await page.getByAltText('未放置候选单层平面').isVisible());}
    assert.ok(await page.getByText('查看本区候选容量对照').isVisible());if(capacityHandler){await page.getByText('查看本区候选容量对照').click();assert.match(await page.locator('body').textContent(),/不与单栋候选相加/);await page.goBack();assert.ok(await page.getByAltText('未放置候选单层平面').isVisible());}assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();
   }}finally{await browser.close()}
  }
 }finally{await new Promise(r=>server.close(r))}
 assert.equal(reader.stats().archiveReads,4);
 console.log(JSON.stringify({cold,final:reader.stats(),facility:school.buildingId,localBuilding:b.candidateBuildingId,levels:b.levels}));
});
