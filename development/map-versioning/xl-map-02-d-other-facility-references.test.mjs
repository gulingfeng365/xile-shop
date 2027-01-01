import test from 'node:test';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createUnboundOtherFacilityTemplates,reviewUnboundOtherFacilityBinding,buildOtherFacilityIndex,readOtherFacilityDistrict} from './xl-map-02-d-other-facility-references.mjs';
import {validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const f=JSON.parse(process.env.XL_MAP_D_OTHER_FACILITY_FIXTURE??'null');
test('unbound categories have functional geometry only and no source ID, land rights or actual capacity',()=>{
 const t=createUnboundOtherFacilityTemplates();assert.equal(t.length,7);
 for(const p of t){assert.equal(p.sourceBuildingId,null);assert.equal(p.sourceDistrictId,null);assert.equal(p.sourceFootprintRectWorld,null);assert.equal(p.ownerBinding,null);assert.equal(p.actualOperatingCapacity,null);assert.ok(p.plan.unplacedAlternative.levelPlans.every(validateFloorGeometry));assert.equal(reviewUnboundOtherFacilityBinding(p).status,'blocked');assert.equal(reviewUnboundOtherFacilityBinding(p,{sourceReceipt:{name:'hotel'},verifySourceReceipt:()=>true}).status,'blocked');assert.equal(reviewUnboundOtherFacilityBinding({...p,sourceBuildingId:'fake'}),null)}
});
test('original authored postal core and six lodging-labelled adjacent retail slots across original national source', {skip:!f},async()=>{
 const coreCity=simulate(0),baseRegion=region(coreCity),map=expand(baseRegion,0,()=>{}),rows=[];
 if(f.output)mkdirSync(f.output,{recursive:true});
 const m=await buildOtherFacilityIndex({map,baseRegion,coreCity,revision:'df9f7d64ef055fa51ee71226381734b749f8b79e',baseManifestJson:readFileSync(f.base+'/manifest.json','utf8'),expectedBaseManifestDigest:f.baseDigest,readBaseArchive:q=>readFileSync(f.base+'/'+q.districtId+'.json','utf8'),writeDistrict:d=>{rows.push(...d.sourceRows);if(f.output)writeFileSync(f.output+'/'+d.districtId+'.json',JSON.stringify(d))}});
 assert.equal(m.districts.length,296);assert.equal(rows.length,7);assert.equal(rows.filter(r=>r.priorBaseCohort).length,6);assert.equal(rows.filter(r=>r.priorBaseCohort===null).length,1);
 const post=rows.find(r=>r.id==='plot-ginkgo-006');assert.ok(post);assert.equal(post.sourceAuthoredSlot.authoredPlotIndex,5);assert.equal(post.originalMappedUse,'civic');assert.equal(post.sourceFootprintM2,62);
 const lodge=rows.filter(r=>r.programme==='lodging-labelled-frontage-reference');assert.equal(lodge.length,6);assert.ok(lodge.every(r=>r.sourceAuthoredSlot.sourceLabelOnly&&r.originalMappedUse==='retail'&&r.priorBaseCohort.sourceProgramme==='shop'));
 for(const r of rows){assert.equal(r.actualUse,null);assert.equal(r.actualOperatingCapacity,null);assert.equal(r.actualEquipment,null);assert.equal(r.plan.originalDoorId,r.id);assert.equal(r.entranceReference.publicSourceDoorId,r.id);assert.ok([...r.plan.existingPlateFloorPlans,...r.plan.unplacedAlternative?.levelPlans??[]].every(validateFloorGeometry));assert.equal(r.entranceReference.actualExternalServiceRoute,null);if(r.entranceReference.localServiceOpeningReference)assert.equal(r.entranceReference.localServiceOpeningReference.newOriginalMapDoorId,null)}
 if(f.specialized&&f.typed){
  const sha=x=>createHash('sha256').update(x).digest('hex'),{readDistrictArchive}=await import('./xl-map-02-d-plan-archive.mjs'),{readSectorTaggedDistrictArchive}=await import('./xl-map-02-d-sector-tagged-facility-archive.mjs');
  for(const [dir,digest,decode] of [[f.specialized,f.specializedDigest,readDistrictArchive],[f.typed,f.typedDigest,readSectorTaggedDistrictArchive]]){
   const raw=readFileSync(dir+'/manifest.json','utf8'),m=JSON.parse(raw);assert.equal(sha(raw),digest);
   for(const districtId of new Set(rows.map(r=>r.districtId))){const r=m.districts.find(r=>r.districtId===districtId),a=decode(readFileSync(dir+'/'+districtId+'.json','utf8'),r.digest);assert.ok(a);assert.ok(!a.plans.some(p=>rows.some(x=>x.id===p.id)))}
  }
 }
 if(f.output){const d=m.districts.find(d=>d.authoredSourceCount),q={manifest:m,expectedManifestDigest:m.digest,districtId:d.districtId,json:readFileSync(f.output+'/'+d.districtId+'.json','utf8')};assert.ok(readOtherFacilityDistrict(q));assert.equal(readOtherFacilityDistrict({...q,expectedManifestDigest:'0'.repeat(64)}),null);writeFileSync(f.output+'/manifest.json',JSON.stringify(m));writeFileSync(f.output+'/examples.json',JSON.stringify(rows));}
 console.log(JSON.stringify({digest:m.digest,districts:m.districts.filter(d=>d.authoredSourceCount).map(d=>({district:d.districtId,count:d.authoredSourceCount})),postal:post.id,lodging:lodge.map(r=>r.id),templates:m.templates.map(t=>t.programme)}));
});

test('actual postal and lodging source plus unbound template browser selection keeps scope explicit',{skip:!f?.output||!process.env.CHROMIUM_PATH},async()=>{
 const {createOtherFacilityPreviewHandler}=await import('./xl-map-02-d-other-facility-preview.mjs'),manifest=JSON.parse(readFileSync(f.output+'/manifest.json','utf8')),pin=districtId=>({revision:manifest.revision,manifestDigest:manifest.digest,districtId}),handler=createOtherFacilityPreviewHandler({manifest,expectedManifestDigest:manifest.digest,authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:pin,readDistrict:q=>readFileSync(f.output+'/'+q.districtId+'.json','utf8')});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-other-facility-reference',postal=pin('YD-XL-XLC-YX'),lodge=pin('YD-XL-03-D01'),headers={authorization:'Bearer isolated'},pq='?'+new URLSearchParams({...postal,buildingId:'plot-ginkgo-006',level:1});
  assert.equal((await fetch(path+pq)).status,403);assert.equal((await fetch(path+'/svg'+pq,{headers})).status,200);assert.equal((await fetch(path+'?'+new URLSearchParams({...lodge,buildingId:'plot-ginkgo-006',level:1}),{headers})).status,404);
  const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{for(const width of [1280,390]){
   const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});
   assert.equal((await page.goto(path+pq)).status(),200);assert.match(await page.locator('body').textContent(),/未核实际邮政业务/);assert.ok(await page.getByAltText('未获批准的功能参考平面').isVisible());
   assert.equal((await page.goto(path+'?'+new URLSearchParams({...lodge,buildingId:'road-907051367',level:2}))).status(),200);assert.match(await page.locator('body').textContent(),/不代表实际旅馆业务/);
   await page.getByRole('combobox',{name:'无源参考模板'}).selectOption('reference-template:vehicle-sales-service-reference');await Promise.all([page.waitForURL(/templateId=reference-template/),page.getByRole('button',{name:'查看无源模板'}).click()]);
   await page.getByRole('link',{name:'1层'}).click();assert.match(await page.locator('body').textContent(),/没有原建筑ID、地址或原地块/);assert.ok(await page.getByAltText('未获批准的功能参考平面').isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();
  }}finally{await browser.close()}
 }finally{await new Promise(r=>server.close(r))}
});
