// Independent B-owner observations update the current review, never mutate
// the historical C report, queue rows, or their digests.
import {createHash} from 'node:crypto';
import {readDeficientApprovalQueuePage} from './xl-map-02-c-deficient-approval-queue.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const auth={actualLandRights:null,actualAvailable:null,mayActivate:false,formalWriteAuthorized:false};
const keys=['requestDigest','componentDigest','mappingDigest','reviewMode','mapRevision','manifestDigest','sourceGeometryVersion','rightsRevision','roadRevision','topologyRevision'];
export function verifyCurrentComponentRoadObservation(q,r){
 if(!q?.requestDigest||!r?.reviewDigest)return null;const {requestDigest,...qb}=q,{reviewDigest,...rb}=r;
 if(hash(qb)!==requestDigest||hash(rb)!==reviewDigest||q.componentDigest!==hash([q.buildingId,q.originalRect,q.originalMarker,q.components,q.mappingDigest])||!keys.every(k=>r[k]===q[k])||r.scope!=='candidate-rectilinear-road-geometry-review-v1'||r.status!=='blocked-candidate-observation-only'||r.reason!=='observed-static-conflict'||r.formalWriteAuthorized!==false||r.actualConstructionApproved!==false||r.candidateOnly!==true||r.actualRights!==null||!eq(r.originalMarker,q.originalMarker))return null;
 const p=r.physicalEvidence;if(!p||!eq(p.originalMarker,q.originalMarker)||!eq(p.originalRect,q.originalRect)||!eq(p.candidateComponents,q.components)||!Array.isArray(p.groundWitnesses)||!Array.isArray(p.footwayWitnesses)||!Array.isArray(p.sampledTileKeys)||!Array.isArray(p.conflictedComponentPieces)||p.allGroundSamplesRecorded!==true||p.groundTests!==p.groundWitnesses.length||p.footwayHits!==p.footwayWitnesses.length||p.roadHits!==p.groundWitnesses.filter(x=>x.road===true).length||p.waterHits!==p.groundWitnesses.filter(x=>x.water===true).length)return null;
 if(p.footwayHits!==p.groundWitnesses.filter(x=>x.footway===true).length||p.footwayWitnesses.some(w=>!p.groundWitnesses.some(x=>x.footway===true&&eq(x.point,w.point)&&x.tileKey===w.tileKey&&eq(x.addedPiece,w.addedPiece))))return null;
 if(!(p.footwayHits>0||p.roadHits>0||p.waterHits>0)||!Array.isArray(r.blockingRects)||!r.blockingRects.length)return null;
 return {scope:'current-independent-road-observation-v1',buildingId:q.buildingId,districtId:q.districtId,requestDigest,componentDigest:q.componentDigest,mappingDigest:q.mappingDigest,sourceMapRevision:q.mapRevision,roadRevision:q.roadRevision,reviewDigest,status:'blocked-independent-observed-static-conflict',sampledTileKeys:p.sampledTileKeys,groundTests:p.groundTests,footwayHits:p.footwayHits,roadHits:p.roadHits,waterHits:p.waterHits,vehicleTests:p.vehicleTests,vehicleEmergencyReviewed:r.vehicleEmergencyReviewed,geometryCoverageComplete:r.geometryCoverageComplete,originalMarker:q.originalMarker,originalDoorPreserved:r.originalDoorPreserved,conflictedComponentPieces:p.conflictedComponentPieces,observedWitness:p.footwayWitnesses[0]??null,...auth};
}
export function createCurrentDeficientQueueLayer(queue,{observations,verifyOwnerObservation}={}){
 if(!Array.isArray(observations)||typeof verifyOwnerObservation!=='function'||!queue?.manifest?.manifestDigest)throw Error('independent owner evidence required');
 const entries=[];
 for(const x of observations){
  if(!x||typeof x.ownerCommit!=='string'||!verifyOwnerObservation(x))throw Error('owner evidence pin unverified');
  const current=verifyCurrentComponentRoadObservation(x.request,x.receipt);if(!current)throw Error('current road observation invalid');
  const d=queue.manifest.districts.find(d=>d.district===current.districtId);if(!d||current.sourceMapRevision!==queue.manifest.sourcePins.mapRevision||entries.some(e=>e.buildingId===current.buildingId))throw Error('current source match unavailable');
  let offset=0,row=null;do{const p=readDeficientApprovalQueuePage(queue,d.district,{manifestDigest:queue.manifest.manifestDigest,queueDigest:d.queueDigest,offset,limit:200});if(!p)throw Error('historical queue pin invalid');row=p.rows.find(r=>r.id===current.buildingId);offset=p.nextOffset;}while(!row&&offset!==null);
  if(!row||row.mappingDigest!==current.mappingDigest||!eq(row.originalRect,x.request.originalRect)||!eq(row.originalDoorPoint,x.request.originalMarker)||!eq(row.candidateComponents,x.request.components))throw Error('current observation does not match historical exact candidate');
  entries.push({...current,ownerCommit:x.ownerCommit,historicalQueueDigest:d.queueDigest,historicalObservedConflict:row.observedConflict,historicalPriority:row.priority,currentReviewStatus:'blocked-current-independent-road-conflict'});
 }
 const body={scope:'current-deficient-queue-owner-evidence-v1',historicalQueueManifestDigest:queue.manifest.manifestDigest,sourceMapRevision:queue.manifest.sourcePins.mapRevision,entries,currentIndependentlyReviewedCount:entries.length,currentIndependentlyBlockedCount:entries.length,unreviewedByCurrentOwnerCount:queue.manifest.districts.reduce((n,d)=>n+d.counts.publicCandidates,0)-entries.length,...auth};
 return {...body,layerDigest:hash(body)};
}
export function readCurrentDeficientApprovalQueuePage(queue,layer,district,{manifestDigest,queueDigest,layerDigest,offset=0,limit=100}={}){
 if(!layer||layer.layerDigest!==layerDigest||layer.historicalQueueManifestDigest!==manifestDigest)return null;const {layerDigest:d,...body}=layer;if(hash(body)!==d)return null;
 const p=readDeficientApprovalQueuePage(queue,district,{manifestDigest,queueDigest,offset,limit});if(!p)return null;
 return {...p,currentRoadLayerDigest:d,rows:p.rows.map(r=>{const c=layer.entries.find(e=>e.buildingId===r.id&&e.historicalQueueDigest===queueDigest);return {...r,historicalObservedConflict:r.observedConflict,currentIndependentRoadObservation:c??null,currentReviewStatus:c?.currentReviewStatus??'not-independently-road-reviewed-here-still-owner-blocked'};}),...auth};
}
// Domain-owner provider for A's UI; never an additional public map entry.
// Filtering occurs after exact district readback; at most one district is loaded.
export function readFilteredCurrentDeficientQueuePage(queue,layer,district,{manifestDigest,queueDigest,layerDigest,reason=null,offset=0,limit=25}={}){
 if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>200)return null;
 const ref=queue?.manifest?.districts?.find(d=>d.district===district);if(!ref||reason!==null&&reason!=='current-independent-road-conflict'&&reason!=='historical-no-observed-conflict'&&!Object.hasOwn(ref.counts,reason))return null;
 let cursor=0,total=0,rows=[];do {const p=readCurrentDeficientApprovalQueuePage(queue,layer,district,{manifestDigest,queueDigest,layerDigest,offset:cursor,limit:200});if(!p)return null;for(const r of p.rows){
  const match=reason===null||reason==='current-independent-road-conflict'&&!!r.currentIndependentRoadObservation||reason==='historical-no-observed-conflict'&&!r.historicalObservedConflict||r.reasons.some(v=>v.reason===reason);
  if(match){if(total>=offset&&rows.length<limit)rows.push(r);total++;}
 }cursor=p.nextOffset;}while(cursor!==null);
 if(offset>total)return null;return {scope:'current-deficient-approval-queue-filtered-v1',district,manifestDigest,queueDigest,layerDigest,reason,total,offset,rows,nextOffset:offset+rows.length<total?offset+rows.length:null,...auth};
}
// Full B26 original static bus-hull observations have separate proof scope from
// B24 ground samples. A physical loss rejects without claiming emergency access.
export function verifyCurrentComponentHullObservation(q,r){
 if(!q?.requestDigest||!r?.reviewDigest)return null;
 const {requestDigest,...qb}=q,{reviewDigest,...rb}=r;
 if(hash(qb)!==requestDigest||hash(rb)!==reviewDigest||r.scope!=='candidate-original-collision-margin-sensitivity-v1'||r.status!=='blocked-candidate-observation-only'||r.reason!=='physical-observed-static-conflict'||r.requestDigest!==requestDigest||r.componentDigest!==q.componentDigest||r.mappingDigest!==q.mappingDigest||q.componentDigest!==hash([q.buildingId,q.originalRect,q.originalMarker,q.components,q.mappingDigest])||r.sourcePin?.sourceRevision!==q.mapRevision||r.sourcePin?.candidateDigest!==q.componentDigest||r.candidateOnly!==true||r.formalWriteAuthorized!==false||r.activationEligible!==false||r.actualRights!==null||r.actualConstructionApproved!==false||r.fullRoadClearanceVerified!==false||r.vehicleEmergencyReviewed!==false||r.completeWalkVerified!==false)return null;
 const v=r.vehicle,h=r.originalCollisionHull,p=r.physical;
 if(v?.model!=='original-bus-static-hull-not-emergency'||!eq(h?.originalRect,q.originalRect)||!eq(h?.marker,q.originalMarker)||h.buildingId!==q.buildingId||!Number.isSafeInteger(v.paintedPoseTests)||!Array.isArray(v.validOriginalPoses)||!Array.isArray(v.lostPhysical)||!v.lostPhysical.length||!Array.isArray(v.lostHypotheticalMargin)||v.actualEmergencyVehicleAccess!==null||v.actualTrafficOperation!==null||v.lostPhysical.length>v.validOriginalPoses.length||v.validOriginalPoses.length>v.paintedPoseTests||!p||!Number.isSafeInteger(p.groundSamples))return null;
 return {scope:'current-independent-original-static-bus-hull-observation-v1',buildingId:q.buildingId,districtId:q.districtId,requestDigest,componentDigest:q.componentDigest,mappingDigest:q.mappingDigest,sourceMapRevision:q.mapRevision,reviewDigest,status:'blocked-independent-original-static-bus-hull-conflict',paintedPoseTests:v.paintedPoseTests,validOriginalPoseCount:v.validOriginalPoses.length,lostPhysicalPoseCount:v.lostPhysical.length,lostHypotheticalMarginPoseCount:v.lostHypotheticalMargin.length,firstLostPhysicalPose:v.lostPhysical[0],originalCollisionHull:h.originalCollisionRect,physicalGroundSamples:p.groundSamples,physicalRoadHits:p.roadHits,physicalFootwayHits:p.footwayHits,physicalWaterHits:p.waterHits,originalLocalWitnessChangedIds:r.originalLocalWitnessChangedIds,actualEmergencyVehicleAccess:null,actualTrafficOperation:null,...auth};
}
