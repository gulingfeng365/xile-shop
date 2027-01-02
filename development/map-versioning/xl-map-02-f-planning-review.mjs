// Read-only F evidence packet. It records owner evidence, never grants it.
// A report must be the exact current original journal stage, not a similar
// F/D fixture or a report from another candidate or formal source revision.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const refs=x=>Object.fromEntries(Object.entries(x??{}).filter(([,v])=>typeof v==='string'));
export function projectFActivationReview(ownerPackage,{state,stageReceipt}={}){
 const unavailable=reason=>({status:'unavailable',reason,formalPublishAuthorized:false,activationEligible:false});
 if(!stageReceipt)return unavailable('no-exact-local-stage');if(!state?.aPin)return unavailable('missing-current-F-source-pin');
 if(!ownerPackage)return unavailable('A-owner-handoff-unavailable');
 const p=ownerPackage.package,packageDigest=ownerPackage.packageDigest;
 if(!p||p.schema!=='xl-map-02-candidate-handoff-package-v1'||!sha(packageDigest)||hash(p)!==packageDigest||
    p.scope!=='isolated-candidate-review-package'||p.activationEligible!==false||p.formalPublishAuthorized!==false||p.localPackageNotSignature!==true||
    !Array.isArray(p.authorityRequests)||!Array.isArray(p.signedInventory)||p.signedInventory.length!==66||!p.publisherRequest||p.publisherRequest.formalApproval!==false)
  return unavailable('A-original-handoff-package-unavailable');
 const raw=p.report;if(!raw)return unavailable('A-original-handoff-package-unavailable');
 const {reportDigest,previousReviewMatches,...core}=raw,scope=raw.scope;
 if(!scope||!raw.artifact||raw.schema!=='xl-map-02-candidate-activation-handoff-v1'||!sha(reportDigest)||hash(core)!==reportDigest||hash(scope)!==raw.scopePinDigest||
   raw.activationEligible!==false||raw.formalPublishAuthorized!==false||raw.localReportNotSignature!==true||
   scope.stageId!==stageReceipt.stageId||scope.stageReceiptDigest!==hash(stageReceipt)||scope.candidateSnapshotDigest!==state.snapshotDigest||
   scope.rollbackSnapshotDigest!==state.rollbackSnapshotDigest||scope.registry?.parentRegistryPin?.revision!==state.aPin.sourceRevision||
   scope.registry?.parentRegistryPin?.manifestDigest!==state.aPin.manifestDigest||
   !same(scope.changedDistricts,stageReceipt.changes)||!Array.isArray(scope.edits)||!scope.edits.length||scope.edits.some(e=>e.layer!=='visual')||
   !['blocked','ready-for-original-owner-release-review'].includes(raw.status)||!Array.isArray(scope.districtIds)||
   !Array.isArray(raw.requirements)||raw.requirements.some(r=>!Array.isArray(r.objectIds)||!Array.isArray(r.districtIds)||!sha(r.requirementId))||!Array.isArray(raw.receipts)||!Array.isArray(raw.blockers)||p.authorityRequests.length!==raw.requirements.length||p.authorityRequests.some(r=>!raw.requirements.some(q=>q.requirementId===r.requirementId&&q.authority===r.authority&&same(q.districtIds,r.districtIds)&&same(q.objectIds,r.objectIds))||r.scopePinDigest!==raw.scopePinDigest||r.localSignature!==null)||p.publisherRequest.localSignature!==null) return unavailable('A-handoff-not-exact-current-visual-stage');
 return {status:raw.status,originalAReviewPackageDigest:packageDigest,reportDigest,scopePinDigest:raw.scopePinDigest,stageId:scope.stageId,candidateSnapshotDigest:scope.candidateSnapshotDigest,
  rollbackSnapshotDigest:scope.rollbackSnapshotDigest,districtIds:[...scope.districtIds],changedVisualObjects:scope.edits.length,
  integrationBaseline:scope.integrationBaseline,parentRegistryPin:scope.registry.parentRegistryPin,bindingStatus:scope.registry.bindingStatus,
  requirements:p.authorityRequests.map(r=>({authority:r.authority,requirementId:r.requirementId,scope:r.scope,districtIds:r.districtIds,objectCount:r.objectIds.length,
   receiptStatus:r.currentReceiptStatus})),
  blockers:raw.blockers.map(b=>({code:b.code,authority:b.authority??null,requirementId:b.requirementId??null})),
  artifact:{ok:raw.artifact.ok,disposition:raw.artifact.disposition,candidateSourceRevision:raw.artifact.candidateSourceRevision,
   verifiedSignedAssets:raw.artifact.verifiedSignedAssets,parentWorkerSha:raw.artifact.parentWorkerSha},
  publisherRequest:{holder:p.publisherRequest.holder,currentIntegrationRevision:p.publisherRequest.currentIntegrationRevision,currentWorkerSha256:p.publisherRequest.currentWorkerSha256,requiredExternalInputs:p.publisherRequest.requiredExternalInputs,formalApproval:false},
  signedInventory:{historicalTemplateCount:p.signedInventory.length,currentPinnedCount:p.signedInventory.filter(x=>sha(x.currentRawSha256)&&sha(x.currentGzipSha256)).length,
   awaitingCurrentPublisherPinCount:p.signedInventory.filter(x=>x.status==='awaiting-current-publisher-pin').length},
  formalPublishAuthorized:false,activationEligible:false,localReportNotSignature:true};
}
export function buildFPlanningReviewPackage({state,geometryRows,activationReview,integrationContext=null,sourceVisualRows=null}={}){
 if(state?.activationEligible!==false||!Array.isArray(state.districts)||state.districts.length!==6||!Array.isArray(geometryRows)||geometryRows.length!==6||
  new Set(geometryRows.map(r=>r.districtId)).size!==6)throw Error('complete six district current candidate scope required');
 if(sourceVisualRows!==null&&(!Array.isArray(sourceVisualRows)||sourceVisualRows.length!==6||new Set(sourceVisualRows.map(r=>r.districtId)).size!==6))throw Error('complete source visual review required');
 const rows=state.districts.map(d=>{
  const g=geometryRows.find(r=>r.districtId===d.districtId),s=g?.publicScene,arch=s?.architecture,cap=s?.capacityContext;
  if(g?.activationEligible!==false||g.reference!==state.reference||g.snapshotDigest!==state.snapshotDigest||g.packageDigest!==state.packageDigest||
   g.layerDigest!==d.layerDigest||!sha(g.sourceDigest)||!sha(g.aShardDigest)||!s||!sha(s.reviewDigest)||!Array.isArray(s.candidates))throw Error('district review pins mismatch');
  const original={sourceDigest:g.sourceDigest,aShardDigest:g.aShardDigest,registryPin:s.registryEvidence?.pin??null,registryDependencyDigest:s.registryEvidence?.dependency?.dependencyDigest??null,
   blocks:g.sourceGeometry.blocks.map(b=>({blockKey:b.key,doorIds:b.lots.map(l=>l.id),geometryDigest:hash(b)})),
   nodes:s.candidates.map(c=>({id:c.id,blockKey:c.blockKey,geometryDigest:c.geometryDigest,serviceDoorId:c.serviceDoor.id,streetSegmentId:c.targetSegmentId,
    originalDoorPathDigest:c.doorPath.path?.pathDigest??null,streetPathDigest:c.streetPath.path?.pathDigest??null,sourceOpenAreaM2:c.groundAreaM2,
    alternatives:c.primaryClosure.alternatives.map(x=>({doorId:x.serviceDoor.id,status:x.status,pathDigest:x.route?.path?.pathDigest??null})),
    continuity:c.continuity.map(x=>({targetCandidateId:x.targetCandidateId,baseDigest:x.baseRoute.path?.pathDigest??null,closureDigest:x.bothPrimaryDoorsClosedRoute.path?.pathDigest??null}))}))};
  const architecture=arch?.scope==='F-architecture-source-candidate-comparison-v1'?{
   role:arch.role,registryPin:arch.registryPin,coverage:arch.coverage,
   C:arch.cSource?{sourcePins:refs(arch.cSource.sourcePins),archiveDigest:arch.cSource.archiveDigest,districtDigest:arch.cSource.districtDigest,
    projectionDigest:arch.cSource.projectionDigest,publicRows:arch.cSource.publicRows}:null,D:arch.dSources,
   originalBuildings:arch.objects.map(o=>({id:o.source.id,localScene:o.source.localScene,sourceRegistryDigest:o.source.sourceRegistryDigest,
    footprintDigest:hash(o.source.footprint),sourceFootprintM2:o.source.footprintAreaM2,originalDoorDigest:hash(o.source.door),
    BDoorStatus:o.source.sourceDoorRoadEdgeStatus,sourceLevels:o.source.sourceLevels,visualEnvelopeReviewEligible:o.reviewConditions.visualEnvelopeReviewEligible,
    D:o.dCandidates.map(p=>({programme:p.programme,placement:p.placement,archiveDigest:p.archiveDigest,archiveManifestDigest:p.archiveManifestDigest,sourceCommit:p.sourceCommit,
     floors:p.floors.map(f=>({level:f.level,grossM2:f.grossM2,roomM2:f.roomM2,equipmentM2:f.equipmentM2,commonM2:f.commonM2,roomCount:f.roomCount}))})),
    C:o.housing?{projectionDigest:o.housing.projectionDigest,sourceCommit:o.housing.sourceCommit,candidateFloorCount:o.housing.candidateFloorCount,
     candidateRectangleDigest:o.housing.candidateRectangle?hash(o.housing.candidateRectangle):null,geometryConflictFloors:o.housing.geometryConflictFloors}:null,
    formalConstructionEligible:false})),unknownCount:arch.unknown.length}:null;
  const E=cap?.status==='source-district-planning-context'?{pin:cap.pin,districtDigest:cap.sourceDigest,sourceBindings:cap.sourceBindings??null,formalImpact:null,attributionToSceneryNode:null}:null;
  const sourceVisual=sourceVisualRows?.find(r=>r.districtId===g.districtId);if(sourceVisual){const {sourceVisualDigest,...v}=sourceVisual;if(hash(v)!==sourceVisualDigest||v.sourceDigest!==g.sourceDigest||!same(v.aPin,state.aPin)||v.activationEligible!==false||v.geometryChanged!==false)throw Error('source visual review mixture');}
  return {districtId:g.districtId,layerDigest:g.layerDigest,visualRevision:d.revision,reviewDigest:s.reviewDigest,original,...(sourceVisual?{sourceVisual}:{}),
   visual:{sourceGeometryUnchanged:true,style:d.style,visible:d.visible,visualObjectCount:d.visualCount,
    sourceVisualIds:[...g.sourceGeometry.objects,...g.sourceGeometry.segments].map(o=>o.id),
    sourceVisualCatalogDigest:hash([...g.sourceGeometry.objects,...g.sourceGeometry.segments].map(o=>({id:o.id,sourceGeometryDigest:o.geometryDigest}))),
    candidateReviewOnly:true,formalApproval:false},
   physical:{rejectedCount:g.rejectedPhysical.length,geometryOnlyBenchCount:g.geometryOnlyBenchCount,
    rejected:g.rejectedPhysical.map(x=>({candidateSlotId:x.candidateSlotId,alternativeKind:x.alternativeKind,reasons:x.reasons,formalPlacementEligible:false})),
    geometryOnlyBenches:(g.geometryOnlyBenchCandidates??[]).map(x=>({candidateSlotId:x.candidateSlotId,sourceBlockKey:x.sourceBlockKey,sourceGeometryDigest:x.sourceGeometryDigest,geometryReviewDigest:x.geometryReviewDigest,formalRights:null,utilitySurvey:null,formalPlacementEligible:false})),
    unplacedD:architecture?.originalBuildings.flatMap(o=>o.D.filter(p=>p.placement==='unplaced-alternative').map(p=>({id:o.id,archiveDigest:p.archiveDigest,scope:'not-staged-unplaced'})))??[],
    unplacedC:architecture?.originalBuildings.filter(o=>o.C?.candidateRectangleDigest).map(o=>({id:o.id,projectionDigest:o.C.projectionDigest,localScene:o.localScene,scope:'not-staged-review-only'}))??[],
    originalObjectsRetained:true,formalPlacementEligible:false,rightsAndActualTraffic:null},
   architecture,E,planningScenarios:s.scenarioPlans.map(p=>({id:p.id,planDigest:p.planDigest,transportDigest:p.transportDigest,metrics:p.metrics,actualClosure:null,formalServiceImpact:null}))};
 });
 const ePins=rows.flatMap(r=>r.E?[r.E.pin]:[]),cPins=rows.flatMap(r=>r.architecture?.C?[r.architecture.C.sourcePins]:[]);
 if(ePins.some(p=>!same(p,ePins[0]))||cPins.some(p=>!same(p,cPins[0]))||rows.some(r=>r.reviewDigest!==rows[0].reviewDigest))throw Error('mixed owner review versions');
 const originalSummaryDigest=hash({aPin:state.aPin,rows:rows.map(r=>({districtId:r.districtId,original:r.original}))});
 const body={schema:'xl-map-02-f-six-district-planning-review-v1',scope:'read-only-candidate-evidence-no-release',
   current:{reference:state.reference,parentReference:state.parentReference,snapshotDigest:state.snapshotDigest,packageDigest:state.packageDigest,aPin:state.aPin,physicalObjectCount:state.physicalObjectCount},
   originalSummaryDigest,rows,activationReview,integrationContext,...(sourceVisualRows?{sourceVisualSummaryDigest:hash(rows.map(r=>({districtId:r.districtId,sourceVisualDigest:r.sourceVisual.sourceVisualDigest}))),"sourceVisualScope":"explicit-readonly-original-survey-not-A-stage"}:{}),
   restoration:{withdrawalIsLocalReviewOnly:true,originalSummaryDigest,restoreCandidateReference:state.reference,rollbackSnapshotDigest:state.rollbackSnapshotDigest},
   formalApproval:false,formalPublishAuthorized:false,activationEligible:false};
 return {...body,reviewPackageDigest:hash(body)};
}
