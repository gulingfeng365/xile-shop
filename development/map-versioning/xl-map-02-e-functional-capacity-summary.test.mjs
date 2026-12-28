import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createFunctionalPolicyCatalog,createFunctionalCapacitySource,createFunctionalCapacityProjection} from './xl-map-02-e-functional-capacity-policy.mjs';
import {createFunctionalCapacitySummaryHandler} from './xl-map-02-e-functional-capacity-summary.mjs';
import {createNewHousingReadinessContext} from './xl-map-02-e-owner-review-report.mjs';
import {createSpecializedSpaceProjection} from './xl-map-02-e-specialized-overlay.mjs';
test('actual national 296 district cohorts, incremental parents, C new housing separate and browser scope/category navigation',{skip:!process.env.XL_MAP_E_FUNCTIONAL_SUMMARY_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_FUNCTIONAL_SUMMARY_FIXTURE),{readDistrictArchive}=await import('./xl-map-02-d-plan-archive.mjs'),{verifyNewHousingImpactExport}=await import(pathToFileURL(f.cModule).href),catalog=createFunctionalPolicyCatalog();
 const baseProofJson=readFileSync(f.proof,'utf8'),proof=JSON.parse(baseProofJson),revision=proof.revision;
 const make=(dir,digest,evidenceRefs=[])=>createFunctionalCapacitySource({manifestJson:readFileSync(dir+'/manifest.json','utf8'),manifestDigest:digest,catalog,readArchive:q=>readFileSync(dir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive,evidenceRefs,...(evidenceRefs.length?{readEvidence:()=>null}:{})});
 const s=make(f.specializedDir,f.specializedDigest),b=make(f.baseDir,f.baseDigest),ps=createFunctionalCapacityProjection({revision,kind:s.kind,policyDigest:catalog.digest}),pb=createFunctionalCapacityProjection({revision,kind:b.kind,policyDigest:catalog.digest});
 const started=performance.now(),[si,bi]=await Promise.all([ps.refresh({source:s,expectedManifestDigest:f.specializedDigest}),pb.refresh({source:b,expectedManifestDigest:f.baseDigest})]);assert.equal(si.changedGroups.length,372);assert.equal(bi.changedGroups.length,372);assert.equal(si.changed.length,296);assert.equal(bi.changed.length,296);const elapsed=performance.now()-started;
 for(const p of [ps,pb]){
  const national=p.readScope('YD');assert.equal(national.districtCount,296);assert.equal(national.readDistrictCount,296);assert.equal(national.formalCapacity,null);
  for(const [key,t] of Object.entries(national.policies)){
   const rows=proof.districts.map(d=>p.readDistrict(d.districtId).totals[key]);const known=rows.filter(r=>r.areaScenarioUnits!==null);
   assert.equal(t.metrics.areaScenarioUnits.knownDistricts,known.length);assert.equal(t.metrics.areaScenarioUnits.knownSubtotal,known.length?known.reduce((n,r)=>n+r.areaScenarioUnits,0):null);
   assert.equal(t.metrics.areaScenarioUnits.completeDistrictTotal,known.length===296?known.reduce((n,r)=>n+r.areaScenarioUnits,0):null);assert.equal(t.metrics.equipmentScenarioUnits.knownSubtotal,null);assert.equal(t.formalCapacity,null);
  }
 }
 const repeated=await ps.refresh({source:s,expectedManifestDigest:f.specializedDigest});assert.equal(repeated.sourceReads,0);assert.equal(repeated.changedGroups.length,0);
 const id='YD-XL-XLC-YX',other='YD-XL-XLC-SQ',beforeNational=ps.readScope('YD'),beforeOther=ps.readScope(other);
 const changed=make(f.specializedDir,f.specializedDigest,[{districtId:id,digest:'1'.repeat(64)}]),delta=await ps.refresh({source:changed,expectedManifestDigest:f.specializedDigest});assert.deepEqual(delta.changed,[id]);assert.deepEqual(delta.changedGroups,[id,'YD-XL-XLC','YD-XL','YD'].sort());assert.deepEqual(ps.readScope(other),beforeOther);assert.notEqual(ps.readScope('YD').digest,beforeNational.digest);assert.equal(changed.stats().archiveReads,1);
 const back=await ps.refresh({source:s,expectedManifestDigest:f.specializedDigest});assert.deepEqual(back.changed,[id]);assert.deepEqual(ps.readScope('YD'),beforeNational);
 const c=createNewHousingReadinessContext({verifyNewHousingImpactExport}),cExport=JSON.parse(readFileSync(f.cExport,'utf8'));assert.equal(c.refresh(cExport,f.cDigest).changed.length,296);assert.equal(c.refresh(cExport,f.cDigest).unchanged.length,296);
 const projection=createSpecializedSpaceProjection({baseProofJson,baseProofDigest:f.expectedProof,revision}),cpin={revision,manifestDigest:proof.mapManifestDigest,newHousingExportDigest:f.cDigest};
 const nationalC=c.readScope({id:'YD',pin:cpin});assert.equal(nationalC.readDistrictCount,296);assert.equal(nationalC.reviewedCandidatePlacements,0);assert.equal(nationalC.candidateBeds,0);assert.equal(nationalC.actualAvailable,null);
 const pin={revision,mapManifestDigest:proof.mapManifestDigest,baseProofDigest:f.expectedProof,baseManifestDigest:f.baseDigest,specializedManifestDigest:f.specializedDigest,policyDigest:catalog.digest,newHousingExportDigest:f.cDigest};let current=pin;
 let staleBinding=false;const staleFunctional={specialized:ps.readBoundScope('YD',pin.specializedManifestDigest),base:pb.readBoundScope('YD',pin.baseManifestDigest)},staleBase=projection.readBoundBaseScope('YD',pin.baseProofDigest),staleHousing=c.readBoundScope({id:'YD',pin:cpin});
 const handler=createFunctionalCapacitySummaryHandler({authorize:(req,q)=>req.headers.get('Authorization')==='Bearer scoped'&&['YD','YD-XL','YD-XL-XLC',id].includes(q.scopeId),readCurrentPin:()=>current,
  readFunctionalScope:(x,q)=>staleBinding?staleFunctional:{specialized:ps.readBoundScope(x,q.specializedManifestDigest),base:pb.readBoundScope(x,q.baseManifestDigest)},
  readBaseScope:(x,q)=>staleBinding?staleBase:projection.readBoundBaseScope(x,q.baseProofDigest),
  readNewHousingScope:(x,q)=>staleBinding?staleHousing:c.readBoundScope({id:x,pin:{revision:q.revision,manifestDigest:q.mapManifestDigest,newHousingExportDigest:q.newHousingExportDigest}}),
  verifyFunctionalScope:(v,{id,pin:q})=>ps.verifyBoundScope(v?.specialized,{id,expectedManifestDigest:q.specializedManifestDigest})&&pb.verifyBoundScope(v?.base,{id,expectedManifestDigest:q.baseManifestDigest}),
  verifyBaseScope:(v,{id,pin:q})=>projection.verifyBoundBaseScope(v,{id,expectedProofDigest:q.baseProofDigest}),
  verifyNewHousingScope:(v,{id,pin:q})=>c.verifyBoundScope(v,{id,pin:{revision:q.revision,manifestDigest:q.mapManifestDigest,newHousingExportDigest:q.newHousingExportDigest}})
 });
 const server=createServer(async(req,res)=>{const r=await handler(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const origin='http://127.0.0.1:'+server.address().port,query=new URLSearchParams({scopeId:'YD',programme:'all',...pin}),url=origin+'/candidate-functional-summary?'+query,headers={Authorization:'Bearer scoped'};
 assert.equal((await fetch(url)).status,403);const res=await fetch(url,{headers});assert.equal(res.status,200);const national=await res.json();assert.equal(national.model.modelPopulation,25000000);assert.equal(national.newHousing.actualAvailable,null);assert.equal(national.newHousing.reviewedCandidatePlacements,0);
 const exp=await fetch(url.replace('summary?','summary/export?'),{headers});assert.match(exp.headers.get('content-disposition'),/attachment/);assert.deepEqual(await exp.json(),national);
 const readsBefore=[s.stats().archiveReads,b.stats().archiveReads];
 if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:headers});assert.equal((await page.goto(url.replace('summary?','summary/preview?'))).status(),200);assert.equal(await page.locator('.track').count(),38);
  for(const scope of ['YD-XL','YD-XL-XLC',id]){
   await page.locator('select[name=scopeId]').selectOption(scope);await page.locator('select[name=programme]').selectOption('primary-school');
   await Promise.all([page.waitForURL(new RegExp('scopeId='+scope+'&')),page.getByRole('button',{name:'读取所选摘要'}).click()]);
   assert.equal(await page.locator('h1').textContent(),'功能容量情景 · '+scope);assert.equal(await page.locator('.track').count(),1);assert.ok(await page.getByText('独立C新建住宅审阅情景（不计入现有床位）',{exact:true}).isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }await page.close();
 }}finally{await browser.close()}}
 assert.deepEqual([s.stats().archiveReads,b.stats().archiveReads],readsBefore);
 // Same revision but different manifest content, identical district refs:
 // independent source binding changes; unaffected group content digest remains.
 const alternateJson=JSON.stringify({...JSON.parse(readFileSync(f.specializedDir+'/manifest.json','utf8')),isolatedTestTransportVersion:'same-revision-other-manifest'});
 const alternateDigest=createHash('sha256').update(alternateJson).digest('hex');
 const alternate=createFunctionalCapacitySource({manifestJson:alternateJson,manifestDigest:alternateDigest,catalog,readArchive:q=>readFileSync(f.specializedDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive});
 const staleValue=ps.readBoundScope('YD',pin.specializedManifestDigest),update=await ps.refresh({source:alternate,expectedManifestDigest:alternateDigest});assert.equal(update.sourceReads,0);assert.equal(update.changedGroups.length,0);assert.equal(ps.readScope('YD').digest,beforeNational.digest);assert.equal(ps.verifyBoundScope(staleValue,{id:'YD',expectedManifestDigest:alternateDigest}),false);
 current={...pin,specializedManifestDigest:alternateDigest};const alternateUrl=origin+'/candidate-functional-summary?'+new URLSearchParams({scopeId:'YD',programme:'all',...current});staleBinding=true;
 assert.equal((await fetch(alternateUrl,{headers})).status,503);staleBinding=false;assert.equal((await fetch(alternateUrl,{headers})).status,200);
 await ps.refresh({source:s,expectedManifestDigest:f.specializedDigest});current=pin;
 for(const k of ['baseManifestDigest','baseProofDigest','newHousingExportDigest']){
  current={...pin,[k]:'0'.repeat(64)};staleBinding=true;const u=origin+'/candidate-functional-summary?'+new URLSearchParams({scopeId:'YD',programme:'all',...current});assert.equal((await fetch(u,{headers})).status,503,k);
 }
 staleBinding=false;current={...pin,newHousingExportDigest:'0'.repeat(64)};assert.equal((await fetch(url,{headers})).status,409);
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({cohortInitialMs:elapsed,groupCount:si.changedGroups.length,baseGroups:bi.changedGroups.length,scopeDelta:delta.changedGroups,archiveChangeReads:changed.stats().archiveReads,oldHousingSeparate:newHousingCheck(nationalC),policyCount:catalog.policies().length}));
});
const newHousingCheck=c=>({districts:c.readDistrictCount,reviewed:c.reviewedCandidatePlacements,actual:c.actualAvailable});
