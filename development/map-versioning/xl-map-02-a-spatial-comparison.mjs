// Read-only original vs candidate registered public geometry, and optional
// original C/D public unplaced overlay. No room numbers, private interiors,
// official path graph, cadastral placement or formal write.
import {createHash} from 'node:crypto';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {displaySpatialGeometry,readExactSpatialBoundary} from './xl-map-02-a-spatial-review.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sorted=xs=>[...new Set(xs)].sort();
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const fail=m=>{throw Error(m)};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===[...keys].sort().join('|');
const KINDS=['building','development-site'];
const area=o=>o?.geometry?.type==='Rectangle'?(o.geometry.frame==='world-units'?o.geometry.coordinates[2]*o.geometry.coordinates[3]/576:o.geometry.coordinates[2]*o.geometry.coordinates[3]*1e6):null;
function feature(o){
 if(!o)return null;
 if(o.status!=='source-record'||!o.geometry||hash(o.geometry)!==o.geometryRevision)fail('Original public geometry digest mismatch');
 return {id:o.id,kind:o.kind,recordDigest:o.recordDigest,geometryRevision:o.geometryRevision,districtIds:o.districtIds,geometryKm:displaySpatialGeometry(o.geometry),
   sourceRectangleM2:area(o),actualRights:null,actualCapacity:null,activationEligible:false};
}
export function createSpatialComparisonSource({directory,registryBinding,readMapManifest,readMapShard,readPublicRegistry,authorize,
 readBoundPlacement=()=>null,verifyBoundPlacement=()=>false,listOwnerCandidates=()=>[],readOwnerCandidate=()=>null,verifyOwnerCandidate=()=>false,
 readOwnerDistrictSummary=()=>null,verifyOwnerDistrictSummary=()=>false,readOwnerRoadEvidence=()=>null,verifyOwnerRoadEvidence=()=>false,readOwnerFiniteReview=()=>null,verifyOwnerFiniteReview=()=>false}={}){
 if([readMapManifest,readMapShard,readPublicRegistry,authorize,readBoundPlacement,verifyBoundPlacement,listOwnerCandidates,readOwnerCandidate,verifyOwnerCandidate,
    readOwnerDistrictSummary,verifyOwnerDistrictSummary,readOwnerRoadEvidence,verifyOwnerRoadEvidence,readOwnerFiniteReview,verifyOwnerFiniteReview].some(f=>typeof f!=='function'))fail('Explicit original public comparison providers required');
 const permit=async(scope,action,extra={})=>{if(await authorize({version:scope.version,pin:scope.pin,districtId:scope.districtId??null,action,...extra})!==true)fail('Original overlay permission denied')};
 const registryFor=async scope=>{const r=await readPublicRegistry(scope);if(!r||!same(r.pin(),scope.pin)||!r.readDistrictPin({...scope.pin,districtId:scope.districtId}))fail('Stale original registry overlay pin');return r};
 const boundaryFor=(p,districtId,scope)=>readExactSpatialBoundary({pin:p,districtId,readMapManifest,readMapShard,scope});
 const boundReader=digest=>openPublicRegistryArchive({directory,expectedArchiveDigest:digest,maxCachedBlobs:4,maxCachedBytes:4*1024*1024});
 return Object.freeze({
  async readBound(scope,{bindingDigest,kind,id:objectId}={}){
   if(!registryBinding||!sha(bindingDigest)||!KINDS.includes(kind)||!id(objectId)||!id(scope?.districtId))fail('Exact bound original object and district required');
   await permit(scope,'bound',{bindingDigest,kind,objectId,phase:'before-read'});
   const binding=await registryBinding.read({bindingDigest});if(!binding.receipt||binding.status!=='bound-candidate-only')fail('Public object candidate remains unbound');
   const proof=binding.proof;
   if(!same(scope.pin,proof.beforePin)&&!same(scope.pin,proof.afterPin))fail('Selected registry version outside bound candidate pair');
   const mapping=proof.mappings.find(x=>x.kind===kind&&x.id===objectId);if(!mapping||!proof.declaredDistricts.includes(scope.districtId))fail('Object outside original bound candidate scope');
   const before=boundReader(proof.baseArchiveDigest),after=boundReader(proof.candidateArchiveDigest);
   if(!same(before.pin(),proof.beforePin)||!same(after.pin(),proof.afterPin))fail('Wrong bound archive external pin');
   const old=before.readObject({...proof.beforePin,kind,id:objectId,expectedRecordDigest:mapping.beforeRecordDigest??undefined});
   const next=after.readObject({...proof.afterPin,kind,id:objectId,expectedRecordDigest:mapping.afterRecordDigest});
   if((old?.recordDigest??null)!==mapping.beforeRecordDigest||!next||next.recordDigest!==mapping.afterRecordDigest||
     ![...(old?.districtIds??[]),...next.districtIds].includes(scope.districtId))fail('Bound object record/district mismatch');
   const declaredDistricts=sorted([...(old?.districtIds??[]),...next.districtIds]);
   await permit(scope,'bound',{bindingDigest,kind,objectId,declaredDistricts,phase:'scope'});
   const aPins=new Map(before.districtPagePins(proof.beforePin).map(d=>[d.districtId,d.districtDigest])),bPins=after.districtPagePins(proof.afterPin);
   const changedDistricts=sorted(bPins.filter(d=>aPins.get(d.districtId)!==d.districtDigest).map(d=>d.districtId));
   if(aPins.size!==296||bPins.length!==296||!same(changedDistricts,sorted(proof.changedDistricts)))fail('Bound nationwide district delta mismatch');
   const aBoundary=await boundaryFor(proof.beforePin,scope.districtId,scope);
   // Same immutable administrative manifest digest permits exact reuse;
   // different boundary manifest requires original new shard authority.
   const sameBoundaryManifest=proof.beforePin.world===proof.afterPin.world&&proof.beforePin.manifestDigest===proof.afterPin.manifestDigest;
   const bBoundary=sameBoundaryManifest?aBoundary:await boundaryFor(proof.afterPin,scope.districtId,scope);
   let placement='candidate-geometry-only-placement-unverified',placementEvidenceDigest=null;
   const evidence=await readBoundPlacement({bindingDigest,objectId,kind,districtId:scope.districtId,ownerReferenceDigest:proof.ownerEvidenceDigest,objectSnapshotDigest:proof.objectCandidateSnapshotDigest});
   if(evidence&&evidence.objectId===objectId&&evidence.ownerReferenceDigest===proof.ownerEvidenceDigest&&
     ['unplaced-alternative','candidate-geometry-only-placement-unverified'].includes(evidence.placement)&&sha(evidence.evidenceDigest)&&evidence.actualRights===null&&evidence.activationEligible===false&&
     await verifyBoundPlacement(evidence,{proof,mapping})===true){placement=evidence.placement;placementEvidenceDigest=evidence.evidenceDigest}
   await permit(scope,'bound',{bindingDigest,kind,objectId,declaredDistricts,phase:'after-read'});
   const current=await registryBinding.read({bindingDigest});
   if(!same(current.receipt,binding.receipt))fail('Bound candidate changed during overlay read');
   const original=feature(old),candidate=feature(next),component=proof.componentMappings?.find(c=>c.kind===kind&&c.id===objectId);
   if(component){
     if(component.afterGeometryRevision!==next.geometryRevision||candidate.geometryKm.type!=='MultiPolygon'||component.componentCount!==candidate.geometryKm.coordinates.length||component.activationEligible!==false||
       !Number.isFinite(component.componentAreaM2)||component.componentAreaM2<=0||component.geometryScope!=='owner-components-not-formal-union')fail('Bound component geometry proof mismatch');
     candidate.geometryScope='owner-components-not-verified-union';candidate.componentAreaM2=component.componentAreaM2;
     candidate.componentGeometryDigest=component.componentGeometryDigest;candidate.componentCount=component.componentCount;
     candidate.formalTopologyVerified=false;
   }
   return {scope:'bound-public-object-spatial-comparison-only',bindingDigest,objectId,kind,districtId:scope.districtId,
      beforePin:proof.beforePin,afterPin:proof.afterPin,originalArchiveDigest:proof.baseArchiveDigest,candidateArchiveDigest:proof.candidateArchiveDigest,
      currentCandidateReference:current.isCurrentCandidateReference,originalBoundary:aBoundary.boundary,candidateBoundary:bBoundary.boundary,
      originalExtentKm:aBoundary.extentKm,candidateExtentKm:bBoundary.extentKm,sameBoundaryManifest,
      original,candidate,sourceRectangleDeltaM2:original?.sourceRectangleM2!==null&&original?.sourceRectangleM2!==undefined&&candidate.sourceRectangleM2!==null?candidate.sourceRectangleM2-original.sourceRectangleM2:null,
      changedDistricts,unchangedDistrictCount:296-changedDistricts.length,originalDistrictDigest:aPins.get(scope.districtId),candidateDistrictDigest:bPins.find(x=>x.districtId===scope.districtId).districtDigest,
      placement,placementEvidenceDigest,actualRights:null,actualCapacity:null,formalNavigationChanged:false,activationEligible:false};
  },
  async readOwnerSummary(scope){
   if(!id(scope?.districtId))fail('Exact original district required');await permit(scope,'owner-summary',{phase:'before-read'});
   await registryFor(scope);
   const r=await readOwnerDistrictSummary(scope);if(!r)return {districtId:scope.districtId,status:'original-owner-summary-unavailable',summary:null,activationEligible:false};
   if(r.districtId!==scope.districtId||r.sourceRevision!==scope.pin.revision||!/^[a-f0-9]{40}$/.test(r.ownerSourceCommit)||!sha(r.summaryDigest)||!sha(r.exportDigest)||
      !r.summary||hash(r.summary)!==r.summaryDigest||r.summary.district!==scope.districtId||r.summary.actualAvailable!==null||r.summary.actualLandRights!==null||r.summary.mayActivate!==false||
      await verifyOwnerDistrictSummary(r,scope)!==true)fail('Original district deficiency summary evidence mismatch');
   const keys=['sourceBuildings','deficientBuildings','sourceDeficientFloors','examinedFloors','unverifiedFloors','observedConflictFloors','zeroObservedConflictFloors','candidateGrossM2','addedGroundM2ByBuilding'];
   const summary=Object.fromEntries(keys.map(k=>{if(!Number.isFinite(r.summary[k])||r.summary[k]<0)fail('Invalid original district aggregate');return [k,r.summary[k]]}));
   await permit(scope,'owner-summary',{phase:'after-read'});await registryFor(scope);
   return {districtId:scope.districtId,status:'original-C-deficiency-summary-review-only',sourceRevision:r.sourceRevision,ownerSourceCommit:r.ownerSourceCommit,summaryDigest:r.summaryDigest,exportDigest:r.exportDigest,summary,
     addedGroundM2IsPerBuildingSumNotParcelUnion:true,actualAvailable:null,actualLandRights:null,activationEligible:false};
  },
  async listOwner(scope){
   if(!id(scope?.districtId))fail('Exact original district required');await permit(scope,'owner-list',{phase:'before-read'});await registryFor(scope);
   const rows=await listOwnerCandidates(scope);if(!Array.isArray(rows)||rows.length>500||new Set(rows.map(r=>r.candidateId)).size!==rows.length||
     rows.some(r=>!id(r.candidateId)||!id(r.sourceId)||!KINDS.includes(r.sourceKind)||!['C','D'].includes(r.owner)||!sha(r.ownerReferenceDigest)))fail('Invalid original public candidate directory');
   await permit(scope,'owner-list',{phase:'after-read'});await registryFor(scope);
   return {districtId:scope.districtId,links:rows.map(({candidateId,sourceId,sourceKind,owner,ownerReferenceDigest})=>({candidateId,sourceId,sourceKind,owner,ownerReferenceDigest})),activationEligible:false};
  },
  async readOwner(scope,{candidateId}={}){
   if(!id(candidateId)||!id(scope?.districtId))fail('Exact original public overlay candidate required');
   await permit(scope,'owner-candidate',{candidateId,phase:'before-read'});
   const registry=await registryFor(scope),rows=await listOwnerCandidates(scope),link=rows.find(r=>r.candidateId===candidateId);
   if(!link||!id(link.sourceId)||!KINDS.includes(link.sourceKind)||!['C','D'].includes(link.owner)||!sha(link.ownerReferenceDigest))fail('Unknown original public overlay candidate');
   const r=await readOwnerCandidate({...scope,candidateId,sourceId:link.sourceId,sourceKind:link.sourceKind,ownerReferenceDigest:link.ownerReferenceDigest});
   if(!exact(r,['schema','owner','candidateId','sourceId','sourceKind','districtId','sourceRevision','ownerSourceCommit','sourceRecordDigest','sourceGeometryRevision','ownerReferenceDigest',
      'candidateGeometry','geometryScope','candidateAreaM2','originalDoorPoint','candidateDoorPoint','placement','observedConflict','ownerReviewBlockedReason','candidateTopologyVerified','actualRights','actualCapacity','activationEligible'])||r.schema!=='xl-map-02-public-unplaced-overlay-v1'||r.candidateId!==candidateId||r.sourceId!==link.sourceId||r.sourceKind!==link.sourceKind||
     r.owner!==link.owner||r.ownerReferenceDigest!==link.ownerReferenceDigest||r.districtId!==scope.districtId||r.sourceRevision!==scope.pin.revision||!/^[a-f0-9]{40}$/.test(r.ownerSourceCommit)||
     !sha(r.sourceRecordDigest)||!sha(r.sourceGeometryRevision)||r.actualRights!==null||r.actualCapacity!==null||r.activationEligible!==false||
     !['unplaced-alternative','unplaced-source-review-no-geometry'].includes(r.placement)||!(r.observedConflict===null||typeof r.observedConflict==='boolean')||typeof r.ownerReviewBlockedReason!=='string'||r.ownerReviewBlockedReason.length>200||r.candidateTopologyVerified!==false||r.candidateAreaM2!==null&&(!Number.isFinite(r.candidateAreaM2)||r.candidateAreaM2<0)||
     !['owner-outline','owner-components-not-verified-union','unavailable'].includes(r.geometryScope)||
     (r.candidateGeometry===null)!==(r.geometryScope==='unavailable')||(r.candidateGeometry===null)!==(r.placement==='unplaced-source-review-no-geometry')||
     r.geometryScope==='owner-components-not-verified-union'&&r.candidateGeometry?.type!=='MultiPolygon'||r.originalDoorPoint===null&&r.candidateDoorPoint!==null||
     await verifyOwnerCandidate(r,scope)!==true)fail('Unverified original owner overlay evidence');
   const original=registry.readObject({...scope.pin,kind:r.sourceKind,id:r.sourceId,expectedRecordDigest:r.sourceRecordDigest});
   if(!original||original.geometryRevision!==r.sourceGeometryRevision||!original.districtIds.includes(scope.districtId))fail('Original owner source geometry mismatch');
   const entrance=registry.readObject({...scope.pin,kind:'public-entrance',id:r.sourceId});
   let door=null;
   if(r.originalDoorPoint!==null){
     if(!point(r.originalDoorPoint)||!point(r.candidateDoorPoint)||!same(r.originalDoorPoint,r.candidateDoorPoint)||
       !entrance||entrance.geometry?.type!=='Point'||entrance.geometry.frame!=='world-units'||!same(entrance.geometry.coordinates,r.originalDoorPoint))fail('Original preserved public entrance mismatch');
     door={pointKm:displaySpatialGeometry(entrance.geometry).coordinates,recordDigest:entrance.recordDigest,originalPreserved:true,formalNavigationVerified:false};
   }
   let currentRoadReview=null;
   if(r.owner==='C'){
     const e=await readOwnerRoadEvidence({...scope,candidateId,sourceId:r.sourceId,ownerReferenceDigest:r.ownerReferenceDigest});
     if(e){
       const {request:q,receipt:b,ownerCommit,layerDigest}=e,pe=b?.physicalEvidence;
       const polygons=q?.components?.map(([x,y,w,h])=>[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]);
       if(!q||!b||!pe||!/^[a-f0-9]{40}$/.test(ownerCommit)||!sha(layerDigest)||q.buildingId!==r.sourceId||q.districtId!==scope.districtId||
          q.mapRevision!==scope.pin.revision||q.manifestDigest!==scope.pin.manifestDigest||!same(q.originalRect,original.geometry.coordinates)||!same(q.originalMarker,r.originalDoorPoint)||
          r.candidateGeometry?.type!=='MultiPolygon'||r.candidateGeometry.frame!=='world-units'||!same(polygons,r.candidateGeometry.coordinates)||
          hash([q.buildingId,q.originalRect,q.originalMarker,q.components,q.mappingDigest])!==q.componentDigest||
          b.requestDigest!==q.requestDigest||b.componentDigest!==q.componentDigest||b.mappingDigest!==q.mappingDigest||!sha(b.reviewDigest)||b.mapRevision!==q.mapRevision||b.manifestDigest!==q.manifestDigest||b.roadRevision!==q.roadRevision||
          b.status!=='blocked-candidate-observation-only'||b.reason!=='observed-static-conflict'||b.actualConstructionApproved!==false||b.formalWriteAuthorized!==false||b.candidateOnly!==true||
          b.geometryCoverageComplete!==false||b.vehicleEmergencyReviewed!==false||b.actualRights!==null||!Array.isArray(pe.groundWitnesses)||!Array.isArray(pe.footwayWitnesses)||!Array.isArray(pe.sampledTileKeys)||
          !pe.footwayWitnesses.length||!pe.groundWitnesses.length||pe.footwayWitnesses.length>pe.groundWitnesses.length||!Number.isSafeInteger(pe.vehicleTests)||pe.vehicleTests<0||
          !Array.isArray(pe.conflictedComponentPieces)||pe.conflictedComponentPieces.some(rect=>!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||rect[2]<=0||rect[3]<=0)||
          await verifyOwnerRoadEvidence(e,{scope,ownerCandidate:r})!==true)fail('Unverified current independent road observation');
       currentRoadReview={status:'blocked-current-independent-road-conflict',owner:'B',ownerCommit,layerDigest,reviewDigest:b.reviewDigest,requestDigest:q.requestDigest,componentDigest:q.componentDigest,
         groundSamples:pe.groundWitnesses.length,footwayHits:pe.footwayWitnesses.length,sampledTileKeys:pe.sampledTileKeys,vehicleTests:pe.vehicleTests,vehicleEmergencyReviewed:false,
         conflictedPiecesKm:pe.conflictedComponentPieces.map(rect=>displaySpatialGeometry({type:'Rectangle',frame:'world-units',coordinates:rect})),
         geometryCoverageComplete:false,actualLandRights:null,formalNavigationVerified:false,activationEligible:false};
     }else currentRoadReview={status:'current-independent-road-review-unknown',actualLandRights:null,formalNavigationVerified:false,activationEligible:false};
   }
   let finiteUnplacedReview=null;
   if(r.owner==='D'){
     const e=await readOwnerFiniteReview({...scope,candidateId,sourceId:r.sourceId,ownerReferenceDigest:r.ownerReferenceDigest});
     if(e){
       const {reviewDigest,...core}=e,countKeys=['groundSamples','validHullPoses','paintedPoseTests','localNeighborCount','localCollisionCount','otherMarkerCount','localSourceUnknown','lostPhysicalCount','lostHypotheticalMarginCount'];
       if(!exact(e,['schema','owner','ownerSourceCommit','sourceId','districtId','candidateId','ownerReferenceDigest','sourceRecordDigest','sourceObservationDigest','originalOwnerSummaryDigest',
          'originalRegistryDigest','selectedRegistryDigest','bGroundOwnerCommit','bHullOwnerCommit',...countKeys,'strictBoundaryVerified','originalDoorDistancePreserved','finiteNoObservationNotClearance',
          'independentCurrentBOwnerReview','status','handoffStatus','blockers','actualRights','actualRoadClearance','actualDynamicSafety','actualFireEgressVerified','actualCapacity','candidateTopologyVerified','formalNavigationVerified','placement','stageId','mayStagePhysical','activationEligible','formalWriteAuthorized','externalDisclosureApproved','selectedLayerPinDigest','reviewDigest'])||
          e.schema!=='xl-map-02-d-finite-unplaced-review-v1'||!sha(reviewDigest)||hash(core)!==reviewDigest||e.owner!=='D'||e.ownerSourceCommit!==r.ownerSourceCommit||
          e.candidateId!==candidateId||e.sourceId!==r.sourceId||e.districtId!==r.districtId||e.sourceRecordDigest!==r.sourceRecordDigest||e.ownerReferenceDigest!==r.ownerReferenceDigest||
          !sha(e.originalOwnerSummaryDigest)||!sha(e.sourceObservationDigest)||!sha(e.originalRegistryDigest)||e.selectedRegistryDigest!==scope.pin.registryDigest||!sha(e.selectedLayerPinDigest)||e.selectedLayerPinDigest!==scope.layerPin?.layerPinDigest||
          !/^[a-f0-9]{40}$/.test(e.bGroundOwnerCommit)||!/^[a-f0-9]{40}$/.test(e.bHullOwnerCommit)||countKeys.some(k=>!Number.isSafeInteger(e[k])||e[k]<0)||
          ['groundSamples','validHullPoses','paintedPoseTests'].some(k=>e[k]<1)||countKeys.slice(3).some(k=>e[k]!==0)||
          e.strictBoundaryVerified!==true||e.originalDoorDistancePreserved!==true||e.finiteNoObservationNotClearance!==true||
          e.independentCurrentBOwnerReview!=='pending-not-verified'||e.status!=='blocked-finite-observation-not-clearance'||e.handoffStatus!=='blocked-unplaced-no-stage'||
          !Array.isArray(e.blockers)||!e.blockers.length||e.blockers.some(x=>typeof x!=='string'||x.length>150)||
          ['actualRights','actualRoadClearance','actualDynamicSafety','actualFireEgressVerified','actualCapacity','placement','stageId'].some(k=>e[k]!==null)||
          ['candidateTopologyVerified','formalNavigationVerified','mayStagePhysical','activationEligible','formalWriteAuthorized','externalDisclosureApproved'].some(k=>e[k]!==false)||
          await verifyOwnerFiniteReview(e,scope)!==true)fail('Unverified original D finite review');
       finiteUnplacedReview=structuredClone(e);
     }
   }
   const originalBoundary=await boundaryFor(scope.pin,scope.districtId,scope);
   const display=r.candidateGeometry===null?null:displaySpatialGeometry(r.candidateGeometry);
   await permit(scope,'owner-candidate',{candidateId,objectId:r.sourceId,declaredDistricts:original.districtIds,phase:'after-read'});await registryFor(scope);
   return {scope:'original-public-owner-unplaced-overlay-only',candidateId,owner:r.owner,ownerSourceCommit:r.ownerSourceCommit,sourceId:r.sourceId,sourceKind:r.sourceKind,ownerReferenceDigest:r.ownerReferenceDigest,
     pin:scope.pin,districtId:scope.districtId,originalBoundary:originalBoundary.boundary,candidateBoundary:originalBoundary.boundary,
     originalExtentKm:originalBoundary.extentKm,candidateExtentKm:originalBoundary.extentKm,original:feature(original),
     candidate:display?{id:candidateId,geometryKm:display,geometryScope:r.geometryScope,ownerSuppliedCandidateAreaM2:r.candidateAreaM2,activationEligible:false}:null,
     originalDoor:door,ownerSuppliedCandidateAreaM2:r.candidateAreaM2,observedConflict:r.observedConflict,currentRoadReview,...(finiteUnplacedReview?{finiteUnplacedReview}:{}),ownerReviewBlockedReason:r.ownerReviewBlockedReason,candidateTopologyVerified:false,placement:r.placement,actualRights:null,actualCapacity:null,formalNavigationChanged:false,activationEligible:false};
  }
 });
}
