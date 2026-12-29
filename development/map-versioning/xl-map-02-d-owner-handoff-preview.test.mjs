import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {createCandidatePlanPreviewHandler} from './xl-map-02-d-plan-preview.mjs';
import {createCandidatePlanReader} from './xl-map-02-d-plan-reader.mjs';
import {readDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
const h=x=>createHash('sha256').update(x).digest('hex'),read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('actual D worksite/service preview → original E functional/economic read pages, back and missing/stale source', {skip:!process.env.XL_MAP_D_OWNER_HANDOFF_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_D_OWNER_HANDOFF_FIXTURE),raw=readFileSync(f.specializedDir+'/manifest.json','utf8'),baseProofJson=readFileSync(f.proof,'utf8'),proof=JSON.parse(baseProofJson),revision=proof.revision,districtId='YD-XL-XLC-YX',baseRow=proof.districts.find(r=>r.districtId===districtId);
 assert.equal(h(raw),f.specializedDigest);assert.equal(h(baseProofJson),f.baseProofDigest);
 const [AM,AB,EF,EE,EM,EO,EC]=await Promise.all([import('./xl-map-02-a-manifest.mjs'),import('./xl-map-02-a-boundary.mjs'),import('./xl-map-02-e-functional-capacity-policy.mjs'),import('./xl-map-02-e-economic-space-handoff.mjs'),import('./xl-map-02-e-mapped-workplace.mjs'),import('./xl-map-02-e-specialized-overlay.mjs'),import('./xl-map-02-e-candidate-combination.mjs')]);
 const manifest=AM.createMapManifest({regions:JSON.parse(read('../../design/world/regions.json')),boundaries:JSON.parse(read('../../design/world/administrative-boundaries.geojson')),spatialIndex:JSON.parse(read('../../design/world/spatial-index.json')),ruralIndex:ruralDistrictShards,revision}),mapReader=AM.createMapManifestReader(manifest),boundaryLocator=AB.createCandidateBoundaryLocator(manifest);
 const dPin={world:'YD',revision,manifestDigest:boundaryLocator.manifestDigest,archiveManifestDigest:f.specializedDigest,mapShardDigest:manifest.shards.find(s=>s.districtId===districtId).digest,districtId};
 const reader=createCandidatePlanReader({archiveManifestJson:raw,archiveManifestDigest:f.specializedDigest,...mapReader,boundaryLocator,readArchive:q=>readFileSync(f.specializedDir+'/'+q.districtId+'.json','utf8')});
 const catalog=EF.createFunctionalPolicyCatalog(),make=(dir,digest)=>EF.createFunctionalCapacitySource({manifestJson:readFileSync(dir+'/manifest.json','utf8'),manifestDigest:digest,catalog,readArchive:q=>readFileSync(dir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive});
 const s=make(f.specializedDir,f.specializedDigest),b=make(f.baseDir,f.baseDigest);
 // This one UI session reads only the selected region (not all 296 archives).
 const q=(src)=>({districtId,revision,policyDigest:catalog.digest,sourceDigest:src.references().find(x=>x.districtId===districtId).sourceDigest}),sRow=await s.readDistrict(q(s)),bRow=await b.readDistrict(q(b));assert.ok(sRow&&bRow);
 const baseProjection=EO.createSpecializedSpaceProjection({baseProofJson,baseProofDigest:f.baseProofDigest,revision});
 const obs=EM.collectMappedWorkplaceObservation(expand(region(simulate(0)),0,()=>{}),{revision}),mapRow=obs.districts.find(r=>r.districtId===districtId);
 const physicalJson=read('../society/world63-formal-physical-worksite-read-proof.json'),workforceJson=read('../society/world63-formal-workforce-capacity-read-proof.json'),physicalDigest=h(physicalJson),workforceDigest=h(workforceJson);
 const owner=EE.createHistoricalEconomyOwnerContext({physicalJson,physicalDigest,workforceJson,workforceDigest}),selection=EC.createCandidateCombination({baseSnapshotDigest:'a'.repeat(64),verifyStage:()=>false,resolvePhysicalReference:()=>null,readImpact:()=>null,readTransportBlock:()=>null});
 const bridge=EE.createEconomicSpaceHandoff({revision,mapObservation:obs,baseProofDigest:f.baseProofDigest,functionalPolicyDigest:catalog.digest,ownerContext:owner,readBaseDistrict:id=>id===districtId?baseRow:null,readFunctionalDistrict:id=>id===districtId?sRow:null,readCandidateGroup:selection.readGroup});
 const functionalPin={revision,baseProofDigest:f.baseProofDigest,specializedManifestDigest:f.specializedDigest,baseManifestDigest:f.baseDigest,policyDigest:catalog.digest},economicPin={revision,baseProofDigest:f.baseProofDigest,functionalPolicyDigest:catalog.digest,physicalDigest,workforceDigest};let sourcesAvailable=true,currentD=dPin,currentE=economicPin;
 const authorize=req=>req.headers.get('Authorization')==='Bearer isolated';
 const functional=EF.createFunctionalCapacityPreviewHandler({authorize:(req,q)=>authorize(req)&&q.districtId===districtId,readCurrentPin:()=>functionalPin,readFunctionalDistrict:id=>id===districtId?{specialized:sRow,base:bRow}:null,readBaseProjection:baseProjection.readDistrict,
  readBoundFunctionalDistrict:(id,p)=>id===districtId?{specialized:s.bindVerifiedDistrict(sRow,{expectedManifestDigest:p.specializedManifestDigest}),base:b.bindVerifiedDistrict(bRow,{expectedManifestDigest:p.baseManifestDigest})}:null,
  readBoundBaseProjection:(id,p)=>baseProjection.readBoundBaseScope(id,p.baseProofDigest),
  verifyFunctionalDistrict:(v,{districtId,pin})=>s.verifyBoundDistrict(v.specialized,{districtId,expectedManifestDigest:pin.specializedManifestDigest})&&b.verifyBoundDistrict(v.base,{districtId,expectedManifestDigest:pin.baseManifestDigest}),
  verifyBaseProjection:(v,{districtId,pin})=>baseProjection.verifyBoundBaseScope(v,{id:districtId,expectedProofDigest:pin.baseProofDigest})
 });
 const economic=EE.createEconomicSpaceHandoffHandler({authorize:(req,q)=>authorize(req)&&q.scopeId===districtId,readCurrentPin:()=>currentE,readDistrict:bridge.readDistrict,readCandidateScope:bridge.readCandidateScope});
 const dHandler=createCandidatePlanPreviewHandler({authorize:(req,p)=>authorize(req)&&p.districtId===districtId,readCurrentPin:()=>currentD,reader,readOwnerHandoffLinks:q=>{
  if(!sourcesAvailable||q.revision!==revision)return null;
  const links=[{kind:'functional-capacity',href:'/candidate-functional-capacity/preview?'+new URLSearchParams({districtId,...functionalPin})}];
  const r=mapRow.records.find(x=>x.plotId===q.buildingId);if(r)links.push({kind:'economic-space',href:'/candidate-economic-space-handoff/preview?'+new URLSearchParams({...economicPin,districtId,sector:r.sector,functionalDigest:sRow.digest,candidateDigest:selection.readGroup(districtId).digest})});return links;
 }});
 const server=createServer(async(req,res)=>{const wrapped=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers}),r=await(req.url.startsWith('/candidate-functional')?functional:req.url.startsWith('/candidate-economic')?economic:dHandler)(wrapped);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 const url='http://127.0.0.1:'+server.address().port+'/candidate-building-plan?'+new URLSearchParams(dPin);
 try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:{Authorization:'Bearer isolated'}});
  assert.equal((await page.goto(url)).status(),200);
  for(const [id,sectorName] of [['district-0-7','工业制造'],['district-0-4','医疗卫生']]){
   await page.getByRole('combobox').selectOption(id);await Promise.all([page.waitForURL(new RegExp('buildingId='+id)),page.getByRole('button',{name:'查看楼层'}).click()]);
   await Promise.all([page.waitForURL(/candidate-functional-capacity\/preview/),page.getByRole('link',{name:'查看本区功能房间容量情景'}).click()]);assert.ok(await page.getByText('专项功能模板政策',{exact:true}).isVisible());assert.equal(await page.locator('.track').count(),38);await page.goBack();
   assert.equal(await page.getByRole('combobox').inputValue(),id);
   await Promise.all([page.waitForURL(/candidate-economic-space-handoff\/preview/),page.getByRole('link',{name:'查看本行业经济空间约束'}).click()]);assert.match(await page.locator('h1').textContent(),new RegExp(sectorName));const body=await page.locator('body').textContent();assert.match(body,/4,627/);assert.match(body,/4,492/);assert.match(body,/当前正式就业、营业和GDP/);assert.match(body,/未知/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.goBack();assert.equal(await page.getByRole('combobox').inputValue(),id);
  }
  const oldEconomic=await page.getByRole('link',{name:'查看本行业经济空间约束'}).getAttribute('href');currentE={...economicPin,functionalPolicyDigest:'0'.repeat(64)};assert.equal((await page.goto(new URL(oldEconomic,url).href)).status(),409);currentE=economicPin;
  sourcesAvailable=false;await page.goto(url+'&buildingId=district-0-7');assert.ok(await page.getByRole('status').isVisible());assert.equal(await page.getByRole('link',{name:'查看本行业经济空间约束'}).count(),0);sourcesAvailable=true;await page.close();
 }}finally{await browser.close()}
 assert.equal(reader.stats().archiveReads,1);assert.equal(s.stats().archiveReads,1);assert.equal(b.stats().archiveReads,1);
 currentD={...dPin,mapShardDigest:'0'.repeat(64)};assert.equal((await fetch(url,{headers:{Authorization:'Bearer isolated'}})).status,409);
 console.log(JSON.stringify({districtId,worksites:2,viewports:[1280,390],dReads:reader.stats().archiveReads,sReads:s.stats().archiveReads,bReads:b.stats().archiveReads,physicalOwnerVersion:4627,workforceOwnerVersion:4492}));
 }finally{await new Promise(r=>server.close(r))}
});
