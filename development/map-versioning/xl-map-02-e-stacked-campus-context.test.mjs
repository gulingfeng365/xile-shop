import test from 'node:test';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFunctionalPolicyCatalog} from './xl-map-02-e-functional-capacity-policy.mjs';
import {createCampusCapacityProjection} from './xl-map-02-e-campus-capacity.mjs';
import {createStackedCampusComparisonContext,createStackedCampusComparisonHandler} from './xl-map-02-e-stacked-campus-context.mjs';
const f=JSON.parse(process.env.XL_MAP_E_STACKED_CAMPUS_FIXTURE??'null'),close=(a,b)=>Math.abs(a-b)<1e-5;
test('actual same original object, single-building/low-rise/stacked area policy comparisons; only matched alternatives compared',{skip:!f},async()=>{
 const {readCampusCandidateDistrict}=await import('./xl-map-02-d-multiparcel-campus.mjs'),low=JSON.parse(readFileSync(f.low+'/manifest.json','utf8')),stacked=JSON.parse(readFileSync(f.stacked+'/manifest.json','utf8')),catalog=createFunctionalPolicyCatalog();
 const overlay=new Map();let originalReads=0;const projection=(dir,m)=>createCampusCapacityProjection({revision:m.revision,boundaryManifestDigest:m.boundaryManifestDigest,baseManifestDigest:m.baseManifestDigest,specializedManifestDigest:m.specializedManifestDigest,catalog,readDistrictArchive:q=>{originalReads++;return overlay.get(q.digest)??readFileSync(dir+'/'+q.districtId+'.json','utf8')},verifyDistrict:readCampusCandidateDistrict});
 const l=projection(f.low,low),s=projection(f.stacked,stacked);await l.refresh(low,low.digest);await s.refresh(stacked,stacked.digest);assert.equal(originalReads,592);
 let groupReads=0;const p=createStackedCampusComparisonContext({revision:low.revision,boundaryManifestDigest:low.boundaryManifestDigest,policyDigest:catalog.digest,readLowRiseScope:(...a)=>{groupReads++;return l.readScope(...a)},verifyLowRiseScope:l.verifyScope,readStackedScope:(...a)=>{groupReads++;return s.readScope(...a)},verifyStackedScope:s.verifyScope});
 const q={revision:low.revision,boundaryManifestDigest:low.boundaryManifestDigest,lowRiseManifestDigest:low.digest,stackedManifestDigest:stacked.digest,policyDigest:catalog.digest},input={lowRiseManifest:low,stackedManifest:stacked,expectedLowRiseDigest:low.digest,expectedStackedDigest:stacked.digest};
 const first=await p.refresh(input);assert.equal(first.changedDistricts.length,296);assert.equal(first.touchedScopes.length,372);assert.equal(groupReads,592);
 const n=p.readScope('YD',q).group;
 assert.equal(n.sourceFacilities,1417);assert.equal(n.matchedStackedFacilities,1261);assert.equal(n.notApplicable,156);assert.equal(n.unresolved,0);assert.equal(n.stackedMultiLevelBuildings,2523);assert.ok(n.allThreeMutuallyExclusive);assert.equal(n.actualOriginalOrCandidateCapacity,null);assert.ok(n.roofNotAdditionalStorey);assert.ok(n.verticalCoreReserveIncludedInCommonArea);
 assert.ok(close(n.areas.groundDeltaM2,-288231.75));assert.ok(close(n.areas.envelopeDeltaM2,-850423.5));assert.ok(close(n.areas.grossDeltaM2,348191));assert.ok(n.policies.every(x=>x.referenceSingleBuildingAreaScenarioUnits===x.lowRiseAreaScenarioUnits&&x.lowRiseAreaScenarioUnits===x.stackedAreaScenarioUnits));
 const same=await p.refresh(input);assert.equal(same.changedDistricts.length,0);assert.equal(groupReads,592);assert.equal(originalReads,592);
 assert.equal(p.readScope('YD',{...q,stackedManifestDigest:low.digest}),null);await assert.rejects(()=>p.refresh({...input,expectedStackedDigest:low.digest}),/mismatch/);
 assert.equal(p.readScope('YD',q).group.digest,n.digest);
 const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),changed=structuredClone(stacked),d=changed.districts.find(d=>d.candidateCount),archive=JSON.parse(readFileSync(f.stacked+'/'+d.districtId+'.json','utf8')),other=stacked.districts.find(x=>x.districtId!==d.districtId),otherDigest=p.readScope(other.districtId,q).group.digest;
 // Isolated source context change, not a real construction or altered room.
 delete archive.digest;archive.isolatedRefresh='test-only';archive.digest=hash(archive);d.digest=archive.digest;overlay.set(d.digest,JSON.stringify(archive));delete changed.digest;changed.digest=hash(changed);
 await s.refresh(changed,changed.digest);const next=await p.refresh({...input,stackedManifest:changed,expectedStackedDigest:changed.digest});assert.deepEqual(next.changedDistricts,[d.districtId]);assert.equal(next.touchedScopes.length,4);assert.equal(originalReads,593);assert.equal(groupReads,594);
 const newPin={...q,stackedManifestDigest:changed.digest};assert.equal(p.readScope('YD',q),null);assert.equal(p.readScope(other.districtId,newPin).group.digest,otherDigest);
 await s.refresh(stacked,stacked.digest);await p.refresh(input);assert.equal(p.readScope('YD',q).group.digest,n.digest);assert.equal(originalReads,594);
 let current=q,stale=false;const old=p.readScope('YD',q),handler=createStackedCampusComparisonHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:()=>current,readScope:(id,pin)=>stale?old:p.readScope(id,pin),verifyScope:p.verifyScope});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-campus-three-way',query='?'+new URLSearchParams({scopeId:'YD',...q}),headers={authorization:'Bearer isolated'};
  assert.equal((await fetch(path+query)).status,403);const resp=await fetch(path+query,{headers});assert.equal(resp.status,200);assert.equal((await resp.json()).group.digest,n.digest);assert.match((await fetch(path+'/export'+query,{headers})).headers.get('content-disposition'),/attachment/);
  current=newPin;stale=true;assert.equal((await fetch(path+query,{headers})).status,409);assert.equal((await fetch(path+'?'+new URLSearchParams({scopeId:'YD',...newPin}),{headers})).status,503);current=q;stale=false;
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(path+'/preview'+query)).status(),200);assert.match(await page.locator('body').textContent(),/同源三方案 1261/);assert.match(await page.locator('body').textContent(),/叠层减增地面：-288231.75/);await page.getByRole('combobox').selectOption(d.districtId);await Promise.all([page.waitForURL(new RegExp('scopeId='+d.districtId)),page.getByRole('button',{name:'读取候选'}).click()]);assert.match(await page.locator('body').textContent(),/三套方案互斥/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}}
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({digest:n.digest,sourceFacilities:n.sourceFacilities,matched:n.matchedStackedFacilities,notApplicable:n.notApplicable,stackedBuildings:n.stackedBuildings,stackedStoreys:n.stackedCandidateStoreys,areas:n.areas,policies:n.policies.length,originalReads,groupReads}));
});
