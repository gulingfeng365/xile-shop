import test from 'node:test';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createCampusCapacityProjection,createCampusCapacityHandler} from './xl-map-02-e-campus-capacity.mjs';
import {createFunctionalPolicyCatalog} from './xl-map-02-e-functional-capacity-policy.mjs';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),dir=process.env.XL_MAP_E_CAMPUS_DIR;
test('actual countrywide D campus alternatives conserve capacity policy units; original singles never summed', {skip:!dir},async()=>{
 const {readCampusCandidateDistrict}=await import('./xl-map-02-d-multiparcel-campus.mjs');
 const manifest=JSON.parse(readFileSync(dir+'/manifest.json','utf8')),catalog=createFunctionalPolicyCatalog(),pin={revision:manifest.revision,campusManifestDigest:manifest.digest,boundaryManifestDigest:manifest.boundaryManifestDigest,policyDigest:catalog.digest};
 let reads=0;const changedArchive=new Map();
 const p=createCampusCapacityProjection({revision:manifest.revision,boundaryManifestDigest:manifest.boundaryManifestDigest,baseManifestDigest:manifest.baseManifestDigest,specializedManifestDigest:manifest.specializedManifestDigest,catalog,readDistrictArchive:q=>{reads++;return changedArchive.get(q.digest)??readFileSync(dir+'/'+q.districtId+'.json','utf8')},verifyDistrict:readCampusCandidateDistrict});
 const start=performance.now(),first=await p.refresh(manifest,manifest.digest);assert.equal(first.changedDistricts.length,296);assert.equal(first.touchedScopes.length,372);
 const national=p.readScope('YD',pin).group;assert.equal(national.candidateFacilities,1417);assert.equal(national.candidateBuildings,2835);assert.equal(national.candidatePresentDistricts,63);assert.ok(national.mutuallyExclusiveWithSingleBuildingAlternatives);assert.equal(national.actualCapacity,null);
 assert.ok(national.policies.every(x=>x.campusAreaScenarioUnits===x.referenceSingleBuildingAreaScenarioUnits));
 assert.ok(national.policies.length>=10);
 const d=manifest.districts.find(d=>d.candidateCount),empty=manifest.districts.find(d=>!d.candidateCount);
 assert.equal(p.readScope(empty.districtId,pin).group.areas.campusEnvelopeM2,null);assert.equal(p.readScope(d.districtId,pin).group.districtComparisons.length,d.candidateCount);
 const other=p.readScope(empty.districtId,pin).group.digest;
 const same=await p.refresh(manifest,manifest.digest);assert.equal(reads,296);assert.equal(same.changedDistricts.length,0);
 // Isolated source-pin change ONLY, not a new physical proposal, proves one
 // changed district + its three ancestors; rollback old exact source.
 const changed=structuredClone(manifest),ref=changed.districts.find(x=>x.districtId===d.districtId),archive=JSON.parse(readFileSync(dir+'/'+d.districtId+'.json','utf8'));
 delete archive.digest;archive.isolatedRevisionContext='test-only-change';archive.digest=sha(archive);ref.digest=archive.digest;delete changed.digest;changed.digest=sha(changed);changedArchive.set(archive.digest,JSON.stringify(archive));
 const refreshed=await p.refresh(changed,changed.digest);assert.deepEqual(refreshed.changedDistricts,[d.districtId]);assert.equal(refreshed.touchedScopes.length,4);assert.equal(reads,297);
 const changedPin={...pin,campusManifestDigest:changed.digest};assert.equal(p.readScope('YD',pin),null);assert.equal(p.readScope(empty.districtId,changedPin).group.digest,other);
 await p.refresh(manifest,manifest.digest);assert.equal(reads,298);assert.equal(p.readScope('YD',pin).group.digest,national.digest);
 await assert.rejects(()=>p.refresh(manifest,'0'.repeat(64)),/pin/);assert.equal(p.readScope('YD',pin).group.digest,national.digest);
 let current=pin,stale=false;
 const old=p.readScope('YD',pin),handler=createCampusCapacityHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:()=>current,readScope:(id,q)=>stale?old:p.readScope(id,q),verifyScope:p.verifyScope});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const origin='http://127.0.0.1:'+server.address().port,query='?'+new URLSearchParams({scopeId:'YD',...pin}),path=origin+'/candidate-campus-comparison',headers={authorization:'Bearer isolated'};
  assert.equal((await fetch(path+query)).status,403);
  const resp=await fetch(path+query,{headers});assert.equal(resp.status,200);assert.equal((await resp.json()).group.digest,national.digest);
  const exp=await fetch(path+'/export'+query,{headers});assert.match(exp.headers.get('content-disposition'),/attachment/);
  current=changedPin;stale=true;assert.equal((await fetch(path+query,{headers})).status,409);assert.equal((await fetch(path+'?'+new URLSearchParams({scopeId:'YD',...changedPin}),{headers})).status,503);current=pin;stale=false;
  if(process.env.CHROMIUM_PATH){
   const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
   try{for(const width of [1280,390]){
    const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});
    assert.equal((await page.goto(path+'/preview'+query)).status(),200);assert.match(await page.locator('body').textContent(),/不与单栋候选相加/);
    await page.getByRole('combobox').selectOption(empty.districtId);await Promise.all([page.waitForURL(new RegExp('scopeId='+empty.districtId)),page.getByRole('button',{name:'读取候选'}).click()]);
    assert.match(await page.locator('h1').textContent(),new RegExp(empty.districtId));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();
   }}finally{await browser.close()}
  }
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({elapsedMs:performance.now()-start,reads,nationalDigest:national.digest,sourceFacilities:national.candidateFacilities,candidateBuildings:national.candidateBuildings,areas:national.areas,policies:national.policies.length}));
});
