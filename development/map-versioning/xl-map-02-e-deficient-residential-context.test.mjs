import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {createDeficientResidentialProjection,createDeficientResidentialSummaryHandler} from './xl-map-02-e-deficient-residential-context.mjs';
test('actual full national C severe-deficient cohort; known design areas remain separate, formal unknown',{skip:!process.env.XL_MAP_E_DEFICIENT_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_DEFICIENT_FIXTURE),{verifyDeficientAreaExport}=await import(pathToFileURL(f.cModule).href),data=JSON.parse(readFileSync(f.cExport,'utf8'));
 const pin={revision:'df9f7d64ef055fa51ee71226381734b749f8b79e',mapManifestDigest:'f3650edd84f62293298d85b7b6a5efb2d315c417bad084a09e5a6995775d5044',deficientExportDigest:f.cDigest};
 const p=createDeficientResidentialProjection({verifyDeficientAreaExport,mapManifestDigest:pin.mapManifestDigest,expectedSourcePins:{mapRevision:pin.revision,A:'0338ecf57fc49577f5ffe0bc197eb32e21195dc3',B:'f392d7f7b97920711f3e04df659ea6c094a56c50',D:'025961aeeabdd789c3e0b16f415252e9f1035378',C:'4f163b32056a79e05fc97f4d801c243bf05919f2',actualScanRowsDigest:'f8f364af35e13877e8ee0b9cfb739f957b40bedfdecaddba231893aaec5c62f2'}});
 const first=p.refresh(data,f.cDigest);assert.equal(first.changed.length,296);assert.equal(first.changedGroups.length,372);
 const repeat=p.refresh(data,f.cDigest);assert.equal(repeat.changed.length,0);assert.equal(repeat.changedGroups.length,0);assert.equal(repeat.unchanged.length,296);
 const bound=p.readScope({id:'YD',pin}),v=bound.group;assert.equal(v.counts.deficientBuildings,10549);assert.equal(v.counts.sourceDeficientFloors,25698);assert.equal(v.counts.oldAddressCount,102792);assert.equal(v.counts.observedConflictFloors,25698);assert.equal(v.counts.zeroObservedConflictFloors,0);assert.equal(v.actualAvailable,null);assert.equal(v.actualLandRights,null);assert.equal(v.activationEligible,false);
 const tol=(x,y)=>assert.ok(Math.abs(x-y)<.02,`${x} != ${y}`);
 tol(v.scenarioAreas.selectedReferenceGrossM2.knownSubtotal,3932075.19);tol(v.scenarioAreas.minimumSupportedReferenceGrossM2.knownSubtotal,3886903.78);tol(v.scenarioAreas.additionalSameFloorM2.knownSubtotal,2328010.66);tol(v.scenarioAreas.addedGroundM2ByBuilding.knownSubtotal,929980.79);tol(v.scenarioAreas.family2ExclusiveReferenceGrossM2.knownSubtotal,12222721.33);
 assert.equal(v.familyReferenceMutuallyExclusive,true);assert.equal(v.addedGroundM2IsPerBuildingSumNotParcelUnion,true);
 const district=p.readScope({id:'YD-XL-XLC-YX',pin});assert.equal(district.group.counts.sourceDeficientFloors,348);assert.equal(district.group.actualAvailable,null);
 assert.throws(()=>p.refresh(data,'0'.repeat(64)),/owner proof/);assert.equal(p.readScope({id:'YD',pin:{...pin,deficientExportDigest:'0'.repeat(64)}}),null);
 let current=pin,stale=false;
 const handler=createDeficientResidentialSummaryHandler({authorize:(req,q)=>req.headers.get('Authorization')==='Bearer scoped'&&['YD','YD-XL','YD-XL-XLC','YD-XL-XLC-YX'].includes(q.scopeId),readCurrentPin:()=>current,readScope:q=>stale?bound:p.readScope(q),verifyScope:p.verifyBoundScope});
 const server=createServer(async(req,res)=>{const r=await handler(new Request('http://localhost'+req.url,{headers:req.headers,method:req.method}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const origin='http://127.0.0.1:'+server.address().port,q=new URLSearchParams({scopeId:'YD',...pin}),url=origin+'/candidate-residential-deficit-summary?'+q,headers={Authorization:'Bearer scoped'};
  assert.equal((await fetch(url)).status,403);assert.equal((await fetch(url,{headers})).status,200);
  const exp=await fetch(url.replace('summary?','summary/export?'),{headers});assert.equal(exp.status,200);assert.deepEqual(await exp.json(),bound);
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
   try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
    const page=await browser.newPage({viewport,extraHTTPHeaders:headers});assert.equal((await page.goto(url.replace('summary?','summary/preview?'))).status(),200);assert.ok(await page.getByText('原严重不足样本及候选观察冲突',{exact:true}).isVisible());assert.ok(await page.getByText('实际权利与供应',{exact:true}).isVisible());
    await page.getByRole('combobox').selectOption('YD-XL-XLC-YX');await Promise.all([page.waitForURL(/scopeId=YD-XL-XLC-YX/),page.getByRole('button',{name:'读取所选摘要'}).click()]);assert.match(await page.locator('body').textContent(),/348/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();
   }}finally{await browser.close()}
  }
  current={...pin,deficientExportDigest:'0'.repeat(64)};stale=true;assert.equal((await fetch(origin+'/candidate-residential-deficit-summary?'+new URLSearchParams({scopeId:'YD',...current}),{headers})).status,503);
  assert.equal((await fetch(url,{headers})).status,409);
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({districts:v.readDistrictCount,groups:first.changedGroups.length,counts:v.counts,scenarioAreas:v.scenarioAreas,actual:v.actualAvailable,cohortDigest:v.digest}));
});
