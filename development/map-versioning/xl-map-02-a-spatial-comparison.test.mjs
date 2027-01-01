import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {manifest,map,pin} from './xl-map-02-a-object-delta-fixture.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {adaptNonresidentialSurvey} from './xl-map-02-a-registry-sources.mjs';
import {createShadowObjectIndex} from './xl-map-02-a-object-delta.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {initialRegistryLifecyclePin,openPublicRegistryLifecycle} from './xl-map-02-a-registry-lifecycle.mjs';
import {exportPublicRegistryArchive,openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createCandidateRegistryEditorBridge} from './xl-map-02-a-registry-editor-binding.mjs';
import {createSpatialComparisonSource} from './xl-map-02-a-spatial-comparison.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const cFixture=process.env.XL_MAP_A_C_OVERLAY_FIXTURE?JSON.parse(process.env.XL_MAP_A_C_OVERLAY_FIXTURE):null;
const polygon=([x,y,w,h])=>[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]];
async function actualCProviders(f,full){
 const C23=await import('./xl-map-02-c-deficient-retrofit.mjs'),C24=await import('./xl-map-02-c-deficient-alternatives.mjs');
 const deficits=JSON.parse(fs.readFileSync(f.deficitExport,'utf8')),alternatives=JSON.parse(fs.readFileSync(f.alternativesReport,'utf8'));
 assert.ok(C23.verifyDeficientAreaExport(deficits));assert.equal(deficits.exportDigest,'58383f95563c7934a5bf93cd5f4598e980ba8fa299f8d42067815e9daaa473af');
 assert.equal(deficits.rows.length,296);assert.equal(alternatives.districts.length,296);assert.equal(alternatives.sourcePins.C,'35ec6c8dfa3bd6626ea1d552d3f1a6481e866a33');
 assert.equal(alternatives.totals.chosenNoObservedBuildings,1);
 const bEvidence=f.bEvidence?JSON.parse(fs.readFileSync(f.bEvidence,'utf8')):null,bLayer=f.bLayer?JSON.parse(fs.readFileSync(f.bLayer,'utf8')):null;
 if(bEvidence||bLayer){
   assert.ok(bEvidence&&bLayer);assert.equal(createHash('sha256').update(fs.readFileSync(f.bEvidence)).digest('hex'),'503d90295085b1486a2f14c60fb1d6bd9b1d331e859943137ebda394ace76400');
   const {layerDigest,...layer}=bLayer;assert.equal(hash(layer),layerDigest);assert.equal(layerDigest,'b937d1286cd9aa66b6e02c0b6eb570fb9bd3015def58e84b0356dbf4fab0492d');
   assert.equal(layer.currentIndependentlyReviewedCount,1);assert.equal(layer.unreviewedByCurrentOwnerCount,10548);
   assert.equal(layer.entries[0].reviewDigest,bEvidence.receipt.reviewDigest);
 }
 const road=scope=>bEvidence&&bLayer&&scope.sourceId===bEvidence.request.buildingId&&scope.districtId===bEvidence.request.districtId?{...bEvidence,ownerCommit:bLayer.entries[0].ownerCommit,layerDigest:bLayer.layerDigest}:null;
 const rowFor=districtId=>deficits.rows.find(r=>r.districtId===districtId);
 function districtRows(districtId){
   const district=alternatives.districts.find(d=>d.district===districtId);assert.ok(district);
   const rows=[];let offset=0;
   do{const page=C24.readDeficientAlternativeDistrictPage(alternatives,districtId,{expectedDigest:district.districtDigest,offset,limit:200});
     assert.ok(page);rows.push(...page.rows);offset=page.nextOffset;}while(offset!==null);
   return {districtDigest:district.districtDigest,rows};
 }
 const ref=(row,districtDigest)=>hash({districtDigest,id:row.id,mappingDigest:row.mappingDigest,chosen:row.chosen,door:row.originalDoorPoint});
 function candidate(scope,candidateId){
   if(!same(scope.pin,full.pin()))return null;
   const {districtDigest,rows}=districtRows(scope.districtId),row=rows.find(x=>'C24/'+x.id===candidateId);
   if(!row)return null;
   const original=full.readObject({...full.pin(),kind:'building',id:row.id});
   // Earlier original public source catalogue is separately pinned; compare
   // exact original geometry and marker with original C24 source evidence.
   if(!original||!same(original.geometry.coordinates,row.originalRect))return null;
   const entrance=full.readObject({...full.pin(),kind:'public-entrance',id:row.id});
   if(!entrance||!same(entrance.geometry.coordinates,row.originalDoorPoint))return null;
   const chosen=row.chosen,components=chosen?.components;
   const geometry=chosen?components?{type:'MultiPolygon',frame:'world-units',coordinates:components.map(polygon)}:
      {type:'Rectangle',frame:'world-units',coordinates:chosen.envelope}:null;
   return {schema:'xl-map-02-public-unplaced-overlay-v1',owner:'C',candidateId,sourceId:row.id,sourceKind:'building',districtId:row.district,
     sourceRevision:alternatives.sourcePins.mapRevision,ownerSourceCommit:alternatives.sourcePins.C,sourceRecordDigest:original.recordDigest,sourceGeometryRevision:original.geometryRevision,
     ownerReferenceDigest:ref(row,districtDigest),candidateGeometry:geometry,geometryScope:geometry?(components?'owner-components-not-verified-union':'owner-outline'):'unavailable',
     candidateAreaM2:chosen?.candidateGroundM2??null,originalDoorPoint:row.originalDoorPoint,candidateDoorPoint:row.originalDoorPoint,
     placement:geometry?'unplaced-alternative':'unplaced-source-review-no-geometry',observedConflict:chosen?.observedConflict??null,
     ownerReviewBlockedReason:chosen?.ownerReviewBlockedReason??'original-owner-geometry-unavailable',candidateTopologyVerified:false,actualRights:null,actualCapacity:null,activationEligible:false};
 }
 return {
   readOwnerDistrictSummary:scope=>{const row=rowFor(scope.districtId);return row?{...row,sourceRevision:deficits.sourcePins.mapRevision,ownerSourceCommit:'4f163b32056a79e05fc97f4d801c243bf05919f2',exportDigest:deficits.exportDigest}:null},
   verifyOwnerDistrictSummary:(r,scope)=>C23.verifyDeficientAreaExport(deficits)&&r.exportDigest===deficits.exportDigest&&r.summaryDigest===rowFor(scope.districtId).summaryDigest,
   listOwnerCandidates:scope=>{if(!same(scope.pin,full.pin()))return [];const {districtDigest,rows}=districtRows(scope.districtId);
     return rows.map(row=>({candidateId:'C24/'+row.id,sourceId:row.id,sourceKind:'building',owner:'C',ownerReferenceDigest:ref(row,districtDigest)}));},
   readOwnerCandidate:scope=>candidate(scope,scope.candidateId),
   verifyOwnerCandidate:(r,scope)=>same(r,candidate(scope,r.candidateId)),
   readOwnerRoadEvidence:road,
   verifyOwnerRoadEvidence:(e,{scope,ownerCandidate})=>same(e,road({...scope,sourceId:ownerCandidate.sourceId}))
 };
}
test('exact original/bound D public overlay and optional nationwide original C deficiency/component evidence through real Chrome',async t=>{
 const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 const directory=fs.mkdtempSync('/tmp/xl-map-02-a-registry-'),journalDir=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
 let journal,lifecycle,web,browser,allowed=true;
 try{
   const d=JSON.parse(fs.readFileSync(new URL('./xl-map-02-a-d-school-fixture.json',import.meta.url))),geometry=rect=>({type:'owner-footprint-polygon',entrance:d.originalMarkerWorld,footprint:{type:'Polygon',coordinates:polygon(rect)}});
   const tile=map.at(...d.originalMarkerWorld),lot=tile.lots.find(x=>x.plotId===d.id);assert.deepEqual([tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],d.originalRectWorld);
   const baseObject={id:d.id,layer:'physical',sourceId:d.id,districtIds:[d.districtId],dependencies:[{districtId:d.districtId,shardDigest:manifest.shards.find(s=>s.shardId===d.districtId).digest}],
     geometry:geometry(d.originalRectWorld),appearance:null,evidenceDigest:d.candidateFloorDigest};
   const proposed={...baseObject,geometry:geometry(d.proposedRectWorld),evidenceDigest:d.requestDigest};
   const owner=(r,c)=>c.operation==='base'&&same(r,baseObject)||c.operation==='replace-physical-geometry'&&same(r,proposed);
   const base=createShadowObjectIndex({manifest,records:[baseObject],verifyOwnerRecord:owner});
   const journalPin=initialObjectJournalPin(base.snapshotDigest);
   journal=openShadowObjectJournal({directory:journalDir,manifest,baseSnapshot:base,verifyOwnerRecord:owner,expectedJournalPin:journalPin});
   const q={requestId:'actual-D-public-overlay',expectedBaseDigest:base.snapshotDigest,declaredDistricts:[d.districtId],operations:[{operation:'replace-physical-geometry',id:d.id,expectedObjectDigest:base.objects[0].objectDigest,record:proposed}]};
   const stage=journal.stage({...q,expectedJournalPin:journalPin}).receipt;
   function source(rect,m){
     const catalog=adaptNonresidentialSurvey({scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',districts:[{district:d.districtId,buildings:[{id:d.id,use:'education',footprintRectWorld:rect,originalDoorWorld:d.originalMarkerWorld}]}]},
       {sourceCommit:d.sourceDCommit,sourceRevision:m.sourceRevision});
     return createPublicMapRegistry({manifest:m,catalogues:[catalog],verifyCatalogue:x=>x===catalog});
   }
   const original=source(d.originalRectWorld,manifest),candidate=source(d.proposedRectWorld,{...manifest,sourceRevision:'isolated-D-unplaced-overlay'});
   const a=exportPublicRegistryArchive({directory,registry:original}),b=exportPublicRegistryArchive({directory,registry:candidate}),startPin=initialRegistryLifecyclePin(a.archiveDigest);
   lifecycle=openPublicRegistryLifecycle({directory,initialArchiveDigest:a.archiveDigest,expectedLifecyclePin:startPin});
   const mapping={kind:'building',id:d.id,beforeRecordDigest:original.readObject({...original.pin(),kind:'building',id:d.id}).recordDigest,
     afterRecordDigest:candidate.readObject({...candidate.pin(),kind:'building',id:d.id}).recordDigest};
   const bridge=createCandidateRegistryEditorBridge({directory,lifecycle,journal,authorize:()=>allowed,
     resolveOwnerArchive:()=>({candidateArchiveDigest:b.archiveDigest,ownerEvidenceDigest:d.requestDigest,mappings:[mapping]}),
     verifyOwnerArchive:({proof,evidence})=>proof.ownerEvidenceDigest===d.requestDigest&&same(proof.mappings,[mapping])&&same(evidence.operations[0].record,proposed)});
   const prepared=await bridge.prepare({stageId:stage.stageId}),bound=await bridge.commit({bindingDigest:prepared.bindingDigest});
   const reader=openPublicRegistryArchive({directory,expectedArchiveDigest:a.archiveDigest});
   const mapReader=createMapManifestReader(manifest);
   const full=cFixture?openPublicRegistryArchive({directory:cFixture.archiveDirectory,expectedArchiveDigest:cFixture.archiveDigest}):null;
   const cProviders=cFixture?await actualCProviders(cFixture,full):{};
   const originalImpact=cFixture?.dReview?JSON.parse(fs.readFileSync(cFixture.dReview,'utf8')).impact:null;
   if(originalImpact){const {digest,...core}=originalImpact;assert.equal(hash(core),digest);assert.equal(originalImpact.placement,'unplaced-alternative');assert.equal(originalImpact.ownerReferenceDigest,d.requestDigest);assert.equal(originalImpact.after.candidateFootprintM2,245);assert.equal(originalImpact.formalWriteAuthorized,false);assert.equal(originalImpact.comparableDelta.officialCapacity,null);assert.equal(originalImpact.before.formalCapacity,null)}
   const overlay=createSpatialComparisonSource({directory,registryBinding:bridge,
     readPublicRegistry:scope=>full&&same(scope.pin,full.pin())?full:reader,readMapManifest:mapReader.readMapManifest,readMapShard:mapReader.readMapShard,authorize:()=>allowed,
     readBoundPlacement:()=>originalImpact?{objectId:d.id,ownerReferenceDigest:d.requestDigest,placement:originalImpact.placement,evidenceDigest:originalImpact.digest,actualRights:null,activationEligible:false}:null,
     verifyBoundPlacement:r=>!!originalImpact&&r.evidenceDigest===originalImpact.digest&&r.ownerReferenceDigest===originalImpact.ownerReferenceDigest,...cProviders});
   const originalScope={version:'original',pin:original.pin(),districtId:d.districtId},query={bindingDigest:bound.bindingDigest,kind:'building',id:d.id};
   const result=await overlay.readBound(originalScope,query);
   assert.equal(result.original.sourceRectangleM2,152.75);assert.equal(result.candidate.sourceRectangleM2,245);assert.equal(result.sourceRectangleDeltaM2,92.25);
   assert.deepEqual(result.changedDistricts,[d.districtId]);assert.equal(result.unchangedDistrictCount,295);assert.equal(result.formalNavigationChanged,false);
   if(originalImpact)assert.equal(result.placement,'unplaced-alternative');else assert.equal(result.placement,'candidate-geometry-only-placement-unverified');
   allowed=false;await assert.rejects(overlay.readBound(originalScope,query),/permission/);allowed=true;
   await assert.rejects(overlay.readBound({...originalScope,pin:{...original.pin(),registryDigest:'f'.repeat(64)}},query),/outside bound/);
   if(full){
     const fullScope={version:'C-original-public',pin:full.pin()};let totalFloors=0,summaryDistricts=0,candidateRefs=0;
     for(const dd of manifest.shards){const r=await overlay.readOwnerSummary({...fullScope,districtId:dd.districtId});
       assert.equal(r.status,'original-C-deficiency-summary-review-only');assert.equal(r.actualLandRights,null);summaryDistricts++;totalFloors+=r.summary.sourceDeficientFloors;
       const list=await overlay.listOwner({...fullScope,districtId:dd.districtId});candidateRefs+=list.links.length}
     assert.equal(summaryDistricts,296);assert.equal(totalFloors,25698);assert.equal(candidateRefs,10549);
     const Cscope={...fullScope,districtId:'YD-FY-05-D01'},list=await overlay.listOwner(Cscope);assert.ok(list.links.some(x=>x.candidateId==='C24/road-1529179957'));
     const c=await overlay.readOwner(Cscope,{candidateId:'C24/road-1529179957'});assert.equal(c.candidate.geometryKm.type,'MultiPolygon');assert.equal(c.candidate.geometryKm.coordinates.length,5);
     assert.equal(c.candidate.geometryScope,'owner-components-not-verified-union');assert.equal(c.ownerSuppliedCandidateAreaM2,133.0034722222222);
     assert.equal(c.originalDoor.originalPreserved,true);assert.equal(c.placement,'unplaced-alternative');assert.equal(c.observedConflict,false);assert.equal(c.candidateTopologyVerified,false);
     if(cFixture.bEvidence){assert.equal(c.currentRoadReview.status,'blocked-current-independent-road-conflict');assert.equal(c.currentRoadReview.groundSamples,747);assert.equal(c.currentRoadReview.footwayHits,54);
       assert.equal(c.currentRoadReview.sampledTileKeys.length,2);assert.equal(c.currentRoadReview.vehicleTests,0);assert.equal(c.currentRoadReview.conflictedPiecesKm.length,4);
       const other=list.links.find(x=>x.sourceId!==c.sourceId);if(other){const o=await overlay.readOwner(Cscope,{candidateId:other.candidateId});assert.equal(o.currentRoadReview.status,'current-independent-road-review-unknown');}
     }else assert.equal(c.currentRoadReview.status,'current-independent-road-review-unknown');
   }
   const maps=createShadowMapHttpHandler(manifest,{authorize:()=>true}),origHandler=createPublicRegistryHttpHandler(reader,{authorize:()=>true}),fullHandler=full?createPublicRegistryHttpHandler(full,{authorize:()=>true}):null;
   const versions=[{key:'original',pin:original.pin(),baseSnapshotDigest:base.snapshotDigest}];if(full)versions.push({key:'C-original-public',pin:full.pin(),baseSnapshotDigest:base.snapshotDigest});
   const ctrl=createCandidateConsole({currentVersion:'original',versions,
     call:(version,q)=>(q.path.startsWith('/shadow-map/')?maps:version==='C-original-public'?fullHandler:origHandler)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
     authorizeOwner:()=>allowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,spatialComparison:overlay});
   web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
   const page=await browser.newPage({viewport:{width:390,height:850}});await page.goto(web.origin);await page.locator('#token').fill(web.token);
   const done=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
   await done('connect');await page.locator('#districtFilter').fill(d.districtId);await page.locator('#district').selectOption(d.districtId);await done('districtSelect');
   await page.locator('#overlayBinding').fill(bound.bindingDigest);await page.locator('#overlayKind').selectOption('building');await page.locator('#overlayId').fill(d.id);await done('overlayBound');
   assert.equal(await page.locator('#overlayBaseLayer rect').count(),1);assert.equal(await page.locator('#overlayCandidateLayer rect').count(),1);assert.match(await page.locator('#overlayMeta').textContent(),/152.750㎡/);assert.match(await page.locator('#overlayMeta').textContent(),/245.000㎡/);
   await done('overlayBase');assert.equal(await page.locator('#overlayCandidateLayer').getAttribute('display'),'none');
   await done('overlayCandidate');assert.equal(await page.locator('#overlayBaseLayer').getAttribute('display'),'none');
   await done('overlayBoth');assert.equal(await page.locator('#overlayBaseLayer').getAttribute('display'),'inline');
   if(process.env.XL_MAP_A_OVERLAY_SCREENSHOTS==='1')await page.locator('#overlayGraph').screenshot({path:'/tmp/ho-map-a-overlay-d-390.png'});
   await done('overlayWithdraw');assert.equal(await page.locator('#overlayGraph g').count(),0);assert.equal(lifecycle.currentPointer().seq,1);
   if(full){
     await page.locator('#version').selectOption('C-original-public');await done('versionSelect');
     await page.locator('#districtFilter').fill('YD-FY-05-D01');await page.locator('#district').selectOption('YD-FY-05-D01');await done('districtSelect');
     await done('overlaySummary');assert.equal(JSON.parse(await page.locator('#overlayDetail').textContent()).actualLandRights,null);
     await done('overlayOwnerList');await page.locator('#overlayOwnerId').selectOption('C24/road-1529179957');await done('overlayOwner');
     assert.equal(await page.locator('#overlayCandidateLayer [data-component-index]').count(),5);assert.equal(await page.locator('#overlayGraph .overlay-door').count(),1);
     const c=JSON.parse(await page.locator('#overlayDetail').textContent());assert.equal(c.ownerReviewBlockedReason,'multi-component-topology-and-land-owner-review-required');
     if(cFixture.bEvidence){assert.equal(await page.locator('.overlay-road-conflict').count(),4);assert.match(await page.locator('#overlayMeta').textContent(),/当前B独立复核阻塞：54\/747/);}
     if(process.env.XL_MAP_A_OVERLAY_SCREENSHOTS==='1')await page.locator('#overlayGraph').screenshot({path:'/tmp/ho-map-a-overlay-c-390.png'});
     await done('overlayWithdraw');
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   console.log(JSON.stringify({dOriginalM2:result.original.sourceRectangleM2,dCandidateM2:result.candidate.sourceRectangleM2,dPlacement:result.placement,
     changedDistricts:result.changedDistricts,unchangedDistricts:295,c23Districts:full?296:0,c24CandidateRefs:full?10549:0,c24Components:full?5:0,formalNavigationChanged:false}));
 }finally{await browser?.close();await web?.close();journal?.close();lifecycle?.close();fs.rmSync(directory,{recursive:true,force:true});fs.rmSync(journalDir,{recursive:true,force:true})}
});
