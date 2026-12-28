import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {manifest,map,base,owner,pin,physical} from './xl-map-02-a-object-delta-fixture.mjs';
import {shadowObjectValueDigest} from './xl-map-02-a-object-delta.mjs';
import {createCandidateComponentTopology} from './xl-map-02-a-component-topology.mjs';
import {candidateComponentPublicGeometry,componentEvidenceStatus} from './xl-map-02-a-component-public.mjs';
import {createRectilinearRoadEvidenceReview} from './xl-map-02-a-component-road-evidence.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {adaptDevelopmentObjects,readSourceRoadCatalogue,readSourceTransitMarkers} from './xl-map-02-a-registry-sources.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {exportPublicRegistryArchive,openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {initialRegistryLifecyclePin,openPublicRegistryLifecycle} from './xl-map-02-a-registry-lifecycle.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {createCandidateRegistryEditorBridge} from './xl-map-02-a-registry-editor-binding.mjs';
import {createSpatialComparisonSource} from './xl-map-02-a-spatial-comparison.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),t=createCandidateComponentTopology(manifest);
const districts=['YD-BC-01-D01','YD-BC-01-D02'];
const seam=manifest.seams.find(s=>s.districtIds.join()===districts.join()),[a,b]=seam.segments.find(([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])>.1);
const [x,y]=a.map((v,i)=>(v+b[i])/2*pixelsPerKm);
const ids=['isolated-component-public-cross-seam','isolated-component-public-neighbour'];
function candidate(id,rectangles,entrance,connectivity){
 const components=rectangles.map(([rectangle,declaredDistricts],i)=>({componentId:id+'/piece-'+i,sourceObjectId:id,rectangle,declaredDistricts}));
 const declaredDistricts=[...new Set(components.flatMap(c=>c.declaredDistricts))].sort();
 const p=t.checkComponents({components,declaredDistricts,originalEntrance:entrance,connectivity});assert.equal(p.candidateTopologyVerified,true,p.reason);
 return {id,layer:'physical',sourceId:id,districtIds:declaredDistricts,dependencies:p.shardDependencies.map(({districtId,shardDigest})=>({districtId,shardDigest})),appearance:null,
  geometry:{type:'owner-rectilinear-components',entrance,components,connectivity,componentGeometryDigest:p.componentGeometryDigest,originalFootprint:null,entrancePolicy:'declared-district-only'},evidenceDigest:hash({isolatedFixture:id,source:p.pin})};
}
test('exact owner component binding over actual shared source seam, reject bbox, 2 districts atomically and 294 unchanged, browser historical replay',async tctx=>{
 const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 const directory=fs.mkdtempSync('/tmp/xl-map-02-a-registry-'),journalDir=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');let journal,lifecycle,web,browser,allow=true;
 try{
   const records=[
     candidate(ids[0],[[[x-240,y-240,480,480],districts],[[x+240,y-240,240,100],[districts[0]]]],[x-500,y-500],'connected'),
     candidate(ids[1],[[[x-120,y+750,240,240],[districts[1]]]],[x,y+1100],'independent')
   ];
   const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
   const catalogues=[readSourceRoadCatalogue(manifest),readSourceTransitMarkers(map,{sourceRevision:manifest.sourceRevision}).catalogue,
     adaptDevelopmentObjects(districtSites.map(s=>resolver.resolveMapObject({...pin,id:s.id})),{sourceRevision:manifest.sourceRevision,sourceCommit:manifest.sourceRevision})];
   const original=createPublicMapRegistry({manifest,catalogues,verifyCatalogue:c=>catalogues.includes(c)}),old=exportPublicRegistryArchive({directory,registry:original});
   assert.equal(old.objectCount,22654);
   function makeArchive(wrong){
     const rows=records.map(r=>({id:r.id,kind:'building',category:'residential',districtIds:r.districtIds,geometry:candidateComponentPublicGeometry(r.geometry),
       evidenceStatus:componentEvidenceStatus,districtCoverage:'mapped-district'}));
     if(wrong){
       // Deliberately retain a plausible claim and exact district list but
       // fill the missing outside L-notch using the enclosing single rectangle.
       rows[0].geometry.coordinates=[[[[x-240,y-240],[x+480,y-240],[x+480,y+240],[x-240,y+240],[x-240,y-240]]]];
     }
     const catalogue={owner:'isolated-test-component-owner',scope:'isolated-candidate-not-formal-source',sourceRevision:manifest.sourceRevision,sourceCommit:manifest.sourceRevision,records:rows},cats=[...catalogues,catalogue];
     const registry=createPublicMapRegistry({manifest,catalogues:cats,verifyCatalogue:c=>cats.includes(c)});
     const archive=exportPublicRegistryArchive({directory,registry});
     return {archive,mappings:rows.map(r=>({kind:r.kind,id:r.id,beforeRecordDigest:null,afterRecordDigest:registry.readObject({...registry.pin(),kind:r.kind,id:r.id}).recordDigest}))};
   }
   const bad=makeArchive(true),good=makeArchive(false);
   const verifyOwnerRecord=(r,c)=>owner(r,c)||c.operation==='add-physical-candidate'&&records.some(x=>shadowObjectValueDigest(x)===shadowObjectValueDigest(r));
   const journalPin=initialObjectJournalPin(base.snapshotDigest);
   journal=openShadowObjectJournal({directory:journalDir,manifest,baseSnapshot:base,verifyOwnerRecord,expectedJournalPin:journalPin});
   const q={requestId:'exact-component-public-stage',expectedBaseDigest:base.snapshotDigest,declaredDistricts:districts,operations:records.map(record=>({operation:'add-physical-candidate',id:record.id,expectedObjectDigest:null,record}))};
   const stage=journal.stage({...q,expectedJournalPin:journalPin}).receipt;assert.equal(stage.changes.length,2);assert.equal(stage.unchangedDistricts.length,294);assert.equal(stage.componentSet.componentCount,3);
   lifecycle=openPublicRegistryLifecycle({directory,initialArchiveDigest:old.archiveDigest,expectedLifecyclePin:initialRegistryLifecyclePin(old.archiveDigest)});
   let selected=bad,verified=false;
   const bridge=createCandidateRegistryEditorBridge({directory,journal,lifecycle,authorize:()=>allow,
     resolveOwnerArchive:()=>({candidateArchiveDigest:selected.archive.archiveDigest,ownerEvidenceDigest:hash(selected.mappings),mappings:selected.mappings}),
     verifyOwnerArchive:()=>verified});
   verified=true;await assert.rejects(bridge.prepare({stageId:stage.stageId}),/Exact candidate component public geometry mismatch/);
   assert.equal(lifecycle.currentPointer().seq,0);assert.equal(journal.stats().entries,1);
   selected=good;verified=false;await assert.rejects(bridge.prepare({stageId:stage.stageId}),/owner.*evidence rejected|Original candidate binding evidence rejected/);
   assert.equal(lifecycle.currentPointer().seq,0);verified=true;
   const prepared=await bridge.prepare({stageId:stage.stageId});assert.equal(prepared.proof.componentMappings.length,2);
   const cm=prepared.proof.componentMappings.find(c=>c.id===ids[0]);assert.equal(cm.componentCount,2);assert.equal(cm.componentAreaM2,441.6666666666667);
   allow=false;await assert.rejects(bridge.commit({bindingDigest:prepared.bindingDigest}),/permission/);assert.equal(lifecycle.currentPointer().seq,0);
   allow=true;const bound=await bridge.commit({bindingDigest:prepared.bindingDigest});assert.equal(bound.status,'bound-candidate-only');assert.equal(lifecycle.currentPointer().seq,1);
   const oldReader=openPublicRegistryArchive({directory,expectedArchiveDigest:old.archiveDigest}),newReader=openPublicRegistryArchive({directory,expectedArchiveDigest:good.archive.archiveDigest});
   const before=new Map(oldReader.districtPagePins(oldReader.pin()).map(d=>[d.districtId,d.districtDigest]));
   assert.deepEqual(newReader.districtPagePins(newReader.pin()).filter(d=>before.get(d.districtId)!==d.districtDigest).map(d=>d.districtId).sort(),districts);
   for(const id of districts){const p=await bridge.readDistrict({bindingDigest:bound.bindingDigest,districtId:id,kind:'building'});assert.ok(p.page.records.some(r=>r.id===ids[0]));}
   assert.equal(oldReader.readObject({...oldReader.pin(),kind:'building',id:ids[0]}),null);
   const m=createMapManifestReader(manifest),overlay=createSpatialComparisonSource({directory,registryBinding:bridge,readMapManifest:m.readMapManifest,readMapShard:m.readMapShard,
     readPublicRegistry:s=>same(s.pin,oldReader.pin())?oldReader:newReader,authorize:()=>allow});
   const scope={version:'original',pin:oldReader.pin(),districtId:districts[0]},query={bindingDigest:bound.bindingDigest,kind:'building',id:ids[0]};
   const projected=await overlay.readBound(scope,query);assert.equal(projected.original,null);assert.equal(projected.candidate.componentCount,2);
   assert.equal(projected.candidate.componentAreaM2,441.6666666666667);assert.equal(projected.candidate.formalTopologyVerified,false);assert.equal(projected.actualRights,null);assert.equal(projected.unchangedDistrictCount,294);
   assert.equal(projected.candidate.sourceRectangleM2,null);assert.equal(projected.formalNavigationChanged,false);
   if(fs.existsSync(executablePath)){
     const maps=createShadowMapHttpHandler(manifest,{authorize:()=>true}),reg=createPublicRegistryHttpHandler(oldReader,{authorize:()=>true});
     const controller=createCandidateConsole({currentVersion:'original',versions:[{key:'original',pin:oldReader.pin(),baseSnapshotDigest:base.snapshotDigest}],
       call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
       authorizeOwner:()=>true,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,spatialComparison:overlay});
     web=await startCandidateConsoleWeb({controller,authorize:()=>true});browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
     const page=await browser.newPage({viewport:{width:390,height:850}});await page.goto(web.origin);await page.locator('#token').fill(web.token);
     const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
     await done('connect');await page.locator('#districtFilter').fill(districts[0]);await page.locator('#district').selectOption(districts[0]);await done('districtSelect');
     await page.locator('#overlayBinding').fill(bound.bindingDigest);await page.locator('#overlayKind').selectOption('building');await page.locator('#overlayId').fill(ids[0]);await done('overlayBound');
     assert.equal(await page.locator('#overlayCandidateLayer [data-component-index]').count(),2);assert.match(await page.locator('#overlayMeta').textContent(),/441.667㎡/);
     assert.equal(await page.locator('#overlayBaseLayer *').count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
     lifecycle.switchCandidate({requestId:'rewind-exact-component-preview',expectedLifecyclePin:lifecycle.currentPointer().lifecyclePin,candidateArchiveDigest:old.archiveDigest});
     await done('overlayBound');assert.match(await page.locator('#overlayMeta').textContent(),/历史只读/);await done('overlayWithdraw');
     assert.equal(await page.locator('#overlayGraph g').count(),0);
   }else{tctx.diagnostic('Chromium unavailable: only binding/read paths verified');lifecycle.switchCandidate({requestId:'rewind-exact-component-preview',expectedLifecyclePin:lifecycle.currentPointer().lifecyclePin,candidateArchiveDigest:old.archiveDigest});}
   assert.equal((await overlay.readBound(scope,query)).currentCandidateReference,false);
   assert.equal((await bridge.rollbackReference({bindingDigest:bound.bindingDigest})).objectSnapshotDigest,base.snapshotDigest);
   assert.equal(lifecycle.currentPointer().archiveDigest,old.archiveDigest);assert.equal(lifecycle.currentPointer().seq,2);
   console.log(JSON.stringify({originalObjects:old.objectCount,changedDistricts:districts,unchangedDistricts:294,componentAreas:prepared.proof.componentMappings.map(c=>c.componentAreaM2),
      bboxRejected:true,formalNavigationChanged:false,realChromium:fs.existsSync(executablePath),candidateSnapshotDigest:stage.candidateSnapshotDigest}));
 }finally{await browser?.close();await web?.close();journal?.close();lifecycle?.close();fs.rmSync(directory,{recursive:true,force:true});fs.rmSync(journalDir,{recursive:true,force:true})}
});
const roadFile=process.env.XL_MAP_A_B26_FIXTURE,archiveFixture=process.env.XL_MAP_A_FULL_REGISTRY?JSON.parse(process.env.XL_MAP_A_FULL_REGISTRY):null;
test('separate actual C30/B26 candidate source preserves A geometry and blocked native bus evidence, no old C24 overwrite',{skip:!roadFile||!archiveFixture},async()=>{
 const bytes=fs.readFileSync(roadFile),expected='62bdcd8540d65770bff02b1beb3535bfc3a25c8ecc0d066d1bf5125d196720fa';
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'365ed272158c98047f9fd00f43bcdbdc9a92f5f2ca8cae4e572b0801f23fd9c7');
 const evidence=JSON.parse(bytes),ownerCommit='cfa603f4f37878c37ddefbf2bd7a68be81ccebc9';
 const registry=openPublicRegistryArchive({directory:archiveFixture.directory,expectedArchiveDigest:archiveFixture.archiveDigest});
 let permit=true;const reader=createRectilinearRoadEvidenceReview({manifest,readRegistry:()=>registry,authorize:()=>permit,
   verifyOwnerReview:r=>r.ownerCommit===ownerCommit&&r.expectedReviewDigest===expected&&same(r.request,evidence.request)&&same(r.receipt,evidence.receipt)});
 const q={...evidence,ownerCommit,expectedReviewDigest:expected},r=await reader.review(q);
 assert.equal(r.componentDigest,'cdd6c93b619ce24dade4b05336730c03d0deb5aa3b61b4aadfa65a0c9e427400');
 assert.notEqual(r.componentDigest,'9e91936cddae80f80e7749988a809ffcd06982e04e79dfc8e0558e3a58901134');assert.equal(r.componentAreaM2,131.51388888888889);
 assert.equal(r.originalDoorPreserved,true);assert.equal(r.roadObservation.groundSamples,680);assert.equal(r.roadObservation.footwayHits,0);
 assert.equal(r.roadObservation.validOriginalPoses,4775);assert.equal(r.roadObservation.lostPhysical,33);assert.equal(r.roadObservation.lostHypotheticalMargin,43);
 assert.equal(r.mayStagePhysical,false);assert.equal(r.activationEligible,false);assert.equal(r.actualLandRights,null);
 const fake=structuredClone(q);fake.request.componentDigest='9e91936cddae80f80e7749988a809ffcd06982e04e79dfc8e0558e3a58901134';await assert.rejects(reader.review(fake),/mismatch/);
 permit=false;await assert.rejects(reader.review(q),/permission/);
});
