// Actual A public registry, original B/C/D owner data and E source context.
// Exact isolated owner module URLs and pinned public/archive evidence required.
import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {readFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';import {createRequire} from 'node:module';
import {projectFActivationReview} from './xl-map-02-f-planning-review.mjs';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
import {capitals} from '../../site/city2d-cities.js';import {federalAvenueBus} from '../../site/city2d-federal-bus.js';
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE','A_REGISTRY_API','A_REGISTRY_BUILDER','A_DELTA_FIXTURE',
 'C_DIRECTORY','C_NATIONAL_SOURCE','D_SURVEY','B_ACCESS','B_TRANSFER','D_READER','E_DASHBOARD','E_SPECIALIZED','C_ARCHIVE','D_ARCHIVE'];
const [a,aBoundary,aObjects,delta,aEditor,b,api,builder,fixture,C,cn,D,B,Bt,Dr,E,S,Ca,Da]=await Promise.all(vars.map(v=>import(process.env['XL_MAP_'+v])));
const files=JSON.parse(process.env.XL_MAP_E_DASHBOARD_FIXTURES);
const cPublic=JSON.parse(readFileSync(process.env.XL_MAP_C_PUBLIC_ENVELOPES,'utf8'));
const dArchives=JSON.parse(process.env.XL_MAP_D_ARCHITECTURE_ARCHIVES);
test('actual six district source building scale and off-window C candidate, D/E scoped context, Chromium compare',async()=>{
 const {manifest,map}=fixture,reader=a.createMapManifestReader(manifest),boundary=aBoundary.createCandidateBoundaryLocator(manifest);
 const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
 const design=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url)));
 const samples=D.enumerateSurveySampleTiles(design).samples,directory=C.publicResidentialBuildingDirectory(map,cn.collectResidentialSurveyRecords(map,regions,samples).records);
 const survey=D.surveyNonresidential(map,design),access=B.districtAccessInventory(map),endpoints=[];
 for(const s of federalAvenueBus.stops){const e=Bt.readTransferEndpoints(map,s.city,federalAvenueBus.key,s.name,capitals[s.city]?.name);if(e)endpoints.push(e);}
 const sourceCommits=Object.fromEntries(['B','C','D'].map(o=>[o,process.env['XL_MAP_'+o+'_COMMIT']]));
 const {registry}=builder.buildNationalPublicRegistry({manifest,map,sourceCommits,residentialDirectory:directory,nonresidentialSurvey:survey,accessInventory:access,transferEndpoints:endpoints,
   verifyOwnerSource:({owner,source,sourceCommit})=>sourceCommit===sourceCommits[owner]&&(owner==='C'?source===directory:owner==='D'?source===survey:source===access||source===endpoints)});
 let active=registry,allowC=true,allowD=true,allowE=true,blockedDistrict=null;
 const dReaders=dArchives.map(o=>({o,r:Dr.createCandidatePlanReader({archiveManifestJson:readFileSync(o.dir+'/manifest.json','utf8'),archiveManifestDigest:o.digest,
  readMapManifest:reader.readMapManifest,readMapShard:reader.readMapShard,boundaryLocator:boundary,
  readArchive:({districtId})=>readFileSync(o.dir+'/'+districtId+'.json','utf8')})}));
 const dOwners=dReaders.map(({o,r})=>({sourceCommit:o.sourceCommit,archiveManifestDigest:o.digest,
  readDistrictIndex:(authority,q)=>allowD?r.readDistrictIndex(q):null,readBuildingPlan:(authority,q)=>allowD?r.readBuildingPlan(q):null,readBuildingFloor:(authority,q)=>allowD?r.readBuildingFloor(q):null}));
 // Original E projection/receipt readers, no new planning model in F.
 const baseProofJson=readFileSync(files.proof,'utf8'),proof=JSON.parse(baseProofJson),manifestJson=readFileSync(files.dDir+'/manifest.json','utf8'),summary=JSON.parse(readFileSync(files.dDir+'/specialized-summary.json','utf8'));
 const c=E.createResidentialDashboardSource({verifyCandidateCapacityExport:Ca.verifyCandidateCapacityExport});c.refresh(JSON.parse(readFileSync(files.cExport,'utf8')),files.expectedC);
 const src=S.createSpecializedObservationSource({manifestJson,manifestDigest:files.expectedD,summary,
  readArchive:q=>readFileSync(files.dDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:Da.readDistrictArchive});
 const projection=S.createSpecializedSpaceProjection({baseProofJson,baseProofDigest:files.expectedBase,revision:proof.revision});
 assert.equal((typeof projection.refreshBound==='function'?await projection.refreshBound({source:src,expectedManifestDigest:files.expectedD}):await projection.refresh({sourceRevision:proof.revision,refs:src.listReferences(),readDistrictObservation:src.readDistrictObservation})).changed.length,296);
 const ePin={revision:proof.revision,mapManifestDigest:proof.mapManifestDigest,baseProofDigest:files.expectedBase,specializedManifestDigest:files.expectedD,residentialExportDigest:files.expectedC};
 const token='F-architecture-fixture-local',headers={authorization:'Bearer '+token};
 let aJournal=null,releaseReviewProvider=null,lifecycle=null,registryDir=null,packageDir=null,aReviewCalls=0,lastReport=null,lastAPackage=null,lastStageReceipt=null,lastReviewPacketDigest=null,baseline=null;
 const candidateJournalDirs=new Set();
 if(process.env.XL_MAP_A_HANDOFF){
  const H=await import(process.env.XL_MAP_A_HANDOFF),Ar=await import(process.env.XL_MAP_A_REGISTRY_ARCHIVE),L=await import(process.env.XL_MAP_A_REGISTRY_LIFECYCLE),P=await import(process.env.XL_MAP_A_HANDOFF_PACKAGE);
  aJournal=await import(process.env.XL_MAP_A_JOURNAL_MODULE);
  registryDir=mkdtempSync('/tmp/xl-map-02-a-registry-f-review-');packageDir=mkdtempSync('/tmp/xl-map-02-a-registry-f-handoff-');
  const archive=Ar.exportPublicRegistryArchive({directory:registryDir,registry});
  lifecycle=L.openPublicRegistryLifecycle({directory:registryDir,initialArchiveDigest:archive.archiveDigest,expectedLifecyclePin:L.initialRegistryLifecyclePin(archive.archiveDigest)});
  baseline=JSON.parse(process.env.XL_MAP_F_INTEGRATION_BASELINE);
  releaseReviewProvider={readIntegrationBaseline:()=>baseline,readReview:async(authority,ctx)=>{
   aReviewCalls++;
   const owner=H.createMapActivationHandoff({journal:ctx.journal,lifecycle,
    readArchivePin:async digest=>Ar.openPublicRegistryArchive({directory:registryDir,expectedArchiveDigest:digest}).pin(),
    classifyPhysicalOwner:()=>null,readAuthorityReceipts:()=>[],verifyAuthorityReceipt:()=>false,
    readArtifactEvidence:()=>null,verifyArtifactAuthority:()=>false,readIntegrationBaseline:()=>baseline,
    authorize:()=>authority.headers.get('authorization')===headers.authorization});
   const expectedLifecyclePin=lifecycle.currentPointer().lifecyclePin;
   lastReport=await owner.review({stageId:ctx.stageId,expectedLifecyclePin});lastStageReceipt=ctx.stageReceipt;
   const archive=P.createHandoffPackageArchive({directory:packageDir,handoff:owner,authorize:()=>authority.headers.get('authorization')===headers.authorization});
   const result=await archive.create({stageId:ctx.stageId,expectedLifecyclePin,expectedReportDigest:lastReport.reportDigest});
   lastAPackage=await archive.export({packageDigest:result.packageDigest});
   const projection=await archive.read({packageDigest:result.packageDigest,filter:'blocked'});
   assert.equal(projection.formalPublishAuthorized,false);assert.equal(projection.status,'blocked');
   return lastAPackage;
  }};
 }
 const eHandler=E.createPlanningDashboardHandler({authorize:req=>allowE&&req.headers.get('authorization')===headers.authorization,readCurrentPin:()=>ePin,readDistrict:id=>projection.readDistrict(id),readResidential:c.readResidential,
  ...(typeof projection.readBoundDistrict==='function'?{readBoundDistrict:projection.readBoundDistrict,readBoundResidential:c.readBoundResidential,verifyDistrictBinding:projection.verifyBoundDistrict,verifyResidentialBinding:c.verifyBoundResidential}:{} )});
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,aJournal,registry,registryApi:api,getCurrentRegistry:()=>active,
  authorize:(req,scope)=>req.headers.get('authorization')===headers.authorization&&!(scope.kind==='geometry-read'&&scope.districtId===blockedDistrict),
  capacityProvider:{readCurrentPin:()=>ePin,readE:(authority,path)=>eHandler(new Request('http://e-local-fixture.invalid'+path,{headers:{authorization:authority.headers.get('authorization')}}))},
  architectureProvider:{dOwners,readC:(_,q)=>allowC?cPublic.projections.find(p=>p.district===q.districtId):null},releaseReviewProvider});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  const origin='http://127.0.0.1:'+server.address().port,state=await (await fetch(origin+'/f-draft/state',{headers})).json();
  const path=d=>origin+'/f-draft/geometry?'+new URLSearchParams({districtId:d.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:d.layerDigest});
  const reviewPath=s=>origin+'/f-draft/planning-review?'+new URLSearchParams({reference:s.reference,snapshotDigest:s.snapshotDigest,packageDigest:s.packageDigest});
  const initialReview=releaseReviewProvider?await (await fetch(reviewPath(state),{headers})).json():null;
  if(initialReview){assert.equal(initialReview.activationReview.reason,'no-exact-local-stage');assert.equal(aReviewCalls,0);assert.equal(initialReview.integrationContext.release,baseline.release);assert.equal(initialReview.integrationContext.workerSha,null);
   assert.equal(initialReview.rows.length,6);assert.ok(initialReview.rows.every(r=>r.architecture&&r.E));blockedDistrict=state.districts[5].districtId;const denied=await fetch(reviewPath(state),{headers});assert.equal(denied.status,403);assert.ok(!(await denied.text()).includes('sourceDigest'));blockedDistrict=null;assert.equal(aReviewCalls,0);}

  const coverage=[];let outside=null,existing=0,unplaced=0,linkedD=0,svgReads=0,firstFloorUrl=null,firstFloorETag=null;
  for(const d of state.districts){
   const response=await fetch(path(d),{headers});assert.equal(response.status,200);
   const data=await response.json(),arch=data.publicScene.architecture;
   assert.equal(arch.districtId,d.districtId);assert.equal(data.publicScene.capacityContext.districtId,d.districtId);if(typeof projection.readBoundDistrict==='function')assert.ok(data.publicScene.capacityContext.sourceBindings?.baseAndSpecialized&&data.publicScene.capacityContext.sourceBindings?.residential);
   assert.equal(arch.activationEligible,false);assert.equal(arch.formalCapacity,null);assert.ok(arch.coverage.dCandidateBuildings>0,d.districtId);
   assert.ok(arch.coverage.cSourceRows>0,d.districtId);
   for(const o of arch.objects){
    assert.equal(o.activationEligible,false);assert.equal(o.reviewConditions.actualCapacity,null);
    if(o.source.localScene)assert.ok(data.sourceGeometry.blocks.some(g=>g.key===o.source.blockKey&&g.lots.some(l=>l.id===o.source.id)));
    else{assert.equal(o.source.blockKey,null);assert.ok(o.housing?.candidateRectangle);outside=o.source.id;}
    if(o.dCandidates.length)linkedD+=o.linkedNodes.filter(x=>x.status==='original-static-pedestrian-sample').length;
    for(const p of o.dCandidates){
     assert.equal(p.actualOperatingCapacity,null);assert.equal(p.formalConstructionEligible,false);
     if(p.placement==='existing-envelope'){existing++;assert.equal(p.unplacedDimensions,null);}
     else{unplaced++;assert.ok(p.unplacedDimensions);assert.equal(o.reviewConditions.unplacedNeedsParcelAndRights,true);}
     assert.ok(p.floors.every(f=>f.roomCount>0&&f.grossM2>0&&Math.abs(f.roomM2+f.equipmentM2+f.commonM2-f.grossM2)<1e-5));
     for(const f of p.floors){
      const query={districtId:d.districtId,reference:state.reference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,layerDigest:d.layerDigest,
       buildingId:o.source.id,registryRecordDigest:o.source.sourceRegistryDigest,archiveManifestDigest:p.archiveManifestDigest,archiveDigest:p.archiveDigest,placement:p.placement,level:String(f.level)};
      const url=origin+'/f-draft/architecture-floor?'+new URLSearchParams(query),response=await fetch(url,{headers});assert.equal(response.status,200);
      const floor=(await response.json()).floor;
      const exact=await dReaders.find(x=>x.o.digest===p.archiveManifestDigest).r.readBuildingFloor({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,
       mapShardDigest:data.aShardDigest,districtId:d.districtId,archiveManifestDigest:p.archiveManifestDigest,buildingId:o.source.id,placement:p.placement,level:f.level,format:'svg'});
      assert.equal(floor.svg,exact.payload);assert.equal(createHash('sha256').update(floor.svg).digest('hex'),floor.svgDigest);
      assert.equal(floor.placedInActualMap,false);assert.equal(floor.formalCapacity,null);svgReads++;
      const etag=response.headers.get('etag');assert.equal((await fetch(url,{headers:{...headers,'if-none-match':etag}})).status,304);
      if(!firstFloorUrl){firstFloorUrl=url;firstFloorETag=etag;assert.equal((await fetch(url.replace('level='+f.level,'level=99'),{headers})).status,409);}
     }
    }
   }
   assert.ok(!JSON.stringify(arch).includes('candidateRoomId')&&!JSON.stringify(arch).includes('oldAddress'));
   coverage.push({district:d.districtId,...arch.coverage});
  }
  assert.equal(existing,1);assert.equal(unplaced,7);assert.equal(linkedD,12);assert.equal(svgReads,9);assert.equal(outside,'road-644842168');
  const d=state.districts[0],cold=await fetch(path(d),{headers}),etag=cold.headers.get('etag');assert.equal((await fetch(path(d),{headers:{...headers,'if-none-match':etag}})).status,304);
  allowC=false;allowD=false;const floorDenied=await fetch(firstFloorUrl,{headers:{...headers,'if-none-match':firstFloorETag}});assert.equal(floorDenied.status,409);assert.equal(floorDenied.headers.get('etag'),null);const withdrawn=await fetch(path(d),{headers:{...headers,'if-none-match':etag}});assert.equal(withdrawn.status,200);
  const hidden=(await withdrawn.json()).publicScene.architecture;assert.equal(hidden.coverage.dCandidateBuildings,0);assert.equal(hidden.coverage.cCandidateBuildings,0);assert.equal(hidden.cSource,null);
  allowC=true;allowD=true;
  if(process.env.CHROMIUM_PATH&&existsSync(process.env.CHROMIUM_PATH)){
   const {chromium}=createRequire(import.meta.url)('playwright');globalThis.gc?.();browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
   const page=await browser.newPage({viewport:{width:1200,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin);await page.locator('#token').fill(token);await page.locator('#load').click();
   const wait=()=>page.waitForFunction(()=>document.querySelector('#loaded-label').textContent.includes('九街块')&&!document.querySelector('#load').disabled);await wait();
   // The original architecture browser scenario runs unchanged in the normal
   // suite. The optional release-review browser checks its own stage/export
   // flow independently to avoid combining two expensive browser workflows.
   if(!releaseReviewProvider){
   for(const d of state.districts){
    await page.locator('#district').selectOption(d.districtId);await wait();
    assert.equal(await page.locator('#architecture-original [data-source-footprint]').count(),1);
    assert.equal(await page.locator('#current [data-architecture-original-footprint]').count(),1);
    await page.waitForFunction(()=>{const e=document.querySelector('#architecture-d-svg');return !e.hidden&&e.complete&&e.naturalWidth>0});assert.ok((await page.locator('#architecture-d-svg').getAttribute('src')).startsWith('data:image/svg+xml'));
    assert.ok((await page.locator('#architecture-details').textContent()).includes('D原按需SVG摘要'));
    assert.ok((await page.locator('#scene-capacity').textContent()).includes(d.districtId));
    const actualBuilding=await page.locator('#architecture-object').inputValue();
    await page.locator('#frontage-load').click();await wait();await page.locator('#frontage-building').selectOption(actualBuilding);
    assert.ok((await page.locator('#frontage-details').textContent()).includes('A/C/D公开原占地'));assert.ok((await page.locator('#frontage-details').textContent()).includes('原模型占地精确一致'));
    assert.equal(await page.locator('#frontage-candidate [data-unplaced-only]').count(),0);
    if(d.districtId.endsWith('D01'))assert.equal(await page.locator('#architecture-d-svg').getAttribute('data-owner-d-placement'),'existing-envelope');
    else assert.equal(await page.locator('#architecture-d-svg').getAttribute('data-owner-d-placement'),'unplaced-alternative');
    assert.equal(await page.locator('#current [data-unplaced-only]').count(),0);
    await page.locator('#architecture-link').click();await wait();assert.ok(await page.locator('#current [data-scene-path]').count()>0);
   }
   await page.locator('#district').selectOption(state.districts[0].districtId);await wait();
   await page.locator('#architecture-object').selectOption('road-642092729');await wait();assert.equal(await page.locator('#architecture-floor option').count(),2);
   await page.locator('#architecture-floor').selectOption('2');await wait();assert.equal(await page.locator('#architecture-d-svg').getAttribute('data-owner-d-floor'),'2');assert.ok((await page.locator('#architecture-details').textContent()).includes('第 2 层'));
   await page.route('**/f-draft/architecture-floor?*',async route=>{
    const original=await route.fetch({headers:{...route.request().headers(),'if-none-match':''}}),value=await original.json();
    value.floor.svg=value.floor.svg.replace('<svg','<svg data-tampered="true"');
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value)});
   },{times:1});
   await page.locator('#architecture-floor').selectOption('1');await wait();
   assert.ok(await page.locator('#architecture-d-svg').isHidden());assert.ok((await page.locator('#architecture-details').textContent()).includes('D原SVG内容或版本不符'));
   await page.locator('#architecture-floor').selectOption('2');await wait();assert.equal(await page.locator('#architecture-d-svg').getAttribute('data-owner-d-floor'),'2');

   await page.locator('#architecture-link').click();await wait();assert.ok(await page.locator('#current [data-alternative-door]').count()>0);
   await page.locator('#architecture-object').selectOption(outside);await wait();assert.ok(await page.locator('#architecture-d-svg').isHidden());
   assert.equal(await page.locator('#architecture-candidate [data-unplaced-only]').count(),1);assert.equal(await page.locator('#current [data-architecture-original-footprint]').count(),0);
   assert.ok((await page.locator('#architecture-details').textContent()).includes('不在局部窗口'));
   await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
   }
   if(releaseReviewProvider){
    await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    // Explicit test-local candidate stage, never formal publish or authority receipt.
    await page.locator('#paving').fill('#537c5b');await page.locator('#prepare-style').click();await page.waitForFunction(()=>document.querySelector('#pending').textContent.includes('未暂存'));
    await page.locator('#confirm').click();await wait();const staged=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.notEqual(staged.reference,state.reference);
    await page.locator('#handoff').click();await page.waitForFunction(()=>document.querySelector('#handoff-text').value.length>0);
    const handoff=JSON.parse(await page.locator('#handoff-text').inputValue());for(const x of handoff.chain)candidateJournalDirs.add(x.directory);
    await page.locator('#review-pack').click();await wait();const pack=JSON.parse(await page.locator('#review-json').inputValue());
    assert.equal(pack.current.reference,staged.reference);assert.equal(pack.originalSummaryDigest,initialReview.originalSummaryDigest);
    lastReviewPacketDigest=pack.reviewPackageDigest;assert.equal(pack.activationReview.status,'blocked');assert.equal(pack.activationReview.reportDigest,lastReport.reportDigest);assert.equal(pack.activationReview.originalAReviewPackageDigest,lastAPackage.packageDigest);
    assert.equal(pack.activationReview.signedInventory.historicalTemplateCount,66);assert.equal(pack.activationReview.signedInventory.currentPinnedCount,0);assert.equal(pack.activationReview.signedInventory.awaitingCurrentPublisherPinCount,66);
    assert.equal(projectFActivationReview(lastAPackage,{state:{...staged,snapshotDigest:'0'.repeat(64)},stageReceipt:lastStageReceipt}).reason,'A-handoff-not-exact-current-visual-stage');
    assert.equal(projectFActivationReview({...lastAPackage,packageDigest:'0'.repeat(64)},{state:staged,stageReceipt:lastStageReceipt}).reason,'A-original-handoff-package-unavailable');
    assert.equal(pack.activationReview.candidateSnapshotDigest,staged.snapshotDigest);
    assert.deepEqual(pack.activationReview.requirements.map(x=>x.authority),['map-owner','F','H','publisher']);
    assert.ok(pack.activationReview.requirements.every(x=>x.receiptStatus==='missing-original-receipt'));
    assert.ok(pack.activationReview.blockers.some(x=>x.code==='candidate-source-baseline-differs-from-current-integration'));
    assert.ok(pack.activationReview.blockers.some(x=>x.code==='current-formal-worker-pin-unavailable'));
    assert.equal(pack.activationReview.artifact.verifiedSignedAssets,0);assert.equal(pack.formalPublishAuthorized,false);assert.equal(pack.activationEligible,false);
    assert.equal(pack.rows.flatMap(r=>r.physical.unplacedD).length,7);assert.equal(pack.rows.flatMap(r=>r.physical.unplacedC).length,1);assert.equal(pack.rows.flatMap(r=>r.physical.rejected).length,84);assert.equal(pack.rows.flatMap(r=>r.physical.geometryOnlyBenches).length,64);assert.equal(pack.rows.flatMap(r=>r.visual.sourceVisualIds).length,762);
    assert.ok(!JSON.stringify(pack).includes(token)&&!JSON.stringify(pack).includes('/tmp/'));
    assert.ok((await page.locator('#review-summary').textContent()).includes(baseline.release));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    // A newly revoked E read must invalidate the previously displayed six-zone
    // package before local comparison can continue.
    allowE=false;await page.locator('#scene-plan').selectOption('all-verified-doors-stress');await wait();
    assert.equal(await page.locator('#review-json').inputValue(),'');assert.ok((await page.locator('#review-summary').textContent()).includes('E区级来源或授权发生变化'));
    allowE=true;await page.locator('#scene-plan').selectOption('none');await wait();
    await page.locator('#review-pack').click();await wait();assert.equal(JSON.parse(await page.locator('#review-json').inputValue()).reviewPackageDigest,pack.reviewPackageDigest);

    await page.locator('#review-withdraw').click();await wait();assert.equal(await page.locator('#review-json').inputValue(),'');
    assert.ok((await page.locator('#review-summary').textContent()).includes(pack.originalSummaryDigest));
    assert.equal((await (await fetch(origin+'/f-draft/state',{headers})).json()).reference,staged.reference);
    await page.locator('#review-pack').click();await wait();assert.equal(JSON.parse(await page.locator('#review-json').inputValue()).reviewPackageDigest,pack.reviewPackageDigest);
    await page.locator('#rollback').click();await wait();assert.equal((await (await fetch(origin+'/f-draft/state',{headers})).json()).reference,state.reference);
    assert.equal((await fetch(reviewPath(staged),{headers})).status,409);
    await page.locator('#review-pack').click();await wait();const restored=JSON.parse(await page.locator('#review-json').inputValue());
    assert.equal(restored.originalSummaryDigest,initialReview.originalSummaryDigest);assert.equal(restored.activationReview.reason,'no-exact-local-stage');
    assert.deepEqual(errors,[]);
   }
  }
  active=null;const revoked=await fetch(path(d),{headers:{...headers,'if-none-match':etag}});assert.equal(revoked.status,409);assert.equal(revoked.headers.get('etag'),null);
  console.log(JSON.stringify({sourceCommits,coverage,existing,unplaced,linkedD,svgReads,outside,dReaders:dReaders.map(x=>x.r.stats()),chromium:browser?await browser.version():null,aReviewCalls,aReportDigest:lastReport?.reportDigest??null,aPackageDigest:lastAPackage?.packageDigest??null,reviewPackageDigest:lastReviewPacketDigest,integrationBaseline:baseline,formalConstruction:null}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));lifecycle?.close();if(registryDir)rmSync(registryDir,{recursive:true,force:true});if(packageDir)rmSync(packageDir,{recursive:true,force:true});for(const dir of candidateJournalDirs)if(dir?.startsWith('/tmp/xl-map-02-a-journal-f-'))rmSync(dir,{recursive:true,force:true});}
});
