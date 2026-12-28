import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createCandidateCombination,createCandidateCombinationPreviewHandler,describeRejectedCandidate} from './xl-map-02-e-candidate-combination.mjs';
import {reviewCandidateImpact} from './xl-map-02-e-candidate-impact.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const load=(dir,file)=>import(pathToFileURL(dir+'/'+file).href);
test('exact A physical + F visual candidate stage, B transport receipt, C context and rollback',{skip:!process.env.XL_MAP_E_COMBINATION_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_COMBINATION_FIXTURE);
 const [AF,AO,AM,AB,AR,AS,BA,BR,BT,BP,DS,DA,CA]=await Promise.all([
 load(f.aDir,'xl-map-02-a-object-delta-fixture.mjs'),load(f.aDir,'xl-map-02-a-object-delta.mjs'),load(f.aDir,'xl-map-02-a-manifest.mjs'),load(f.aDir,'xl-map-02-a-boundary.mjs'),load(f.aDir,'xl-map-02-a-public-registry.mjs'),load(f.aDir,'xl-map-02-a-registry-sources.mjs'),
 load(f.bDir,'xl-map-02-b-access.mjs'),load(f.bDir,'xl-map-02-b-admin-road.mjs'),load(f.bDir,'xl-map-02-b-transit-dependencies.mjs'),load(f.bDir,'xl-map-02-b-physical-review.mjs'),
 load(f.dDir,'xl-map-02-d-survey.mjs'),load(f.dDir,'xl-map-02-d-plan-archive.mjs'),load(f.cDir,'xl-map-02-c-candidate-archive.mjs')]);
 const a=JSON.parse(readFileSync(f.aDir+'/xl-map-02-a-d-school-fixture.json','utf8'));
 const mraw=readFileSync(f.dArchive+'/manifest.json','utf8');assert.equal(createHash('sha256').update(mraw).digest('hex'),f.dArchiveDigest);
 const m=JSON.parse(mraw),ref=m.districts.find(r=>r.districtId===a.districtId),archive=DA.readDistrictArchive(readFileSync(f.dArchive+'/'+a.districtId+'.json','utf8'),ref.digest),p=archive.plans.find(p=>p.id===a.id);
 assert.deepEqual(p.sourceFootprintRectWorld,a.originalRectWorld);
 const manifest=AF.manifest,revision=manifest.sourceRevision;
 const polygon=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
 const original={id:a.id,layer:'physical',sourceId:a.id,districtIds:[a.districtId],dependencies:[{districtId:a.districtId,shardDigest:manifest.shards.find(x=>x.districtId===a.districtId).digest}],geometry:{type:'owner-footprint-polygon',entrance:a.originalMarkerWorld,footprint:polygon(a.originalRectWorld)},appearance:null,evidenceDigest:a.candidateFloorDigest};
 const candidate={...original,geometry:{...original.geometry,footprint:polygon(a.proposedRectWorld)},evidenceDigest:a.requestDigest};
 const owner=(r,c)=>r?.id===a.id?(c.operation==='base'&&h(r)===h(original)||c.operation==='replace-physical-geometry'&&h(r)===h(candidate)):AF.owner(r,c);
 const base=AO.createShadowObjectIndex({manifest,records:[...AF.physical,original],verifyOwnerRecord:owner}),store=AO.createShadowObjectStore({manifest,baseSnapshot:base,verifyOwnerRecord:owner});
 const ops=[{operation:'replace-physical-geometry',id:a.id,expectedObjectDigest:base.objects.find(o=>o.id===a.id).objectDigest,record:candidate},AF.ops[1]];
 const request={expectedBaseDigest:base.snapshotDigest,requestId:'E-exact-D-F-shadow-review',declaredDistricts:[...new Set([a.districtId,AF.visual.districtIds[0]])],operations:ops};
 const plan=store.planObjectDelta(request),receipt=store.stageObjectDelta(request);
 const reference={revision,districtId:a.districtId,buildingId:a.id,ownerReferenceDigest:a.requestDigest,archiveDigest:ref.digest,placement:'unplaced-alternative',objectDigest:plan.edits.find(e=>e.id===a.id).afterObjectDigest,exclusiveKey:'original-tile-'+a.tileKey,activationEligible:false};
 const impact=await reviewCandidateImpact({reference,revision,verifyOwnerReference:q=>h(q)===h(reference),readBuildingPlan:q=>({scope:'isolated-plan-building-v1',districtId:a.districtId,revision,archiveDigest:ref.digest,buildingId:a.id,placement:q.placement,plan:p,actualWalkabilityVerified:false,formalWriteAuthorized:false})});assert.ok(impact);
 const w=BA.createAccessMap(),read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url))),survey=DS.surveyNonresidential(w,read('../society/world63-pop-district-settlement-candidate.json'));
 const catalogue=AS.adaptNonresidentialSurvey(survey,{sourceRevision:revision,sourceCommit:f.dCommit});
 const [CR,CB,CP,DC]=await Promise.all([load(f.cDir,'xl-map-02-c-residential.mjs'),load(f.cDir,'xl-map-02-c-double-bank.mjs'),load(f.cDir,'xl-map-02-c-public-directory.mjs'),load(f.dDir,'xl-map-02-d-placement-contract.mjs')]);
 const cTile=w.at(2553425.5,8183856),cId='road-947021813',cDistrict='YD-SY-02-D01',cReview=CR.reviewResidentialLot(cTile.lots.find(l=>l.plotId===cId)),compare=CB.compareDoubleBankPlacement(w,cReview,1),cPlacement=compare.alternatives.find(x=>x.placement.candidateRect?.[2]===268)?.placement??compare.preferredForFurtherReview.placement;
 const cDirectory=CP.publicResidentialBuildingDirectory(w,[{district:cDistrict,review:cReview}]),cCatalogue=AS.adaptResidentialPublicDirectory(cDirectory,{sourceRevision:revision,sourceCommit:f.cCommit??'07b85999d51ae3f498fbf6e51d827923d4c9d0fe'});
 const catalogueSet=[catalogue,cCatalogue];
 const registry=AR.createPublicMapRegistry({manifest,catalogues:catalogueSet,verifyCatalogue:x=>catalogueSet.includes(x)}),registryPin=registry.pin(),index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision,manifestDigest:manifest.manifestDigest});
 const roads=BR.surveyAdministrativeRoads(w,manifest.seams),transit=BT.buildTransitDependencies(w,{boundaries:read('../../design/world/administrative-boundaries.geojson'),seams:manifest.seams,index,roadEvidence:roads});
 const building=registry.readObject({...registryPin,kind:'building',id:a.id}),entrance=registry.readObject({...registryPin,kind:'public-entrance',id:a.id});assert.ok(building&&entrance);
 const q={layer:'physical',owner:'D-nonresidential',districtId:a.districtId,id:a.id,tileKey:a.tileKey,originalRect:a.originalRectWorld,originalMarker:a.originalMarkerWorld,candidateRect:a.proposedRectWorld,candidateDigest:a.requestDigest,sourceRevision:revision,registryDigest:registryPin.registryDigest,shardDigest:index.shards.find(s=>s.districtId===a.districtId).digest,buildingRecordDigest:building.recordDigest,entranceRecordDigest:entrance.recordDigest};
 const cb=registry.readObject({...registryPin,kind:'building',id:cId}),ce=registry.readObject({...registryPin,kind:'public-entrance',id:cId});
 const cq={layer:'physical',owner:'C-residential',districtId:cDistrict,id:cId,tileKey:cTile.key,originalRect:cPlacement.sourceRect,originalMarker:cPlacement.originalDoorPoint,candidateRect:cPlacement.candidateRect,candidateDigest:cPlacement.candidateFloorDigest,sourceRevision:revision,registryDigest:registryPin.registryDigest,shardDigest:index.shards.find(x=>x.districtId===cDistrict).digest,buildingRecordDigest:cb.recordDigest,entranceRecordDigest:ce.recordDigest};
 const locator=AB.createCandidateBoundaryLocator(manifest),verifiedB=new Set([h(q),h(cq)]);
 const reviewer=BP.createPhysicalEnvelopeReviewer(w,{index,locator,registry,registryPin,transit,verifyCandidate:x=>verifiedB.has(h(x))});
 const b=reviewer.review(q);assert.ok(b.reviewDigest);assert.equal(b.status,'blocked');
 const cB=reviewer.review(cq);assert.equal(cB.reason,'cross-tile-owner-unknown');assert.ok(cB.reviewDigest);
 const cReference={revision,districtId:cDistrict,buildingId:cId,ownerReferenceDigest:cq.candidateDigest};
 const cRejected=describeRejectedCandidate({reference:cReference,review:cB,verifyOwnerReference:x=>h(x)===h(cReference)});assert.ok(cRejected);assert.equal(cRejected.staged,false);assert.equal(cRejected.selected,false);
 if(process.env.XL_MAP_E_REVIEW_EXPORT_PATH){
  const aObject=store.readObject({snapshotDigest:receipt.candidateSnapshotDigest,id:a.id});
  const exportRecord={scope:'actual-owner-review-test-export-v1',revision,districtId:a.districtId,impact,roadReview:b,aObject:{objectId:a.id,districtId:a.districtId,objectDigest:aObject.objectDigest,snapshotDigest:receipt.candidateSnapshotDigest,ownerReferenceDigest:a.requestDigest,activationEligible:false},sourcePins:{A:manifest.manifestDigest,D:f.dArchiveDigest,C:f.cDigest,B:b.reviewDigest},rejectedC:cRejected};
  writeFileSync(process.env.XL_MAP_E_REVIEW_EXPORT_PATH,JSON.stringify(exportRecord));
 }


 const cExport=JSON.parse(readFileSync(f.cExport,'utf8'));assert.equal(cExport.exportDigest,f.cDigest);assert.equal(CA.verifyCandidateCapacityExport(cExport),true);
 const cContext=cExport.rows.find(r=>r.district===a.districtId);assert.equal(cContext.summary.actualAvailable,null);
 let reads=0,wrong=false;
 const combination=createCandidateCombination({baseSnapshotDigest:base.snapshotDigest,verifyStage:(p,r)=>h(store.readStageReceipt(r.stageId))===h(r)&&h(store.planObjectDelta(request))===h(p),resolvePhysicalReference:()=>wrong?{...reference,ownerReferenceDigest:'0'.repeat(64)}:reference,readImpact:()=>{reads++;return impact},readTransportBlock:()=>b});
 const before=combination.readGroup('YD'),result=await combination.select({plan,receipt});assert.equal(result.visualOnlyCount,1);assert.deepEqual(result.changedGroups,[a.districtId,'YD','YD-XL','YD-XL-XLC'].sort());
 const district=combination.readGroup(a.districtId),national=combination.readGroup('YD');assert.equal(national.selectedPhysicalCandidates,1);assert.equal(national.footprintDeltaM2,92.25);assert.equal(national.formalCapacity,null);assert.equal(district.candidateGrossM2,490);assert.equal(reads,1);
 const repeat=await combination.select({plan,receipt,expectedStageId:receipt.stageId});assert.equal(repeat.repeated,true);assert.equal(reads,1);
 const proof=JSON.parse(readFileSync(f.baseProof,'utf8')),baseRow=proof.districts.find(x=>x.districtId===a.districtId);
 const pin={stageId:receipt.stageId,selectionDigest:combination.readSelection().selectionDigest,snapshotDigest:receipt.candidateSnapshotDigest,revision,baseProofDigest:f.baseDigest,residentialExportDigest:f.cDigest,nonresidentialArchiveDigest:f.dArchiveDigest};
 assert.equal(createHash('sha256').update(readFileSync(f.baseProof)).digest('hex'),f.baseDigest);
 let current=pin;
 const handler=createCandidateCombinationPreviewHandler({authorize:(req,v)=>req.headers.get('Authorization')==='Bearer isolated-review'&&[a.districtId,'YD-XL-XLC',cDistrict,'YD'].includes(v.scopeId),readCurrentPin:()=>current,readGroup:combination.readGroup,readRejectedCandidates:id=>id===cDistrict?[cRejected]:[],readDistrictContext:districtId=>{
  const c=cExport.rows.find(r=>r.district===districtId),brow=proof.districts.find(r=>r.districtId===districtId);if(!c||!brow)return null;
  return {districtId,actualAvailable:null,formalCapacity:null,residentialExportDigest:f.cDigest,baseProofDigest:f.baseDigest,nonresidentialArchiveDigest:f.dArchiveDigest,modelPopulation:brow.metrics.modelPopulation,reviewOnlyCandidateFloors:c.summary.reviewOnlyCandidateFloors,candidateBedPlaces:c.summary.candidateBedPlaces,baseCandidateSchoolAreaPlaces:brow.metrics.candidateSchoolAreaPlaces};
 }});
 const {createShadowObjectEditor}=await load(f.aDir,'xl-map-02-a-object-editor.mjs');
 const aEditor=createShadowObjectEditor({store,readCurrentCandidateBase:()=>base.snapshotDigest,authorize:(req,scope)=>req.headers.get('Authorization')==='Bearer isolated-review'&&scope.action==='read-object'});
 const server=createServer(async(req,res)=>{const wrapped=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers});const r=await (req.url.startsWith('/shadow-object/')?aEditor:handler)(wrapped);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port,qry=new URLSearchParams({scopeId:a.districtId,...pin}),url=origin+'/candidate-combination-impact?'+qry,headers={Authorization:'Bearer isolated-review'};
 try{
 assert.equal((await fetch(url)).status,403);const json=await fetch(url,{headers});assert.equal(json.status,200);const payload=await json.json();assert.equal(payload.districtContext.candidateBedPlaces,cContext.summary.candidateBedPlaces);assert.equal(payload.candidateFunctionalRooms,7);assert.equal(payload.formalCapacity,null);
 const exported=await fetch(url.replace('impact?','impact/export?'),{headers});assert.equal(exported.status,200);assert.match(exported.headers.get('content-disposition'),/attachment/);const download=await exported.json();assert.equal(download.candidateReviews[0].objectDigest,reference.objectDigest);assert.equal(download.candidateReviews[0].archiveDigest,ref.digest);assert.equal(download.unfilteredSummary,true);assert.equal(download.candidateReviews[0].footprintDeltaM2,92.25);
 const nationalUrl=origin+'/candidate-combination-impact/export?'+new URLSearchParams({scopeId:'YD',...pin});const nationalExport=await fetch(nationalUrl,{headers});assert.equal(nationalExport.status,200);assert.equal((await nationalExport.json()).districtContext,null);
 const rejectUrl=origin+'/candidate-combination-impact?'+new URLSearchParams({scopeId:cDistrict,...pin});const rejectRes=await fetch(rejectUrl,{headers});assert.equal(rejectRes.status,200);const rejectPayload=await rejectRes.json();assert.equal(rejectPayload.selectedPhysicalCandidates,0);assert.equal(rejectPayload.rejectedCandidates[0].reason,'cross-tile-owner-unknown');assert.equal(rejectPayload.rejectedCandidates[0].staged,false);
 if(process.env.CHROMIUM_PATH){
 const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:headers});assert.equal((await page.goto(url.replace('impact?','impact/preview?'))).status(),200);
  assert.ok(await page.getByText('本区原模型、C/D候选背景（独立，不计入选中方案）',{exact:true}).isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await Promise.all([page.waitForURL(/filter=blocked/),page.getByRole('link',{name:'阻塞候选'}).click()]);assert.ok(await page.getByRole('link',{name:'查看A原候选对象'}).isVisible());
  await Promise.all([page.waitForURL(/shadow-object\/object/),page.getByRole('link',{name:'查看A原候选对象'}).click()]);
  assert.match(await page.locator('body').textContent(),new RegExp(a.id));await page.goBack();
  await Promise.all([page.waitForURL(/scopeId=YD-XL-XLC&/),page.getByRole('link',{name:'查看上级候选影响'}).click()]);
  assert.match(await page.locator('h1').textContent(),/YD-XL-XLC/);assert.equal(await page.getByText('本区原模型、C/D候选背景（独立，不计入选中方案）',{exact:true}).count(),0);assert.equal((await page.goto(rejectUrl.replace('impact?','impact/preview?'))).status(),200);assert.ok(await page.getByText('拒绝/缺证，未暂存、未选择',{exact:true}).isVisible());assert.match(await page.locator('body').textContent(),/road-947021813.*cross-tile-owner-unknown/);await Promise.all([page.waitForURL(/filter=rejected/),page.getByRole('link',{name:'仅拒绝'}).click()]);assert.ok(await page.getByText('拒绝/缺证，未暂存、未选择',{exact:true}).isVisible());assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();
 }}finally{await browser.close()}
 }
 const oldPin=combination.readSelection().selectionDigest,localCancel=combination.cancelCandidate({stageId:receipt.stageId,expectedSelectionDigest:oldPin,buildingId:a.id,expectedImpactDigest:impact.digest});current={...pin,selectionDigest:localCancel.selectionDigest};assert.equal((await fetch(url,{headers})).status,409);
 const newUrl=origin+'/candidate-combination-impact?'+new URLSearchParams({scopeId:a.districtId,...current});const emptyResp=await fetch(newUrl,{headers});assert.equal(emptyResp.status,200);assert.equal((await emptyResp.json()).selectedPhysicalCandidates,0);
 const localRestore=combination.restoreCancelled({stageId:receipt.stageId,expectedSelectionDigest:localCancel.selectionDigest,buildingId:a.id,expectedImpactDigest:impact.digest});assert.equal(localRestore.selectionDigest,oldPin);current=pin;assert.equal((await fetch(url,{headers})).status,200);
 combination.rollback(receipt.stageId);current={...pin,stageId:'0'.repeat(64)};assert.deepEqual(combination.readGroup('YD'),before);assert.equal((await fetch(url,{headers})).status,409);
 }finally{await new Promise(r=>server.close(r))}

 wrong=true;await assert.rejects(()=>combination.select({plan,receipt}),/impact owner mismatch/);assert.deepEqual(combination.readGroup('YD'),before);
 // Real D candidates in the same district and another district, each
 // accepted as A shadow proposals only. No operational activation.
 const find=(sameDistrict)=>{
  const choices=survey.districts.filter(d=>(d.district===a.districtId)===sameDistrict);
  for(const d of choices){
   const rr=m.districts.find(x=>x.districtId===d.district);const ar=DA.readDistrictArchive(readFileSync(f.dArchive+'/'+d.district+'.json','utf8'),rr.digest);
   for(const rec of d.buildings){
    if(rec.id===a.id||rec.tileKey===a.tileKey)continue;const pr=ar.plans.find(x=>x.id===rec.id);if(!pr?.unplacedAlternative)continue;
    const req=DC.deriveExpansionPlacement(w,rec,pr,{mapRevision:revision,rightsRevision:'unavailable-planning-only',roadRevision:'unavailable-planning-only'});
    if(!req?.originalEnvelopePreserved||!locator.checkRectangle({rectangle:req.originalRectWorld,declaredDistricts:[d.district]}).strictContainmentVerified||!locator.checkRectangle({rectangle:req.proposedRectWorld,declaredDistricts:[d.district]}).strictContainmentVerified||!locator.checkStopBox({entrance:req.originalMarkerWorld,stopBox:req.originalRectWorld,declaredDistricts:[d.district]}).sampledGeometryVerified)continue;
    return {rec,pr,req,rr};
   }
  }
  throw Error('no actual independent candidate');
 };
 const sameCandidate=find(true),otherCandidate=find(false);
 const specs=[sameCandidate,otherCandidate].map(({rec,req,pr,rr})=>{
  const baseRecord={id:rec.id,layer:'physical',sourceId:rec.id,districtIds:[rec.district],dependencies:[{districtId:rec.district,shardDigest:manifest.shards.find(x=>x.districtId===rec.district).digest}],
   geometry:{type:'owner-footprint-polygon',entrance:req.originalMarkerWorld,footprint:polygon(req.originalRectWorld)},appearance:null,evidenceDigest:req.candidateFloorDigest};
  const nextRecord={...baseRecord,geometry:{...baseRecord.geometry,footprint:polygon(req.proposedRectWorld)},evidenceDigest:req.requestDigest};
  return {rec,req,pr,rr,baseRecord,nextRecord};
 });
 const owner2=(r,c)=>{const spec=specs.find(x=>x.rec.id===r?.id);return spec?(c.operation==='base'&&h(r)===h(spec.baseRecord)||c.operation==='replace-physical-geometry'&&h(r)===h(spec.nextRecord)):owner(r,c)};
 const base2=AO.createShadowObjectIndex({manifest,records:[...AF.physical,original,...specs.map(x=>x.baseRecord)],verifyOwnerRecord:owner2}),store2=AO.createShadowObjectStore({manifest,baseSnapshot:base2,verifyOwnerRecord:owner2});
 const edit=(r,next)=>({operation:'replace-physical-geometry',id:r.id,expectedObjectDigest:base2.objects.find(x=>x.id===r.id).objectDigest,record:next});
 const build=(spec,name)=>{const ops=[edit(original,candidate),edit(spec.baseRecord,spec.nextRecord),AF.ops[1]];return {expectedBaseDigest:base2.snapshotDigest,requestId:name,declaredDistricts:[...new Set(ops.flatMap(o=>o.record.districtIds))],operations:ops}};
 const reqSame=build(specs[0],'E-real-same-district'),reqOther=build(specs[1],'E-real-other-district'),planSame=store2.planObjectDelta(reqSame),planOther=store2.planObjectDelta(reqOther),receiptSame=store2.stageObjectDelta(reqSame),receiptOther=store2.stageObjectDelta(reqOther);
 const prepared=new Map([[a.id,{impact,b,reference:{...reference,objectDigest:planSame.edits.find(e=>e.id===a.id).afterObjectDigest}}]]);
 for(const x of specs){
  const {rec,req,pr,rr}=x,bl=registry.readObject({...registryPin,kind:'building',id:rec.id}),en=registry.readObject({...registryPin,kind:'public-entrance',id:rec.id}),editRow=[...planSame.edits,...planOther.edits].find(e=>e.id===rec.id);
  const r2={revision,districtId:rec.district,buildingId:rec.id,ownerReferenceDigest:req.requestDigest,archiveDigest:rr.digest,placement:'unplaced-alternative',objectDigest:editRow.afterObjectDigest,exclusiveKey:'original-tile-'+rec.tileKey,activationEligible:false};
  const i2=await reviewCandidateImpact({reference:r2,revision,verifyOwnerReference:q=>h(q)===h(r2),readBuildingPlan:q=>({scope:'isolated-plan-building-v1',districtId:rec.district,revision,archiveDigest:rr.digest,buildingId:rec.id,placement:q.placement,plan:pr,actualWalkabilityVerified:false,formalWriteAuthorized:false})});assert.ok(i2);
  const q2={layer:'physical',owner:'D-nonresidential',districtId:rec.district,id:rec.id,tileKey:rec.tileKey,originalRect:req.originalRectWorld,originalMarker:req.originalMarkerWorld,candidateRect:req.proposedRectWorld,candidateDigest:req.requestDigest,sourceRevision:revision,registryDigest:registryPin.registryDigest,shardDigest:index.shards.find(s=>s.districtId===rec.district).digest,buildingRecordDigest:bl.recordDigest,entranceRecordDigest:en.recordDigest};
  verifiedB.add(h(q2));const b2=reviewer.review(q2);assert.ok(b2.reviewDigest);prepared.set(rec.id,{impact:i2,b:b2,reference:r2});
 }
 const staged2=createCandidateCombination({baseSnapshotDigest:base2.snapshotDigest,verifyStage:(p,r)=>h(store2.readStageReceipt(r.stageId))===h(r)&&[planSame,planOther].some(x=>h(x)===h(p)),resolvePhysicalReference:e=>prepared.get(e.id).reference,readImpact:r=>prepared.get(r.buildingId).impact,readTransportBlock:r=>prepared.get(r.buildingId).b});
 const a0=staged2.readGroup('YD'),sameResult=await staged2.select({plan:planSame,receipt:receiptSame});assert.equal(staged2.readGroup(a.districtId).selectedPhysicalCandidates,2);assert.equal(sameResult.changedGroups.length,4);
 const otherResult=await staged2.select({plan:planOther,receipt:receiptOther,expectedStageId:receiptSame.stageId});assert.equal(staged2.readGroup(a.districtId).selectedPhysicalCandidates,1);assert.equal(staged2.readGroup(otherCandidate.rec.district).selectedPhysicalCandidates,1);assert.equal(staged2.readGroup('YD').selectedPhysicalCandidates,2);
 assert.ok(otherResult.changedGroups.includes(otherCandidate.rec.district));assert.ok(otherResult.changedGroups.includes(a.districtId));
 const selected=staged2.readSelection(),otherGroup=staged2.readGroup(otherCandidate.rec.district),whole=staged2.readGroup('YD');
 const cancel=staged2.cancelCandidate({stageId:receiptOther.stageId,expectedSelectionDigest:selected.selectionDigest,buildingId:a.id,expectedImpactDigest:impact.digest});
 assert.deepEqual(cancel.changedGroups,[a.districtId,'YD','YD-XL','YD-XL-XLC'].sort());assert.deepEqual(staged2.readGroup(otherCandidate.rec.district),otherGroup);assert.equal(staged2.readGroup('YD').selectedPhysicalCandidates,1);
 assert.throws(()=>staged2.restoreCancelled({stageId:receiptOther.stageId,expectedSelectionDigest:selected.selectionDigest,buildingId:a.id,expectedImpactDigest:impact.digest}),/stale/);
 const restore=staged2.restoreCancelled({stageId:receiptOther.stageId,expectedSelectionDigest:cancel.selectionDigest,buildingId:a.id,expectedImpactDigest:impact.digest});assert.equal(restore.selectionDigest,selected.selectionDigest);assert.deepEqual(staged2.readGroup('YD'),whole);
 staged2.rollback(receiptOther.stageId);assert.equal(staged2.readGroup(a.districtId).selectedPhysicalCandidates,2);staged2.rollback(receiptSame.stageId);assert.deepEqual(staged2.readGroup('YD'),a0);
 console.log(JSON.stringify({realSameDistrict:sameCandidate.rec.id,realOtherDistrict:otherCandidate.rec.id,sameDistrictGroups:sameResult.changedGroups,otherDistrictGroups:otherResult.changedGroups,rejectedC:cRejected}));
 console.log(JSON.stringify({candidate:a.id,visual:AF.visual.id,transportReason:b.reason,transportDigest:b.reviewDigest,cContext:cContext.summary,district,national,changed:result.changedGroups}));
});
test('missing verified owner readers cannot instantiate scenario merge',()=>assert.throws(()=>createCandidateCombination({}),/owner/));
test('isolated mechanism fixture refuses same-parcel alternatives atomically and keeps independent policies separate',async()=>{
 // Test-only candidates verify selection semantics, not actual city evidence.
 const districtId='YD-XL-XLC-YX',revision='a'.repeat(40),baseSnapshotDigest='b'.repeat(64),candidateSnapshotDigest='c'.repeat(64);
 const edits=['fixture-one','fixture-two'].map((id,i)=>({id,operation:'replace-physical-geometry',afterObjectDigest:String(i+1).repeat(64)}));
 const changes=[{districtId,physicalChanged:true,visualChanged:false}];
 const plan={schema:'xl-map-02-shadow-object-plan-v1',activationEligible:false,formalRights:null,planId:'d'.repeat(64),baseSnapshotDigest,candidateSnapshotDigest,edits,changes,unchangedDistricts:[]};
 const receipt={stageId:'e'.repeat(64),planId:plan.planId,activationEligible:false,formalRights:null,rollbackSnapshotDigest:baseSnapshotDigest,candidateSnapshotDigest,changes,unchangedDistricts:[]};let sameParcel=true;
 const refs=Object.fromEntries(edits.map((e,i)=>[e.id,{buildingId:e.id,districtId,objectDigest:e.afterObjectDigest,ownerReferenceDigest:String(i+5).repeat(64),activationEligible:false}]));
 const impact=r=>{const core={scope:'candidate-building-impact-v1',ownerReferenceDigest:r.ownerReferenceDigest,buildingId:r.buildingId,districtId,revision,formalWriteAuthorized:false,before:{sourceFootprintM2:10,formalCapacity:null},after:{candidateFootprintM2:20,candidateGrossM2:40,candidateFunctionalRooms:2,capacityScenario:{policyId:r.buildingId,unit:'fixture-spaces',areaScenarioUnits:3}},comparableDelta:{footprintM2:10,officialCapacity:null}};return {...core,digest:h(core)}};
 const index=createCandidateCombination({baseSnapshotDigest,verifyStage:()=>true,resolvePhysicalReference:e=>({...refs[e.id],exclusiveKey:sameParcel?'one-parcel':e.id}),readImpact:impact,readTransportBlock:()=>null});
 const empty=index.readGroup('YD');await assert.rejects(()=>index.select({plan,receipt}),/mutually exclusive/);assert.deepEqual(index.readGroup('YD'),empty);
 sameParcel=false;const added=await index.select({plan,receipt});assert.equal(added.changedGroups.length,4);const national=index.readGroup('YD');assert.equal(national.selectedPhysicalCandidates,2);assert.equal(national.footprintDeltaM2,20);assert.equal(national.scenarioGroups.length,2);assert.equal(national.formalCapacity,null);
 index.rollback(receipt.stageId);assert.deepEqual(index.readGroup('YD'),empty);
});
