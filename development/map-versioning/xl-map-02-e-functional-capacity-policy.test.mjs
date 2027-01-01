import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createFunctionalPolicyCatalog,planningFunctionalPolicies,createFunctionalCapacitySource,createFunctionalCapacityProjection,createFunctionalCapacityPreviewHandler} from './xl-map-02-e-functional-capacity-policy.mjs';
import {createSpecializedSpaceProjection} from './xl-map-02-e-specialized-overlay.mjs';
const h=x=>createHash('sha256').update(x).digest('hex');
test('explicit per-use policy catalogue keeps distinct units and rejects overlap',()=>{
 const p=planningFunctionalPolicies(),catalog=createFunctionalPolicyCatalog(p);assert.equal(new Set(p.filter(x=>x.archiveKind==='specialized-additive').map(x=>x.programme)).size,22);assert.equal(p.length,38);
 assert.throws(()=>createFunctionalPolicyCatalog([...p,p[0]]),/overlapping/);
 assert.equal(catalog.forProgramme('base','terminal')[0].roomUse,'waiting');assert.equal(catalog.forProgramme('specialized-additive','hospital-outpatient-and-ward').length,3);assert.equal(catalog.forProgramme('specialized-additive','not-configured').length,0);
});
test('actual nationwide D archives, exact functional room scenario HTTP and browser',{skip:!process.env.XL_MAP_E_FUNCTIONAL_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_FUNCTIONAL_FIXTURE),catalog=createFunctionalPolicyCatalog(),{readDistrictArchive}=await import('./xl-map-02-d-plan-archive.mjs');
 const baseProofJson=readFileSync(f.proof,'utf8'),proof=JSON.parse(baseProofJson),revision=proof.revision;
 const make=(dir,manifestDigest,evidenceRefs=[])=>createFunctionalCapacitySource({manifestJson:readFileSync(dir+'/manifest.json','utf8'),manifestDigest,catalog,readArchive:q=>readFileSync(dir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive,evidenceRefs,...(evidenceRefs.length?{readEvidence:()=>null}:{})});
 const s=make(f.specializedDir,f.specializedDigest),b=make(f.baseDir,f.baseDigest);
 const projS=createFunctionalCapacityProjection({revision,kind:s.kind,policyDigest:catalog.digest}),projB=createFunctionalCapacityProjection({revision,kind:b.kind,policyDigest:catalog.digest});
 const started=performance.now(),[sResult,bResult]=await Promise.all([projS.refresh({source:s,expectedManifestDigest:f.specializedDigest}),projB.refresh({source:b,expectedManifestDigest:f.baseDigest})]);
 assert.equal(sResult.changed.length,296);assert.equal(bResult.changed.length,296);assert.deepEqual(sResult.blocked,[]);assert.deepEqual(bResult.blocked,[]);
 const elapsed=performance.now()-started;
 const report={};for(const [kind,p] of [['specialized',projS],['base',projB]]){
  const totals={};for(const r of proof.districts){const observed=p.readDistrict(r.districtId);assert.equal(observed.formalCapacity,null);
   for(const t of Object.values(observed.totals)){const q=totals[t.policy.policyId]??={matchedBuildings:0,knownAreaBuildings:0,areaScenarioUnits:null,knownDistricts:0};q.matchedBuildings+=t.matchedBuildings;q.knownAreaBuildings+=t.knownAreaBuildings;if(t.areaScenarioUnits!==null){q.knownDistricts++;q.areaScenarioUnits=(q.areaScenarioUnits??0)+t.areaScenarioUnits;}assert.equal(t.equipmentScenarioUnits,null);assert.equal(t.fullyCheckedScenarioUnits,null);assert.equal(t.formalCapacity,null);}
  } report[kind]=totals;
 }
 const id='YD-XL-XLC-YX',target=projS.readDistrict(id),repeat=await projS.refresh({source:s,expectedManifestDigest:f.specializedDigest});assert.equal(repeat.unchanged.length,296);assert.equal(repeat.sourceReads,0);
 // Isolated version-change mechanism, no fabricated equipment records: one
 // district evidence ref intentionally unavailable. All actual capacity stays null.
 const changed=make(f.specializedDir,f.specializedDigest,[{districtId:id,digest:'1'.repeat(64)}]),delta=await projS.refresh({source:changed,expectedManifestDigest:f.specializedDigest});assert.deepEqual(delta.changed,[id]);assert.equal(delta.unchanged.length,295);assert.equal(changed.stats().archiveReads,1);assert.equal(projS.readDistrict(id).totals[Object.keys(target.totals)[0]].formalCapacity,null);
 const blockedSource={...changed,references:()=>changed.references().map(r=>r.districtId===id?{...r,sourceDigest:'2'.repeat(64)}:r),readDistrict:async()=>null};const refused=await projS.refresh({source:blockedSource,expectedManifestDigest:f.specializedDigest});assert.deepEqual(refused.blocked,[id]);assert.equal(projS.readDistrict(id),null);
 const again=await projS.refresh({source:s,expectedManifestDigest:f.specializedDigest});assert.deepEqual(again.changed,[id]);assert.deepEqual(projS.readDistrict(id),target);
 const projection=createSpecializedSpaceProjection({baseProofJson,baseProofDigest:f.expectedProof,revision});
 const pin={revision,baseProofDigest:f.expectedProof,specializedManifestDigest:f.specializedDigest,baseManifestDigest:f.baseDigest,policyDigest:catalog.digest};let current=pin,reads=0;
 const oldBound={specialized:projS.readBoundDistrict(id,pin.specializedManifestDigest),base:projB.readBoundDistrict(id,pin.baseManifestDigest)},oldProof=projection.readBoundBaseScope(id,pin.baseProofDigest);let staleBinding=false;
 const handler=createFunctionalCapacityPreviewHandler({authorize:(req,q)=>req.headers.get('Authorization')==='Bearer scoped'&&q.districtId===id,readCurrentPin:()=>current,readFunctionalDistrict:d=>({specialized:projS.readDistrict(d),base:projB.readDistrict(d)}),readBaseProjection:d=>projection.readDistrict(d),
  readBoundFunctionalDistrict:(d,q)=>{reads++;return staleBinding?oldBound:{specialized:projS.readBoundDistrict(d,q.specializedManifestDigest),base:projB.readBoundDistrict(d,q.baseManifestDigest)}},
  readBoundBaseProjection:(d,q)=>staleBinding?oldProof:projection.readBoundBaseScope(d,q.baseProofDigest),
  verifyFunctionalDistrict:(v,{districtId,pin:q})=>projS.verifyBoundDistrict(v.specialized,{districtId,expectedManifestDigest:q.specializedManifestDigest})&&projB.verifyBoundDistrict(v.base,{districtId,expectedManifestDigest:q.baseManifestDigest}),
  verifyBaseProjection:(v,{districtId,pin:q})=>projection.verifyBoundBaseScope(v,{id:districtId,expectedProofDigest:q.baseProofDigest})
 });
 const server=createServer(async(req,res)=>{const r=await handler(new Request('http://localhost'+req.url,{headers:req.headers,method:req.method}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const origin='http://127.0.0.1:'+server.address().port,q=new URLSearchParams({districtId:id,...pin}),url=origin+'/candidate-functional-capacity?'+q,headers={Authorization:'Bearer scoped'};
 assert.equal((await fetch(url)).status,403);assert.equal(reads,0);const stale=new URLSearchParams(q);stale.set('policyDigest','0'.repeat(64));assert.equal((await fetch(origin+'/candidate-functional-capacity?'+stale,{headers})).status,409);assert.equal(reads,0);
 const response=await fetch(url,{headers});assert.equal(response.status,200);const data=await response.json();assert.equal(data.formalCapacity,null);assert.ok(data.specialized.policies.some(x=>x.programme==='primary-school'&&x.matchedRooms>0));assert.equal(data.mappedLowerBounds.namedSchoolMappedSeatsLowerBound,1);assert.ok(data.base.policies.some(x=>x.programme==='school'));
 if(process.env.CHROMIUM_PATH){
 const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:headers});assert.equal((await page.goto(url.replace('capacity?','capacity/preview?'))).status(),200);
  assert.ok(await page.getByText('原模型供需',{exact:true}).isVisible());assert.ok(await page.getByText('原地图已核站点/床位下界',{exact:true}).isVisible());assert.ok(await page.getByText('专项功能模板政策',{exact:true}).isVisible());assert.ok(await page.getByText('基础兼容和交通情景',{exact:true}).isVisible());assert.equal(await page.locator('.track').count(),38);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();
 }}finally{await browser.close()}
 }
 for(const key of ['specializedManifestDigest','baseManifestDigest','baseProofDigest']){
  current={...pin,[key]:'0'.repeat(64)};staleBinding=true;const q=new URLSearchParams({districtId:id,...current});assert.equal((await fetch(origin+'/candidate-functional-capacity?'+q,{headers})).status,503,key);
 }
 staleBinding=false;current={...pin,policyDigest:'0'.repeat(64)};assert.equal((await fetch(url,{headers})).status,409);
 }finally{await new Promise(r=>server.close(r));}
 console.log(JSON.stringify({policies:catalog.policies().length,specializedDistricts:sResult.changed.length,baseDistricts:bResult.changed.length,initialMs:elapsed,specializedReads:s.stats().archiveReads,baseReads:b.stats().archiveReads,changedEvidenceDistrictOnly:delta.changed,report}));
});
