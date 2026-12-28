// B original-road candidate observation for C owner contract. No authority is
// inferred from bounded ground, foot or vehicle-hull samples.
import {createHash} from 'node:crypto';
import {createPhysicalEnvelopeReviewer,rectilinearPhysicalGeometry} from './xl-map-02-b-physical-review.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pinKeys=['requestDigest','componentDigest','mappingDigest','reviewMode','mapRevision','manifestDigest','sourceGeometryVersion','rightsRevision','roadRevision','topologyRevision'];
export function createRectilinearRoadReviewer(world,{index,locator,registry,registryPin,transit,verifyCRequest,readCurrentPins}={}){
 if(typeof verifyCRequest!=='function'||typeof readCurrentPins!=='function')throw Error('C owner and current pins required');
 let admitted=null;
 const inner=createPhysicalEnvelopeReviewer(world,{index,locator,registry,registryPin,transit,verifyCandidate:q=>admitted&&hash(q)===admitted});
 function readComponentRoadGeometry(q){
  const empty=reason=>({scope:'candidate-rectilinear-road-geometry-review-v1',status:'blocked',reason,requestDigest:q?.requestDigest??null,candidateOnly:true,formalWriteAuthorized:false,actualConstructionApproved:false,geometryCoverageComplete:false,connectedWalkAccess:false,vehicleEmergencyReviewed:false,blockingRects:[],actualRights:null,physicalEvidence:null});
  let ownerVerified=false;try{ownerVerified=verifyCRequest(q)===true}catch{}
  const {requestDigest,...rest}=q??{},g=rectilinearPhysicalGeometry(q?.originalRect,q?.originalMarker,q?.components);
  if(q?.scope!=='candidate-original-rectilinear-extension-v1'||q.reviewMode!=='candidate-owner-reviewed-frame'||!g||requestDigest!==hash(rest)||q.componentDigest!==hash([q.buildingId,q.originalRect,q.originalMarker,q.components,q.mappingDigest])||q.originalDoorId!==q.buildingId||q.actualLandRights!==null||q.mayActivate!==false||q.formalWriteAuthorized!==false||!ownerVerified)return empty('C-owner-exact-request-unverified');
  let current;try{current=readCurrentPins(q)}catch{return empty('current-owner-pins-unavailable')}
  if(!current||q.mapRevision!==index.pin.sourceRevision||q.manifestDigest!==index.pin.manifestDigest||q.sourceGeometryVersion!==index.pin.sourceGeometryVersion||!eq(current.indexPin,index.pin)||!eq(current.registryPin,registryPin)||current.roadRevision!==q.roadRevision||current.rightsRevision!==q.rightsRevision||current.topologyRevision!==q.topologyRevision||current.transitDigest!==hash(transit))return empty('current-owner-pins-stale');
  const a=registry.readObject({...registryPin,kind:'building',id:q.buildingId}),b=registry.readObject({...registryPin,kind:'public-entrance',id:q.originalDoorId}),shard=index.shards.find(s=>s.districtId===q.districtId),tile=world.at(...q.originalMarker);
  if(!a||!b||!shard||!tile)return empty('original-public-source-unverified');
  const p={id:q.buildingId,districtId:q.districtId,owner:'C-residential',layer:'physical',originalRect:q.originalRect,originalMarker:q.originalMarker,candidateRect:g.bounds,candidateComponents:g.components,candidateDigest:q.componentDigest,sourceRevision:q.mapRevision,registryDigest:registryPin.registryDigest,shardDigest:shard.digest,buildingRecordDigest:a.recordDigest,entranceRecordDigest:b.recordDigest,tileKey:tile.key};
  let r;try{admitted=hash(p);r=inner.review(p)}finally{admitted=null}
  if(!r.physicalEvidence)return empty(r.reason);
  const e=r.physicalEvidence,own=e.doorEvidence.find(d=>d.id===q.originalDoorId),blockingRects=[...e.neighbors.map(n=>n.rectangle),...e.collisionBoxes,...e.conflictedComponentPieces],localWalk=own?.before==='local-road-edge'&&own?.after==='local-road-edge'&&!own.originalPathBlocked&&!own.newDoorObstruction&&own.originalPathDigest===own.shadowPathDigest;
  const out={...Object.fromEntries(pinKeys.map(k=>[k,q[k]])),scope:'candidate-rectilinear-road-geometry-review-v1',status:'blocked-candidate-observation-only',reason:r.reason,originalMarker:q.originalMarker,originalDoorPreserved:!!own&&!own.newDoorObstruction,geometryCoverageComplete:false,connectedWalkAccess:false,vehicleEmergencyReviewed:false,blockingRects,actualConstructionApproved:false,candidateOnly:true,formalWriteAuthorized:false,actualRights:null,localOriginalRoadEdgePreserved:!!localWalk,physicalEvidence:e,originalPhysicalReviewDigest:r.reviewDigest,sourcePin:r.sourcePin,receiptId:'B-original-component-observation-'+r.reviewDigest};
  return {...out,reviewDigest:hash(out)};
 }
 return Object.freeze({readComponentRoadGeometry});
}
