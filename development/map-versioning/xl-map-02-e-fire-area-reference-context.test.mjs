import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createFireAreaReferenceContext,createFireAreaReferenceContextHandler} from './xl-map-02-e-fire-area-reference-context.mjs';
import {createFunctionalCapacitySource,createFunctionalCapacityProjection,createFunctionalPolicyCatalog} from './xl-map-02-e-functional-capacity-policy.mjs';
const f=JSON.parse(process.env.XL_MAP_E_FIRE_REFERENCE_FIXTURE??'null');
test('actual nationwide D area-only fire examples and original E retail/work/stock units are independent',{skip:!f},async()=>{
 const {readDistrictArchive}=await import('./xl-map-02-d-plan-archive.mjs'),{readFireAreaReferenceDistrict}=await import('./xl-map-02-d-fire-area-reference.mjs'),catalog=createFunctionalPolicyCatalog(),manifest=JSON.parse(readFileSync(f.fireDir+'/manifest.json','utf8'));
 const source=createFunctionalCapacitySource({manifestJson:readFileSync(f.specializedDir+'/manifest.json','utf8'),manifestDigest:f.specializedDigest,catalog,readArchive:q=>readFileSync(f.specializedDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive}),projection=createFunctionalCapacityProjection({revision:manifest.revision,kind:source.kind,policyDigest:catalog.digest});
 await projection.refresh({source,expectedManifestDigest:f.specializedDigest});
 let reads=0;const p=createFireAreaReferenceContext({revision:manifest.revision,sourceArchiveManifestDigest:f.specializedDigest,policyDigest:catalog.digest,readFireDistrict:q=>{reads++;return readFileSync(f.fireDir+'/'+q.districtId+'.json','utf8')},verifyFireDistrict:readFireAreaReferenceDistrict,readOriginalPolicyDistrict:projection.readBoundDistrict,verifyOriginalPolicyDistrict:projection.verifyBoundDistrict});
 const pin={revision:manifest.revision,sourceArchiveManifestDigest:f.specializedDigest,fireReferenceManifestDigest:manifest.digest,policyDigest:catalog.digest},first=await p.refresh(manifest,manifest.digest);
 assert.equal(first.changedDistricts.length,296);assert.equal(first.touchedScopes.length,372);
 const n=p.readScope('YD',pin).group;assert.equal(n.sourceFacilities,127);assert.equal(n.actualOccupancy,null);assert.equal(n.actualEmployment,null);assert.equal(n.actualExitCapacity,null);
 const expected={'mall-tenant-sales-A':[120,60],'mall-tenant-sales-B':[120,60],'factory-production':[3024,756],'factory-warehouse':[252,1890],'freight-stock':[252,1890]};
 for(const r of n.metrics){assert.deepEqual([r.externalFireAreaOnlyPersons.knownSubtotal,r.originalGameAreaScenarioUnits.knownSubtotal],expected[r.key]);assert.ok(r.differentMetricsNotConvertible);assert.equal(r.actualOccupancy,null);assert.equal(r.externalFireAreaOnlyPersons.completeTotal,null);}
 const same=await p.refresh(manifest,manifest.digest);assert.equal(same.changedDistricts.length,0);assert.equal(reads,296);assert.equal(source.stats().archiveReads,296);
 let current=pin,stale=false;const old=p.readScope('YD',pin),handler=createFireAreaReferenceContextHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:()=>current,readScope:(id,q)=>stale?old:p.readScope(id,q),verifyScope:p.verifyScope});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-fire-area-reference',q='?'+new URLSearchParams({scopeId:'YD',...pin}),headers={authorization:'Bearer isolated'},empty=manifest.districts.find(d=>!d.sourceFacilities).districtId;
  assert.equal((await fetch(path+q)).status,403);const resp=await fetch(path+q,{headers});assert.equal(resp.status,200);assert.equal((await resp.json()).group.digest,n.digest);assert.match((await fetch(path+'/export'+q,{headers})).headers.get('content-disposition'),/attachment/);
  current={...pin,fireReferenceManifestDigest:'0'.repeat(64)};stale=true;assert.equal((await fetch(path+q,{headers})).status,409);assert.equal((await fetch(path+'?'+new URLSearchParams({scopeId:'YD',...current}),{headers})).status,503);current=pin;stale=false;
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(path+'/preview'+q)).status(),200);assert.match(await page.locator('body').textContent(),/消防面积参考人数：3024/);assert.match(await page.locator('body').textContent(),/原游戏功能单位：756/);assert.equal(await page.getByRole('link',{name:'Approved Document B, Volume 2'}).getAttribute('href'),manifest.reference.documentUrl);await page.getByRole('combobox').selectOption(empty);await Promise.all([page.waitForURL(new RegExp('scopeId='+empty)),page.getByRole('button',{name:'读取参考'}).click()]);assert.match(await page.locator('body').textContent(),/消防面积参考人数：未知/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}}
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({digest:n.digest,metrics:n.metrics,reads,originalReads:source.stats().archiveReads}));
});
