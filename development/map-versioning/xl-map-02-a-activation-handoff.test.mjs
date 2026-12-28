import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {manifest,map,physical,owner,visual,pin} from './xl-map-02-a-object-delta-fixture.mjs';
import {createShadowObjectIndex} from './xl-map-02-a-object-delta.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {adaptDevelopmentObjects,adaptNonresidentialSurvey,readSourceRoadCatalogue,readSourceTransitMarkers} from './xl-map-02-a-registry-sources.mjs';
import {openPublicRegistryArchive,exportPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {initialRegistryLifecyclePin,openPublicRegistryLifecycle} from './xl-map-02-a-registry-lifecycle.mjs';
import {createCandidateRegistryEditorBridge} from './xl-map-02-a-registry-editor-binding.mjs';
import {createOwnerReadinessReceiptAdapter} from './xl-map-02-a-owner-readiness-adapter.mjs';
import {createHandoffPackageArchive} from './xl-map-02-a-handoff-package.mjs';
import {createMapActivationHandoff} from './xl-map-02-a-activation-handoff.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function actualReadinessAdapter(f){
 const E=await import('./xl-map-02-e-owner-review-report.mjs'),C=await import('./xl-map-02-c-new-housing.mjs');
 const d=JSON.parse(fs.readFileSync(f.dReview,'utf8')),c=JSON.parse(fs.readFileSync(f.cReview,'utf8')),revision=d.revision,districtId=d.districtId;
 assert.deepEqual(await C.reviewNewHousingPlacement(c.proposal),c.blockedReceipt);
 assert.equal(hash(c.source.geometry),c.source.geometryDigest);
 const records={'D-existing-building':{impact:d.impact,aObject:d.aObject,roadReview:d.roadReview},
  'B-road-dependency':{roadReview:d.roadReview},'C-new-residential-site':{proposal:c.proposal,review:c.blockedReceipt}};
 const refs=Object.entries(records).map(([kind,record])=>({kind,districtId,revision,objectId:kind==='C-new-residential-site'?c.proposal.sourceSiteId:d.impact.buildingId,
  ownerReferenceDigest:kind==='C-new-residential-site'?c.proposal.proposalDigest:d.impact.ownerReferenceDigest,referenceDigest:hash(record)}));
 const p={revision,manifestDigest:c.proposal.sourcePin.manifestDigest,mapShardDigest:c.proposal.sourceShardDigest,reviewSetDigest:hash(refs),ownerSourceDigest:hash([d.sourcePins,c.sourcePins])};
 const source=E.createDistrictOwnerReviewSource({revision,readReferences:()=>refs,readRecord:r=>records[r.kind],
   verifyOwnerReference:(r,x)=>r.referenceDigest===hash(x)&&refs.some(q=>q.kind===r.kind&&q.ownerReferenceDigest===r.ownerReferenceDigest)});
 const expectedReportDigest='937661bf5d829021f1a8e1bd71594d667e34375495d2e75fecac487623e3fb13';
 const report=await source.readDistrict({districtId,pin:p});assert.equal(report.digest,expectedReportDigest);
 const readiness=E.createOwnerReadinessEvidenceReader({readDistrictReport:source.readDistrict,readCurrentPin:()=>p});
 const readEvidence=()=>readiness({districtId,objectId:d.aObject.objectId,ownerReferenceDigest:d.aObject.ownerReferenceDigest,expectedReportDigest,pin:p});
 const first=await readEvidence();assert.equal(first.evidenceDigest,'6121deb6ad64a31d53d014377d2393c2ac115f166c2c837c43500973786a65a3');assert.equal(first.formalApproval,false);
 return createOwnerReadinessReceiptAdapter({
   readOwnerReport:async q=>q.districtId===districtId&&q.objectId===d.aObject.objectId&&q.ownerReferenceDigest===d.aObject.ownerReferenceDigest?source.readDistrict({districtId,pin:p}):null,
   verifyOriginalReport:async (r,{edit})=>{
     if(r.digest!==expectedReportDigest||edit.id!==d.aObject.objectId||edit.ownerEvidenceDigest!==d.aObject.ownerReferenceDigest)return false;
     const v=await readEvidence();return v&&v.evidenceDigest===first.evidenceDigest&&v.formalApproval===false?{verified:true,readinessEvidenceDigest:v.evidenceDigest}:false;
   }
 });
}
test('actual F visual and D physical candidate handoff: distinct owner gates, stale/forged/withdrawn receipts and real read-only report export',async t=>{
 const {chromium}=require('playwright');const executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 const registryDir=fs.mkdtempSync('/tmp/xl-map-02-a-registry-'),journalDir=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
 let journal,lifecycle,web,browser,allowed=true,receiptMode='candidate',artifactMode='missing',staleReceipt=null;
 try{
   const d=JSON.parse(fs.readFileSync(new URL('./xl-map-02-a-d-school-fixture.json',import.meta.url)));
   const tile=map.at(...d.originalMarkerWorld),lot=tile.lots.find(x=>x.plotId===d.id);assert.deepEqual([tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],d.originalRectWorld);
   const polygon=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
   const geometry=rect=>({type:'owner-footprint-polygon',entrance:d.originalMarkerWorld,footprint:polygon(rect)});
   const original={id:d.id,layer:'physical',sourceId:d.id,districtIds:[d.districtId],dependencies:[{districtId:d.districtId,shardDigest:manifest.shards.find(s=>s.districtId===d.districtId).digest}],
    geometry:geometry(d.originalRectWorld),appearance:null,evidenceDigest:d.candidateFloorDigest};
   const proposed={...original,geometry:geometry(d.proposedRectWorld),evidenceDigest:d.requestDigest};
   const verifyOwnerRecord=(r,c)=>r?.id===d.id&&(c.operation==='base'&&same(r,original)||c.operation==='replace-physical-geometry'&&same(r,proposed))||owner(r,c);
   const snapshot=createShadowObjectIndex({manifest,records:[...physical,original],verifyOwnerRecord});
   let journalPin=initialObjectJournalPin(snapshot.snapshotDigest);
   journal=openShadowObjectJournal({directory:journalDir,manifest,baseSnapshot:snapshot,verifyOwnerRecord,expectedJournalPin:journalPin});
   const stage=q=>{const plan=journal.planObjectDelta(q),v=journal.validateObjectDelta({...q,expectedPlanId:plan.planId});
     const out=journal.stage({...q,expectedPlanId:plan.planId,expectedValidationDigest:v.validationDigest,expectedJournalPin:journalPin});journalPin=out.journalPin;return out.receipt};
   const visualStage=stage({requestId:'handoff-actual-F',expectedBaseDigest:snapshot.snapshotDigest,declaredDistricts:visual.districtIds,
      operations:[{operation:'add-visual',id:visual.id,expectedObjectDigest:null,record:visual}]});
   const physicalStage=stage({requestId:'handoff-actual-D',expectedBaseDigest:snapshot.snapshotDigest,declaredDistricts:[d.districtId],
      operations:[{operation:'replace-physical-geometry',id:d.id,expectedObjectDigest:snapshot.objects.find(x=>x.id===d.id).objectDigest,record:proposed}]});
   const mixedStage=stage({requestId:'handoff-actual-D-and-F',expectedBaseDigest:snapshot.snapshotDigest,declaredDistricts:[d.districtId,...visual.districtIds],
      operations:[{operation:'replace-physical-geometry',id:d.id,expectedObjectDigest:snapshot.objects.find(x=>x.id===d.id).objectDigest,record:proposed},
       {operation:'add-visual',id:visual.id,expectedObjectDigest:null,record:visual}]});
   assert.equal(mixedStage.candidateSnapshotDigest,'2f6af8bf2b7b3ec9006864a3ff78616be3b3c915340033f861e34d3f5e72f447');
   const originalReadiness=process.env.XL_MAP_E_REVIEW_FIXTURE?await actualReadinessAdapter(JSON.parse(process.env.XL_MAP_E_REVIEW_FIXTURE)):null;
   const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
   const school=(rect,sourceRevision)=>adaptNonresidentialSurvey({scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',districts:[{district:d.districtId,buildings:[{id:d.id,use:'education',footprintRectWorld:rect,originalDoorWorld:d.originalMarkerWorld}]}]},
    {sourceCommit:d.sourceDCommit,sourceRevision});
   const catalogues=[readSourceRoadCatalogue(manifest),readSourceTransitMarkers(map,{sourceRevision:manifest.sourceRevision}).catalogue,
     adaptDevelopmentObjects(districtSites.map(x=>resolver.resolveMapObject({...pin,id:x.id})),{sourceRevision:manifest.sourceRevision,sourceCommit:manifest.sourceRevision}),school(d.originalRectWorld,manifest.sourceRevision)];
   const originalRegistry=createPublicMapRegistry({manifest,catalogues,verifyCatalogue:c=>catalogues.includes(c)});
   const old=exportPublicRegistryArchive({directory:registryDir,registry:originalRegistry});
   const candidateManifest={...manifest,sourceRevision:'isolated-D-unplaced-handoff'},candidateCatalogues=[...catalogues.slice(0,-1).map(c=>({...structuredClone(c),sourceRevision:candidateManifest.sourceRevision})),school(d.proposedRectWorld,candidateManifest.sourceRevision)];
   const candidateRegistry=createPublicMapRegistry({manifest:candidateManifest,catalogues:candidateCatalogues,verifyCatalogue:c=>candidateCatalogues.includes(c)});
   const candidate=exportPublicRegistryArchive({directory:registryDir,registry:candidateRegistry});
   const initialPin=initialRegistryLifecyclePin(old.archiveDigest);
   lifecycle=openPublicRegistryLifecycle({directory:registryDir,initialArchiveDigest:old.archiveDigest,expectedLifecyclePin:initialPin});
   const mapping={kind:'building',id:d.id,beforeRecordDigest:originalRegistry.readObject({...originalRegistry.pin(),kind:'building',id:d.id}).recordDigest,
     afterRecordDigest:candidateRegistry.readObject({...candidateRegistry.pin(),kind:'building',id:d.id}).recordDigest};
   const bridge=createCandidateRegistryEditorBridge({directory:registryDir,lifecycle,journal,authorize:()=>allowed,
     resolveOwnerArchive:()=>({candidateArchiveDigest:candidate.archiveDigest,ownerEvidenceDigest:d.requestDigest,mappings:[mapping]}),
     verifyOwnerArchive:({proof,evidence})=>proof.ownerEvidenceDigest===d.requestDigest&&same(proof.mappings,[mapping])&&
       evidence.operations.some(o=>same(o.record,proposed))&&evidence.operations.length<=2});
   const handoff=createMapActivationHandoff({journal,lifecycle,registryBinding:bridge,
     readArchivePin:async archiveDigest=>openPublicRegistryArchive({directory:registryDir,expectedArchiveDigest:archiveDigest}).pin(),
     classifyPhysicalOwner:({edit})=>edit.id===d.id&&edit.ownerEvidenceDigest===d.requestDigest?{authority:'D',objectId:d.id,evidenceDigest:d.requestDigest}:null,
     readAuthorityReceipts:async ({scope,scopePinDigest,requirements})=>{
       if(receiptMode==='withdrawn')return [];
       if(receiptMode==='stale')return [staleReceipt];
       const r=(receiptMode==='fake-formal'?requirements.find(r=>r.authority==='D'):null)??requirements.find(r=>r.authority==='D'||r.authority==='F');assert.ok(r);
       const core={authority:r.authority,requirementId:r.requirementId,scopePinDigest,districtIds:r.districtIds,objectIds:r.objectIds,
         evidenceDigest:r.authority==='D'?d.requestDigest:visual.evidenceDigest,result:receiptMode==='fake-formal'?'accepted':'review-only'};
       const receipt={...core,receiptDigest:receiptMode==='forged'?'f'.repeat(64):hash(core)};
       if(r.authority==='F')staleReceipt=receipt;
       const originals=originalReadiness?await originalReadiness.readAuthorityReceipts({scope,scopePinDigest,requirements}):[];
       if(receiptMode==='candidate'&&originals.some(x=>x.authority===r.authority))return originals;
       return [...originals.filter(x=>x.authority!==r.authority),receipt];
     },
     verifyAuthorityReceipt:async (r,ctx)=>await originalReadiness?.verifyAuthorityReceipt(r,ctx)??(r.evidenceDigest===d.requestDigest||r.evidenceDigest===visual.evidenceDigest?'candidate-evidence-verified':null),
     readPriorOwnerEvidence:q=>originalReadiness?originalReadiness.readPriorOwnerEvidence(q):[],
     readArtifactEvidence:()=>artifactMode==='missing'?null:{sourceKind:'synthetic-test-not-publisher',input:{}},
     verifyArtifactAuthority:()=>false,readIntegrationBaseline:()=>({revision:'8932b1c4d2c1262f0ced25bbff9442037e2c5046',release:'R858',workerSha:null,upstreamReceipt:{release:'R856',deploymentId:'7c800672-ca7f-47d4-9539-b7274d029c71',workerShaPrefix:'cbaaab0e',moduleCount:43,bindingCount:77,reportedSignedAssets:66,trafficPercent:100}}),authorize:()=>allowed});
   const packages=createHandoffPackageArchive({directory:registryDir,handoff,authorize:()=>allowed});
   const visualReport=await handoff.review({stageId:visualStage.stageId,expectedLifecyclePin:initialPin});
   assert.deepEqual(visualReport.requirements.map(r=>r.authority),['map-owner','F','H','publisher']);
   assert.equal(visualReport.scope.registry.bindingStatus,'visual-only-no-public-geometry-change');
   assert.equal(visualReport.scope.registry.candidateRegistryPin.registryDigest,originalRegistry.pin().registryDigest);
   assert.equal(visualReport.status,'blocked');assert.ok(visualReport.blockers.some(b=>b.code==='candidate-source-baseline-differs-from-current-integration'));assert.equal(visualReport.scope.integrationBaseline.release,'R858');assert.equal(visualReport.artifact.disposition,'actual-artifact-unavailable');
   assert.equal(visualReport.receipts.find(r=>r.authority==='F').status,'candidate-evidence-only');
   const visualPackage=await packages.create({stageId:visualStage.stageId,expectedLifecyclePin:initialPin,expectedReportDigest:visualReport.reportDigest});
   receiptMode='withdrawn';
   const withdrawn=await handoff.review({stageId:visualStage.stageId,expectedLifecyclePin:initialPin,expectedReportDigest:visualReport.reportDigest});
   assert.equal(withdrawn.previousReviewMatches,false);assert.equal(withdrawn.receipts.find(r=>r.authority==='F').status,'missing-original-receipt');
   receiptMode='forged';
   const forged=await handoff.review({stageId:physicalStage.stageId,expectedLifecyclePin:initialPin});
   assert.ok(forged.blockers.some(b=>b.code==='physical-stage-not-current-bound'));
   assert.deepEqual(forged.requirements.map(r=>r.authority),['map-owner','B','D','E','rights-holder','H','publisher']);
   assert.equal(forged.receipts.find(r=>r.authority==='D').status,'unverified-or-stale-receipt');
   if(originalReadiness){assert.equal(forged.priorCandidateEvidence.length,3);assert.ok(forged.priorCandidateEvidence.every(x=>x.currentAcceptance===false&&x.readinessEvidenceDigest==='6121deb6ad64a31d53d014377d2393c2ac115f166c2c837c43500973786a65a3'))}
   const prepared=await bridge.prepare({stageId:mixedStage.stageId}),bound=await bridge.commit({bindingDigest:prepared.bindingDigest});
   receiptMode='fake-formal';artifactMode='synthetic';
   const physicalReport=await handoff.review({stageId:mixedStage.stageId,bindingDigest:bound.bindingDigest,expectedLifecyclePin:bound.receipt.lifecyclePin});
   assert.equal(physicalReport.status,'blocked');assert.equal(physicalReport.activationEligible,false);
   assert.ok(!physicalReport.blockers.some(b=>b.code==='physical-stage-not-current-bound'));
   assert.equal(physicalReport.receipts.find(r=>r.authority==='D').status,'candidate-evidence-only'); // accepted text alone never becomes formal
   assert.equal(physicalReport.artifact.disposition,'original-publisher-artifact-authority-unverified');
   assert.equal(physicalReport.scope.registry.parentRegistryPin.registryDigest,originalRegistry.pin().registryDigest);
   assert.equal(physicalReport.scope.registry.candidateRegistryPin.registryDigest,candidateRegistry.pin().registryDigest);
   receiptMode='stale';
   const oldAfter=await handoff.review({stageId:visualStage.stageId,expectedLifecyclePin:initialPin,expectedReportDigest:visualReport.reportDigest});
   assert.equal(oldAfter.previousReviewMatches,false);assert.ok(oldAfter.blockers.some(b=>b.code==='stale-candidate-pointer'));
   assert.equal(oldAfter.receipts.find(r=>r.authority==='F').status,'unverified-or-stale-receipt');
   receiptMode='candidate';artifactMode='missing';
   const maps=createShadowMapHttpHandler(manifest,{authorize:()=>true}),reg=createPublicRegistryHttpHandler(originalRegistry,{authorize:()=>true});
   const ctrl=createCandidateConsole({versions:[{key:'original',pin:originalRegistry.pin(),baseSnapshotDigest:snapshot.snapshotDigest}],currentVersion:'original',
     call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
     authorizeOwner:()=>true,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,activationHandoff:handoff,handoffPackages:packages});
   web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});
   browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
   const page=await browser.newPage({viewport:{width:390,height:850},acceptDownloads:true});
   await page.goto(web.origin);await page.locator('#token').fill(web.token);
   const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
   await done('connect');await done('handoffPointer');assert.equal(await page.locator('#handoffPin').inputValue(),bound.receipt.lifecyclePin);
   await page.locator('#handoffStage').fill(mixedStage.stageId);await page.locator('#handoffBinding').fill(bound.bindingDigest);
   await done('handoffReport');const report=JSON.parse(await page.locator('#handoffView').textContent());
   assert.equal(report.status,'blocked');assert.equal(report.artifact.disposition,'actual-artifact-unavailable');assert.equal(report.formalPublishAuthorized,false);
   if(originalReadiness){
     const b=report.receipts.find(r=>r.authority==='B'),e=report.receipts.find(r=>r.authority==='E'),dReceipt=report.receipts.find(r=>r.authority==='D');
     assert.equal(b.status,'owner-blocked');assert.equal(e.status,'owner-blocked');assert.equal(dReceipt.status,'candidate-evidence-only');
     assert.equal(b.originalReviews[0].reason,'cross-tile-owner-unknown');assert.equal(e.originalReviews[0].readinessEvidenceDigest,'6121deb6ad64a31d53d014377d2393c2ac115f166c2c837c43500973786a65a3');
     assert.equal(report.priorCandidateEvidence.length,0);
     console.log(JSON.stringify({originalReadinessEvidence:e.originalReviews[0].readinessEvidenceDigest,bStatus:b.status,eStatus:e.status,dStatus:dReceipt.status,matchedSnapshot:report.scope.candidateSnapshotDigest}));
   }
   receiptMode='withdrawn';await page.locator('#handoffExport').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('原报告已变更'));
   assert.notEqual(JSON.parse(await page.locator('#handoffView').textContent()).reportDigest,report.reportDigest);
   receiptMode='candidate';await done('handoffReport');
   const download=page.waitForEvent('download');await done('handoffExport');const file=await download,downloaded=JSON.parse(fs.readFileSync(await file.path(),'utf8'));assert.equal(downloaded.reportDigest,report.reportDigest);assert.equal(downloaded.previousReviewMatches,true);assert.deepEqual(downloaded.scope,report.scope);
   await done('packageCreate');const packageA=await page.locator('#packageDigest').inputValue();
   assert.equal(await page.locator('#packageInventory li').count(),66);
   assert.match(await page.locator('#packageSummary').textContent(),/正式原回执 0/);
   const all=await packages.read({packageDigest:packageA,filter:'all'});
   assert.equal(all.publisherRequest.currentWorkerSha256,null);assert.equal(all.publisherRequest.observedUpstreamRelease.workerShaPrefix,'cbaaab0e');assert.equal(all.publisherRequest.observedUpstreamRelease.formalCandidateApproval,false);assert.equal(all.publisherRequest.currentIntegrationRevision,'8932b1c4d2c1262f0ced25bbff9442037e2c5046');
   assert.equal(all.signedInventory.length,66);assert.ok(all.signedInventory.every(x=>x.currentRawSha256===null&&x.currentGzipSha256===null));
   await page.locator('#packageFilter').selectOption('candidate-only');await done('packageRead');
   const candidateRows=await page.locator('#packageRows tr').count();assert.ok(candidateRows>0);
   await page.locator('#packageFilter').selectOption('formal-verified');await done('packageRead');assert.equal(await page.locator('#packageRows tr').count(),0);
   await page.locator('#packageFilter').selectOption('blocked');await done('packageRead');assert.equal(await page.locator('#packageRows tr').count(),all.totals.notFormallyAccepted);
   await page.locator('#packageFilter').selectOption('all');
   await page.locator('#packagePrevious').fill(visualPackage.packageDigest);await done('packageCompare');
   const versionCompare=JSON.parse(await page.locator('#packageDiff').textContent());
   assert.equal(versionCompare.sameStage,false);assert.equal(versionCompare.sameCandidateSnapshot,false);
   assert.equal(versionCompare.beforeRegistry.current.archiveDigest,old.archiveDigest);assert.equal(versionCompare.afterRegistry.current.archiveDigest,candidate.archiveDigest);
   assert.match(await page.locator('#packageDiffSummary').textContent(),/不同原stage/);
   receiptMode='withdrawn';await page.locator('#packageCreate').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('拒绝 / 未完成'));
   assert.equal(await page.locator('#packageDigest').inputValue(),packageA);
   await done('handoffReport');await done('packageCreate');const packageB=await page.locator('#packageDigest').inputValue();assert.notEqual(packageA,packageB);
   await page.locator('#packagePrevious').fill(packageA);await done('packageCompare');
   const diff=JSON.parse(await page.locator('#packageDiff').textContent());assert.equal(diff.sameStage,true);assert.ok(diff.receiptChanges.length>0);assert.ok(diff.blockersAdded.length>0);
   assert.match(await page.locator('#packageDiffSummary').textContent(),/回执变化/);
   const packetWait=page.waitForEvent('download');await done('packageExport');const packetFile=await packetWait,packet=JSON.parse(fs.readFileSync(await packetFile.path(),'utf8'));
   assert.equal(packet.packageDigest,packageB);assert.equal(hash(packet.package),packageB);assert.equal(packet.package.localPackageNotSignature,true);assert.equal(packet.historicalSnapshotOnly,true);
   assert.equal(packet.package.report.status,'blocked');assert.ok(packet.package.signedInventory.every(x=>x.status==='awaiting-current-publisher-pin'));
   const cleanup=lifecycle.dryRunCleanup({protectedContentDigests:[visualPackage.packageDigest,packageA,packageB]});assert.equal(cleanup.deletedCount,0);assert.ok(!cleanup.unreferencedDigests.includes(visualPackage.packageDigest)&&!cleanup.unreferencedDigests.includes(packageA)&&!cleanup.unreferencedDigests.includes(packageB));
   fs.appendFileSync(registryDir+'/'+packageA+'.json',' ');await assert.rejects(packages.read({packageDigest:packageA}),/digest mismatch/);
   console.log(JSON.stringify({handoffPackages:[visualPackage.packageDigest,packageA,packageB],differentStageComparison:true,receiptChanges:diff.receiptChanges.length,formalReceipts:0,historicalSignedInventory:66,readableFilter:true,downloadPackageVerified:true}));
   assert.equal(await page.locator('button').filter({hasText:'正式激活'}).count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   allowed=false;await page.locator('#handoffReport').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('拒绝'));
   assert.equal(lifecycle.currentPointer().seq,1);assert.equal(journal.stats().entries,3);
   console.log(JSON.stringify({visualRequired:visualReport.requirements.map(r=>r.authority),physicalRequired:physicalReport.requirements.map(r=>r.authority),reportDigest:report.reportDigest,
      formalArtifactAvailable:false,allReportsBlocked:true,downloadVerified:true,activationApiAbsent:true}));
 }finally{await browser?.close();await web?.close();journal?.close();lifecycle?.close();fs.rmSync(registryDir,{recursive:true,force:true});fs.rmSync(journalDir,{recursive:true,force:true})}
});
