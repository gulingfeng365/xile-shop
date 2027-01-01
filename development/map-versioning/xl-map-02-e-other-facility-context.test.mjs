import test from 'node:test';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createOtherFacilityContext,createOtherFacilityContextHandler} from './xl-map-02-e-other-facility-context.mjs';
const dir=process.env.XL_MAP_E_OTHER_FACILITY_DIR;
test('actual authored D postal and lodging labelled slots stay independent from base denominator and unbound templates',{skip:!dir},async()=>{
 const {readOtherFacilityDistrict}=await import('./xl-map-02-d-other-facility-references.mjs'),manifest=JSON.parse(readFileSync(dir+'/manifest.json','utf8'));
 let reads=0;const p=createOtherFacilityContext({revision:manifest.revision,baseManifestDigest:manifest.baseManifestDigest,readDistrict:q=>{reads++;return readFileSync(dir+'/'+q.districtId+'.json','utf8')},verifyDistrict:readOtherFacilityDistrict});
 const pin={revision:manifest.revision,baseManifestDigest:manifest.baseManifestDigest,otherFacilityManifestDigest:manifest.digest},first=await p.refresh(manifest,manifest.digest);
 assert.equal(first.changedDistricts.length,296);assert.equal(first.touchedScopes.length,372);
 const g=p.readScope('YD',pin).group;assert.equal(g.sourceBuildings,7);assert.equal(g.alreadyInBase,6);assert.equal(g.independentAdditionalOriginalSources,1);assert.equal(g.unboundTemplates.length,7);assert.equal(g.actualPostalThroughput,null);assert.equal(g.actualGuestRooms,null);
 const postal=g.cohorts.find(r=>r.sourceProgramme==='postal-public-and-parcel-reference'),lodging=g.cohorts.find(r=>r.sourceProgramme==='lodging-labelled-frontage-reference');
 assert.equal(postal.observedSourceBuildings,1);assert.equal(postal.sourceFootprintM2,62);assert.equal(postal.candidateNamedSpaces.find(r=>r.use==='public-service-counter').candidateRooms,1);assert.equal(postal.candidateNamedSpaces.find(r=>r.use==='sorting-room').referenceAreaM2,50);
 assert.equal(lodging.observedSourceBuildings,6);assert.equal(lodging.sourceAuthoredLabelOnly,6);assert.equal(lodging.candidateNamedSpaces.find(r=>r.use==='single-guest-suite-reference').candidateRooms,12);assert.equal(lodging.candidateNamedSpaces.find(r=>r.use==='double-guest-suite-reference').candidateRooms,12);assert.equal(lodging.actualCapacity,null);
 const noSource=manifest.districts.find(d=>!d.authoredSourceCount).districtId;assert.ok(p.readScope(noSource,pin).group.cohorts.every(r=>r.candidateGrossM2===null));assert.equal(p.readScope(noSource,pin).group.actualFacilityCount,null);
 const same=await p.refresh(manifest,manifest.digest);assert.equal(same.changedDistricts.length,0);assert.equal(reads,296);await assert.rejects(()=>p.refresh(manifest,'0'.repeat(64)),/pin|mismatch/);
 assert.equal(p.readScope('YD',pin).group.digest,g.digest);
 let current=pin,stale=false;const old=p.readScope('YD',pin),handler=createOtherFacilityContextHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:()=>current,readScope:(id,pin)=>stale?old:p.readScope(id,pin),verifyScope:p.verifyScope});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-other-facility-context',q='?'+new URLSearchParams({scopeId:'YD',...pin}),headers={authorization:'Bearer isolated'};
  assert.equal((await fetch(path+q)).status,403);const resp=await fetch(path+q,{headers});assert.equal(resp.status,200);assert.equal((await resp.json()).group.digest,g.digest);assert.match((await fetch(path+'/export'+q,{headers})).headers.get('content-disposition'),/attachment/);
  current={...pin,otherFacilityManifestDigest:'0'.repeat(64)};stale=true;assert.equal((await fetch(path+q,{headers})).status,409);assert.equal((await fetch(path+'?'+new URLSearchParams({scopeId:'YD',...current}),{headers})).status,503);current=pin;stale=false;
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(path+'/preview'+q)).status(),200);assert.match(await page.locator('body').textContent(),/既计基础 6，补充旧原源 1/);assert.match(await page.locator('body').textContent(),/实际旅馆\/客房登记未核/);await page.getByRole('combobox').selectOption(noSource);await Promise.all([page.waitForURL(new RegExp('scopeId='+noSource)),page.getByRole('button',{name:'读取候选'}).click()]);assert.match(await page.locator('body').textContent(),/候选楼面 未知/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}}
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({digest:g.digest,sourceBuildings:g.sourceBuildings,alreadyBase:g.alreadyInBase,postal,lodging,reads}));
});
