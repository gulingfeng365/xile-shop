// Locally authorized original D finite observations only. Detailed source
// inputs are not embedded or exported. This adapter has no stage/placement
// operation and never converts a bounded negative sample into clearance.
import {createHash} from 'node:crypto';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),bytesHash=x=>createHash('sha256').update(x).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),commit=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const fail=m=>{throw Error(m)},integer=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const distance=(r,p)=>Math.hypot(Math.max(r[0]-p[0],0,p[0]-r[0]-r[2]),Math.max(r[1]-p[1],0,p[1]-r[1]-r[3]));
const blockers=['original-land-and-cadastral-rights-unverified','complete-road-and-navigation-unverified','actual-dynamic-vehicle-and-pedestrian-safety-unverified','fire-and-emergency-access-unverified','independent-current-B-owner-review-pending','formal-owner-and-publisher-acceptance-unavailable','no-candidate-placement-or-stage'];
export function createLocalDFiniteCandidateReview({manifest,map,originalRegistry,selectedRegistry,sourcePin,localDetailText,summaryText,verifyDOriginalSummary,verifyDOriginalRequest,replayOriginalBFiniteObservation}={}){
 if(typeof map?.at!=='function'||typeof originalRegistry?.pin!=='function'||typeof selectedRegistry?.pin!=='function'||
    [verifyDOriginalSummary,verifyDOriginalRequest,replayOriginalBFiniteObservation].some(f=>typeof f!=='function'))fail('Explicit original D and B source readers required');
 const before=originalRegistry.pin(),selected=selectedRegistry.pin();
 if(!commit(sourcePin?.dOwnerCommit)||!sha(sourcePin?.localDetailDigest)||!sha(sourcePin?.summaryFileDigest)||!sha(sourcePin?.summaryDigest)||!sha(sourcePin?.baseObjectSnapshotDigest)||
    sourcePin?.localOnly!==true||sourcePin?.publicationApproved!==false||sourcePin?.externalDisclosureApproved!==false||
    originalRegistry.stats().archiveDigest!==sourcePin.originalArchiveDigest||selectedRegistry.stats().archiveDigest!==sourcePin.selectedArchiveDigest||
    before.registryDigest!==sourcePin.originalRegistryDigest||selected.registryDigest!==sourcePin.selectedRegistryDigest||before.world!==selected.world||
    before.revision!==manifest.sourceRevision||selected.revision!==before.revision||selected.manifestDigest!==manifest.manifestDigest||before.manifestDigest!==selected.manifestDigest||
    typeof localDetailText!=='string'||bytesHash(localDetailText)!==sourcePin.localDetailDigest||typeof summaryText!=='string'||bytesHash(summaryText)!==sourcePin.summaryFileDigest)fail('Exact local original D source and A archive pins required');
 const detail=JSON.parse(localDetailText),summary=JSON.parse(summaryText),p=detail.pin;
 if(detail.scope!=='local-only-finite-observation-candidate-review-not-clearance'||detail.formalWriteAuthorized!==false||detail.details?.length!==2||
    !same(summary.pin,p)||summary.digest!==sourcePin.summaryDigest||p.revision!==manifest.sourceRevision||p.aBoundaryManifestDigest!==manifest.manifestDigest||
    ![p.ownerPins?.a,p.ownerPins?.bGround,p.ownerPins?.bHull].every(commit)||
    verifyDOriginalSummary(summary,sourcePin.summaryDigest)!==true||summary.finiteNoObservationNotClearance!==true||
    summary.actualLandRights!==null||summary.actualExternalRoadClearance!==null||summary.actualVehicleSafety!==null||
    summary.formalWriteAuthorized!==false||summary.activationEligible!==false||summary.constructionEligible!==false||
    summary.cohorts?.retail?.combinedFiniteNoObserved!==2||summary.cohorts?.civic?.combinedFiniteNoObserved!==0||summary.cohorts?.freight?.combinedFiniteNoObserved!==0||
    Object.values(summary.cohorts).some(c=>c.blockedAlternatives!==c.sourceAlternatives))fail('Unverified original D bounded national summary');
 const locator=createCandidateBoundaryLocator(manifest),rows=new Map(),seen=new Set();
 let areaM2=0,groundSamples=0,validHullPoses=0,paintedPoseTests=0;
 for(const d of detail.details){
  const q=d.request,{requestDigest,...requestBody}=q??{};
  if(d.cohort!=='retail'||d.districtId!==q?.districtId||!sha(d.candidateDigest)||!sha(requestDigest)||hash(requestBody)!==requestDigest||
     q.scope!=='candidate-expansion-request-v1'||q.mapRevision!==manifest.sourceRevision||q.roadRevision!==p.ownerPins.bGround||q.rightsRevision!=='owner-rights-unavailable'||
     q.originalDoorId!==q.buildingId||q.originalEnvelopePreserved!==true||!rect(q.originalRectWorld)||!rect(q.proposedRectWorld)||!point(q.originalMarkerWorld)||seen.has(q.buildingId))fail('Unverified D original expansion request');
  const old=before,oldBuilding=originalRegistry.readObject({...old,kind:'building',id:q.buildingId}),oldDoor=originalRegistry.readObject({...old,kind:'public-entrance',id:q.buildingId});
  const building=selectedRegistry.readObject({...selected,kind:'building',id:q.buildingId}),door=selectedRegistry.readObject({...selected,kind:'public-entrance',id:q.buildingId});
  if(!building||!door||!same(building,oldBuilding)||!same(door,oldDoor)||building.status!=='source-record'||door.status!=='source-record'||
     building.geometry?.type!=='Rectangle'||building.geometry.frame!=='world-units'||door.geometry?.type!=='Point'||door.geometry.frame!=='world-units'||
     !same(building.geometry.coordinates,q.originalRectWorld)||!same(door.geometry.coordinates,q.originalMarkerWorld)||
     !building.districtIds.includes(q.districtId)||!door.districtIds.includes(q.districtId))fail('Selected A original public object/door outside exact unchanged source');
  const t=map.at(...q.originalMarkerWorld),lot=t?.lots?.find(l=>l.plotId===q.buildingId),stop=t?.stops?.[q.buildingId];
  if(!lot||!stop||t.key!==d.local?.sourceTileKey||lot.use!=='retail'||lot.facing!==q.face||
     !same([t.x+lot.u-lot.w/2,t.y+lot.v-lot.footprint,lot.w,lot.footprint],q.originalRectWorld)||!same(stop.slice(0,2),q.originalMarkerWorld)||
     distance(q.originalRectWorld,q.originalMarkerWorld)<=0||Math.abs(distance(q.originalRectWorld,q.originalMarkerWorld)-distance(q.proposedRectWorld,q.originalMarkerWorld))>1e-6||
     verifyDOriginalRequest(d,{map,tile:t,building,door})!==true)fail('Actual original D door/source and derived candidate mismatch');
  const boundary=locator.checkRectangle({rectangle:q.proposedRectWorld,declaredDistricts:[q.districtId]});
  if(boundary.strictContainmentVerified!==true||!same(boundary,d.boundary))fail('Original A candidate boundary evidence mismatch');
  const local=d.local,b=d.bGround,h=d.bHull,observed=replayOriginalBFiniteObservation(q);
  if(!same(observed?.ground,b)||!same(observed?.hull,h)||
     ['neighborCount','collisionCount','otherMarkerCount','unknown'].some(k=>local?.[k]!==0)||
     b?.status!=='no-observed-bounded-source-conflict-never-clearance'||b.sourceOnly!==true||b.candidateOnly!==true||!integer(b.sourceSampleCount,1)||
     !sha(b.sourceSampleDigest)||['paved','sidewalk','null','unknownTile','driveSidewalkOnly','driveSurfaceUnknown'].some(k=>b.counts?.[k]!==0)||b.counts?.green!==b.sourceSampleCount||
     b.actualLandRights!==null||b.actualRoadClearance!==null||b.actualVehicleSafety!==null||b.actualPedestrianClearance!==null||b.completeWalkVerified!==false||
     b.fullRoadClearanceVerified!==false||b.formalWriteAuthorized!==false||b.activationEligible!==false||b.constructionEligible!==false||
     h?.status!=='no-hull-conflict-in-bounded-original-poses'||!integer(h.validOriginalPoseCount,1)||!integer(h.paintedPoseTests,1)||h.lostPhysicalCount!==0||h.lostHypotheticalMarginCount!==0||
     h.actualRights!==null||h.actualConstructionApproved!==false||h.fullRoadClearanceVerified!==false||h.vehicleEmergencyReviewed!==false||h.completeWalkVerified!==false||h.formalWriteAuthorized!==false||h.activationEligible!==false)fail('Original finite B observation was not exactly verified or overclaims clearance');
  seen.add(q.buildingId);areaM2+=boundary.rectangleAreaM2;groundSamples+=b.sourceSampleCount;validHullPoses+=h.validOriginalPoseCount;paintedPoseTests+=h.paintedPoseTests;
  const candidateId='D-expanded:'+d.candidateDigest;
  const overlay={schema:'xl-map-02-public-unplaced-overlay-v1',owner:'D',candidateId,sourceId:q.buildingId,sourceKind:'building',districtId:q.districtId,sourceRevision:manifest.sourceRevision,
    ownerSourceCommit:sourcePin.dOwnerCommit,sourceRecordDigest:building.recordDigest,sourceGeometryRevision:building.geometryRevision,ownerReferenceDigest:requestDigest,
    candidateGeometry:{type:'Rectangle',frame:'world-units',coordinates:[...q.proposedRectWorld]},geometryScope:'owner-outline',candidateAreaM2:boundary.rectangleAreaM2,
    originalDoorPoint:[...q.originalMarkerWorld],candidateDoorPoint:[...q.originalMarkerWorld],placement:'unplaced-alternative',observedConflict:null,
    ownerReviewBlockedReason:'有限原地面/车辆样本未见冲突；完整交通、地权、消防及独立当前B审查未确认。无安放或暂存。',candidateTopologyVerified:false,actualRights:null,actualCapacity:null,activationEligible:false};
  const finite={schema:'xl-map-02-d-finite-unplaced-review-v1',owner:'D',ownerSourceCommit:sourcePin.dOwnerCommit,sourceId:q.buildingId,districtId:q.districtId,candidateId,
   ownerReferenceDigest:requestDigest,sourceRecordDigest:building.recordDigest,sourceObservationDigest:hash(d),originalOwnerSummaryDigest:summary.digest,
   originalRegistryDigest:before.registryDigest,selectedRegistryDigest:selected.registryDigest,
   bGroundOwnerCommit:p.ownerPins.bGround,bHullOwnerCommit:p.ownerPins.bHull,groundSamples:b.sourceSampleCount,validHullPoses:h.validOriginalPoseCount,paintedPoseTests:h.paintedPoseTests,
   localNeighborCount:0,localCollisionCount:0,otherMarkerCount:0,localSourceUnknown:0,lostPhysicalCount:0,lostHypotheticalMarginCount:0,
   strictBoundaryVerified:true,originalDoorDistancePreserved:true,finiteNoObservationNotClearance:true,
   independentCurrentBOwnerReview:'pending-not-verified',status:'blocked-finite-observation-not-clearance',handoffStatus:'blocked-unplaced-no-stage',blockers:[...blockers],
   actualRights:null,actualRoadClearance:null,actualDynamicSafety:null,actualFireEgressVerified:null,actualCapacity:null,
   candidateTopologyVerified:false,formalNavigationVerified:false,placement:null,stageId:null,mayStagePhysical:false,activationEligible:false,formalWriteAuthorized:false,externalDisclosureApproved:false};
  rows.set(candidateId,{overlay,finite:{...finite,reviewDigest:hash(finite)}});
 }
 const scoped=(scope,row)=>same(scope?.pin,selected)&&scope.districtId===row.overlay.districtId&&scope.layerPin?.independentSelectedSourcesVerified===true&&
   scope.layerPin.source?.registryArchiveDigest===sourcePin.selectedArchiveDigest&&scope.layerPin.source?.registryDigest===selected.registryDigest&&
   scope.layerPin.source?.baseObjectSnapshotDigest===sourcePin.baseObjectSnapshotDigest&&scope.layerPin.stagedCandidate===null&&sha(scope.layerPin.layerPinDigest);
 const boundFinite=(row,scope)=>{const {reviewDigest,...core}=row.finite,body={...core,selectedLayerPinDigest:scope.layerPin.layerPinDigest};return {...body,reviewDigest:hash(body)}};
 const receipt={scope:'local-only-D-two-finite-unplaced-comparison-review',sourcePin:{...sourcePin},originalOwnerSummaryDigest:summary.digest,
   totalOwnerAlternatives:5347,blockedOwnerAlternatives:5347,reviewedFiniteCandidates:rows.size,candidateAreaReferenceM2:areaM2,groundSamples,validHullPoses,paintedPoseTests,
   allOriginalDoorsPreserved:true,independentCurrentBOwnerReview:'pending-not-verified',mayStagePhysical:false,placement:null,actualRights:null,actualCapacity:null,
   localOnly:true,publicationApproved:false,externalDisclosureApproved:false,activationEligible:false,formalWriteAuthorized:false};
 return Object.freeze({
  receipt:{...receipt,receiptDigest:hash(receipt)},
  listOwnerCandidates(scope){return [...rows.values()].filter(r=>scoped(scope,r)).map(({overlay:r})=>({candidateId:r.candidateId,sourceId:r.sourceId,sourceKind:r.sourceKind,owner:r.owner,ownerReferenceDigest:r.ownerReferenceDigest}))},
  readOwnerCandidate({candidateId,...scope}){const r=rows.get(candidateId);return r&&scoped(scope,r)?structuredClone(r.overlay):null},
  verifyOwnerCandidate(value,scope){const r=rows.get(value?.candidateId);return !!r&&scoped(scope,r)&&same(r.overlay,value)},
  readOwnerFiniteReview({candidateId,...scope}){const r=rows.get(candidateId);return r&&scoped(scope,r)?boundFinite(r,scope):null},
  verifyOwnerFiniteReview(value,scope){const r=rows.get(value?.candidateId);return !!r&&scoped(scope,r)&&same(boundFinite(r,scope),value)}
 });
}
