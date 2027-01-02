// Explicitly combine original E read-only handler with F loopback selected
// district view. Uses owner-verified E proof and C/D receipt files, no live db.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';import {createRequire} from 'node:module';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE','E_DASHBOARD','E_SPECIALIZED','C_ARCHIVE','D_ARCHIVE'];
const [a,aBoundary,aObjects,delta,aEditor,b,E,S,C,D]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
const fixture=JSON.parse(process.env.XL_MAP_E_DASHBOARD_FIXTURES??'null');
if(!fixture)throw Error('original E proof and owner archive pin fixture required');
test('actual E district planning capacity joins F local static scene, no attribution or stale data',async()=>{
 const baseProofJson=readFileSync(fixture.proof,'utf8'),proof=JSON.parse(baseProofJson),manifestJson=readFileSync(fixture.dDir+'/manifest.json','utf8'),
  summary=JSON.parse(readFileSync(fixture.dDir+'/specialized-summary.json','utf8')),exported=JSON.parse(readFileSync(fixture.cExport,'utf8'));
 const c=E.createResidentialDashboardSource({verifyCandidateCapacityExport:C.verifyCandidateCapacityExport});
 assert.equal(c.refresh(exported,fixture.expectedC).changed.length,296);
 const src=S.createSpecializedObservationSource({manifestJson,manifestDigest:fixture.expectedD,summary,
  readArchive:q=>readFileSync(fixture.dDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:D.readDistrictArchive});
 const projection=S.createSpecializedSpaceProjection({baseProofJson,baseProofDigest:fixture.expectedBase,revision:proof.revision});
 const loaded=typeof projection.refreshBound==='function'?await projection.refreshBound({source:src,expectedManifestDigest:fixture.expectedD}):await projection.refresh({sourceRevision:proof.revision,refs:src.listReferences(),readDistrictObservation:src.readDistrictObservation});assert.equal(loaded.changed.length,296);
 const pin={revision:proof.revision,mapManifestDigest:proof.mapManifestDigest,baseProofDigest:fixture.expectedBase,
  specializedManifestDigest:fixture.expectedD,residentialExportDigest:fixture.expectedC};
 let current=pin,permitE=true,rotate=false,tamperBinding=false,readIds=[];
 const token='f-e-source-local-fixture',headers={authorization:'Bearer '+token};
 const eHandler=E.createPlanningDashboardHandler({authorize:(req,scope)=>permitE&&req.headers.get('authorization')===headers.authorization&&scope.districtId.startsWith('YD-QL-01-'),
  readCurrentPin:()=>current,readDistrict:id=>{readIds.push(id);if(rotate)current={...pin,baseProofDigest:'0'.repeat(64)};return projection.readDistrict(id);},readResidential:c.readResidential,
  ...(typeof projection.readBoundDistrict==='function'?{readBoundDistrict:(id,p)=>{readIds.push(id);if(rotate)current={...pin,baseProofDigest:'0'.repeat(64)};return projection.readBoundDistrict(id,p);},readBoundResidential:c.readBoundResidential,verifyDistrictBinding:projection.verifyBoundDistrict,verifyResidentialBinding:c.verifyBoundResidential}:{} )});
 const fServer=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,
  authorize:req=>req.headers.get('authorization')===headers.authorization,
  capacityProvider:{readCurrentPin:()=>current,readE:async(authority,path)=>{
   const r=await eHandler(new Request('http://e-owner-fixture.invalid'+path,{headers:{authorization:authority.headers.get('authorization')}}));
   if(!tamperBinding||r.status!==200)return r;
   const value=await r.json();value.sourceBindings.baseAndSpecialized.bindingDigest='0'.repeat(64);
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }}});
 await new Promise(r=>fServer.listen(0,'127.0.0.1',r));
 let browser;
 try{
  const origin='http://127.0.0.1:'+fServer.address().port;
  const state=await (await fetch(origin+'/f-draft/state',{headers})).json();
  assert.equal(readIds.length,0);assert.equal(state.districts.length,6);
  const path=d=>origin+'/f-draft/geometry?'+new URLSearchParams({districtId:d.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:d.layerDigest});
  const reads=[];
  for(const d of state.districts){
   const response=await fetch(path(d),{headers});assert.equal(response.status,200);
   const etag=response.headers.get('etag'),value=await response.json(),capacity=value.publicScene.capacityContext;
   assert.equal(capacity.status,'source-district-planning-context');assert.equal(capacity.districtId,d.districtId);if(typeof projection.readBoundDistrict==='function')assert.ok(capacity.sourceBindings?.baseAndSpecialized&&capacity.sourceBindings?.residential);
   assert.equal(capacity.sourceDigest,proof.districts.find(r=>r.districtId===d.districtId).digest);
   assert.equal(capacity.attributionToSceneryNode,null);assert.equal(capacity.formalImpact,null);assert.ok(Object.values(capacity.sections.formal).every(x=>x===null));
   reads.push({district:d.districtId,etag,sourceDigest:capacity.sourceDigest,nodeCount:value.publicScene.candidates.length});
   assert.equal((await fetch(path(d),{headers:{...headers,'if-none-match':etag}})).status,304);
  }
  assert.deepEqual([...new Set(readIds)],state.districts.map(d=>d.districtId));
  const d=state.districts[0],etag=reads[0].etag;
  permitE=false;
  const denied=await fetch(path(d),{headers:{...headers,'if-none-match':etag}});assert.equal(denied.status,200);
  const hidden=(await denied.json()).publicScene.capacityContext;assert.equal(hidden.reason,'E-district-read-denied');assert.ok(!hidden.sections);
  permitE=true;rotate=true;const stale=await fetch(path(d),{headers:{...headers,'if-none-match':etag}});assert.equal(stale.status,200);
  assert.equal((await stale.json()).publicScene.capacityContext.status,'unavailable');rotate=false;current=pin;
  const restored=await fetch(path(d),{headers:{...headers,'if-none-match':etag}});assert.equal(restored.status,304);if(typeof projection.readBoundDistrict==='function'){tamperBinding=true;const corrupt=await fetch(path(d),{headers:{...headers,'if-none-match':etag}});assert.equal(corrupt.status,200);const bad=(await corrupt.json()).publicScene.capacityContext;assert.equal(bad.reason,'E-source-binding-unverified');assert.ok(!bad.sections);tamperBinding=false;}
  // A changed E source map pin does not suppress independent F static evidence,
  // but must return no old E capacity even if its district ID is unchanged.
  current={...pin,mapManifestDigest:'1'.repeat(64)};const mismatch=await fetch(path(d),{headers});assert.equal(mismatch.status,200);
  const mismatchBody=await mismatch.json();assert.equal(mismatchBody.publicScene.candidates.length,1);assert.equal(mismatchBody.publicScene.capacityContext.reason,'E-source-map-pin-mismatch');current=pin;
  if(process.env.CHROMIUM_PATH&&existsSync(process.env.CHROMIUM_PATH)){
   const {chromium}=createRequire(import.meta.url)('playwright');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
   const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();
   const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);
   await wait();
   for(const d of state.districts){await page.locator('#district').selectOption(d.districtId);await wait();const text=await page.locator('#scene-capacity').textContent();
    assert.ok(text.includes(d.districtId)&&text.includes('正式人口')&&text.includes('未知'));
    const priorReads=readIds.length;
    await page.locator('#scene-route').selectOption('closed-primary');
    const scenario=await page.locator('#scene-capacity').textContent();
    assert.ok(scenario.includes('endpoint-unverified'));assert.ok(scenario.includes(d.districtId));
    await page.locator('#scene-route').selectOption('base');
    await page.locator('#scene-plan').selectOption('all-verified-doors-stress');await wait();const stress=await page.locator('#scene-capacity').textContent();assert.ok(stress.includes('0/')&&stress.includes(d.districtId)&&stress.includes('不能相加'));
    await page.locator('#scene-plan').selectOption('none');await wait();assert.equal(readIds.length,priorReads+2);assert.ok(readIds.slice(priorReads).every(id=>id===d.districtId));
   }
   permitE=false;const deniedPlan=page.waitForResponse(r=>r.url().includes('/f-draft/scene-plan?'));await page.locator('#scene-plan').selectOption('all-verified-doors-stress');await wait();assert.equal((await deniedPlan).status(),200);assert.ok((await page.locator('#scene-capacity').textContent()).includes('E-district-read-denied'));
   await page.locator('#scene-plan').selectOption('none');await wait();permitE=true;await page.locator('#load').click();await wait();
   const alt=await page.locator('#scene-route option').evaluateAll(ns=>ns.find(n=>n.value.startsWith('alt-')&&n.textContent.includes('original-static-pedestrian-sample'))?.value);assert.ok(alt);
   permitE=false;await page.locator('#scene-route').selectOption(alt);await wait();assert.ok((await page.locator('#scene-capacity').textContent()).includes('E-district-read-denied'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
  }
  console.log(JSON.stringify({pin,selected:reads,originalArchiveReads:src.stats().archiveReads,chromium:browser?await browser.version():null,formalImpact:null}));
 }finally{await browser?.close();await new Promise(r=>fServer.close(r));}
});
