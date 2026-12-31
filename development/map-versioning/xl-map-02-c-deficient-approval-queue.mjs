// Public review queue for actual unresolved old-address candidates. Reasons
// are grounded in the observed candidate geometry, not inferred about land
// ownership. No private room ID, owner, occupant, or formal approval.
import {createHash} from 'node:crypto';
import {connectedRectilinearComponents} from './xl-map-02-c-deficient-alternatives.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const auth={candidateOnly:true,actualLandRights:null,actualAvailable:null,mayActivate:false,formalWriteAuthorized:false};
export function createDeficientApprovalQueueDistrict(d){
  if(hash([d.counts,d.rows])!==d.districtDigest)throw Error('alternative district digest mismatch');
  const counts={district:d.district,sourceDeficientBuildings:d.counts.sourceDeficientBuildings,sourceDeficientFloors:d.counts.sourceDeficientFloors,publicCandidates:d.rows.length,unknownMappingFloors:d.counts.unknownMappingFloors,observedNeighborConflict:0,observedCollisionBox:0,originalDoorCovered:0,observedRoadConflict:0,observedSidewalkConflict:0,observedWaterOrTunnel:0,unknownGround:0,boundaryNotStrict:0,originalRoadEdgeUnknown:0,rectilinearTopologyOwnerNeeded:0,ownLandRightsUnknown:0,noObservedConflict:0};
  const rows=d.rows.map(r=>{
   const c=r.chosen;if(!c||r.actualLandRights!==null||r.mayActivate!==false||c.components&&!connectedRectilinearComponents(c.components)||r.bestUnion?.components&&!connectedRectilinearComponents(r.bestUnion.components))throw Error('candidate alternative geometry evidence invalid');
   const reasons=[];
   const add=(condition,k,owner)=>{if(condition){counts[k]++;reasons.push({reason:k,ownerReview:owner});}};
   add(c.neighborCount>0,'observedNeighborConflict','original-neighbor/building-owner');
   add(c.collisionBoxCount>0,'observedCollisionBox','map-collision-owner');
   add(c.doorCovered,'originalDoorCovered','original-entrance-owner');
   add(c.roadSamples>0,'observedRoadConflict','road-and-traffic-owner');
   add(c.sidewalkSamples>0,'observedSidewalkConflict','pedestrian-road-owner');
   add(c.waterSamples>0,'observedWaterOrTunnel','terrain-and-road-owner');
   add(c.unknownGroundSamples>0,'unknownGround','source-map-owner');
   add(c.strictBoundary!==true,'boundaryNotStrict','district-boundary-owner');
   add(c.originalRoadEdge!=='local-road-edge','originalRoadEdgeUnknown','road-and-traffic-owner');
   add(c.strategy==='required-space-rectilinear-union','rectilinearTopologyOwnerNeeded','new-topology/parcel-owner');
   add(true,'ownLandRightsUnknown','original-parcel-rights-owner');
   if(!c.observedConflict)counts.noObservedConflict++;
   const priority=!c.observedConflict?'observationally-clear-still-owner-blocked':c.neighborCount===0&&c.collisionBoxCount===0&&!c.doorCovered?'road-or-ground-observed-conflict':'original-object-or-door-observed-conflict';
   return {id:r.id,district:r.district,oldAddressCount:r.oldAddressCount,sourceDeficientFloors:r.sourceDeficientFloors,originalRect:r.originalRect,originalDoorPoint:r.originalDoorPoint,strategy:c.strategy,balance:c.balance,candidateEnvelope:c.envelope,candidateComponents:c.components,candidateGroundM2:c.candidateGroundM2,priority,reasons,mappingDigest:r.mappingDigest,sourceDistrictDigest:d.districtDigest,observedConflict:c.observedConflict,...auth};
  }).sort((a,b)=>{const p=x=>x.priority==='observationally-clear-still-owner-blocked'?0:x.priority==='road-or-ground-observed-conflict'?1:2;return p(a)-p(b)||a.id.localeCompare(b.id);});
  const value={district:d.district,counts,rows,sourceDistrictDigest:d.districtDigest};return {...value,queueDigest:hash(value)};
 }
export function createDeficientApprovalQueueManifest(districts,sourcePins){
 if(typeof sourcePins?.mapRevision!=='string'||!Array.isArray(districts))throw Error('alternative source evidence required');
 const manifest={scope:'public-deficient-candidate-approval-queue-v1',sourcePins,districts:districts.map(x=>({district:x.district,queueDigest:x.queueDigest,counts:x.counts})),...auth};
 return {...manifest,manifestDigest:hash(manifest)};
}
export function createDeficientApprovalQueue(report,sourcePins){
 if(report?.scope!=='public-original-deficit-alternative-summary-v1'||!Array.isArray(report.districts))throw Error('alternative source evidence required');
 const districts=report.districts.map(createDeficientApprovalQueueDistrict);return {manifest:createDeficientApprovalQueueManifest(districts,sourcePins),districts};
}
export function readDeficientApprovalQueuePage(queue,district,{manifestDigest,queueDigest,offset=0,limit=100}={}){
 const m=queue?.manifest;if(!m||m.manifestDigest!==manifestDigest||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>200)return null;
 const {manifestDigest:d,...rest}=m;if(hash(rest)!==d)return null;
 const entry=m.districts.find(r=>r.district===district),v=queue.districts.find(r=>r.district===district);if(!entry||!v||entry.queueDigest!==queueDigest||v.queueDigest!==queueDigest||offset>v.rows.length)return null;
 const {queueDigest:q,...body}=v;if(hash(body)!==q)return null;
 const rows=v.rows.slice(offset,offset+limit);return {scope:m.scope,district,queueDigest:q,total:v.rows.length,offset,rows,nextOffset:offset+rows.length<v.rows.length?offset+rows.length:null,...auth};
}
