// Separate rectilinear old-address candidate owner review. The existing D
// rectangle expansion and A public registry remain unchanged. Source marker,
// exact connected components and private mapping digest are pinned; all
// positive approvals are candidate-only evidence, never actual rights.
import {createHash} from 'node:crypto';
import {metre} from '../../site/city2d-grid.js';
import {verifyCurrentComponentRoadObservation,verifyCurrentComponentHullObservation} from './xl-map-02-c-current-road-evidence.mjs';
import {connectedRectilinearComponents} from './xl-map-02-c-deficient-alternatives.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),EPS=1e-6;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=256,pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const inside=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3],area=r=>r[2]*r[3]/(metre*metre);
function intersection(a,b){const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),w=Math.min(a[0]+a[2],b[0]+b[2])-x,h=Math.min(a[1]+a[3],b[1]+b[3])-y;return w>0&&h>0?[x,y,w,h]:null;}
const overlap=(a,b)=>!!intersection(a,b),covered=(r,components)=>components.reduce((n,q)=>{const v=intersection(r,q);return n+(v?area(v):0);},0);
const auth={candidateOnly:true,constructionEligible:false,formalWriteAuthorized:false,mayActivate:false,mayEnter:false,actualOwnership:null,actualAvailable:null,actualStructuralVerified:null,actualFireEgressVerified:null};
const deny=(reason,q)=>({scope:'candidate-original-rectilinear-extension-review-v1',status:'blocked',reason,requestDigest:q?.requestDigest??null,placement:null,...auth});
export function pinRectilinearResidentialReview(result,frame){
 if(result?.status!=='multi-strategy-original-address-candidate-only'||result.chosen?.strategy!=='required-space-rectilinear-union'||result.chosen.observedConflict!==false||result.chosen.strictBoundary!==true||result.chosen.unknownGroundSamples!==0||result.chosen.currentRoadObservation&&(result.chosen.currentRoadObservation.unknown||result.chosen.currentRoadObservation.observedConflict)||result.chosen.currentHullObservation&&(result.chosen.currentHullObservation.unknown||result.chosen.currentHullObservation.physicalConflict||result.chosen.currentHullObservation.hypotheticalMarginConflict)||result.chosen.originalRoadEdge!=='local-road-edge'||result.actualLandRights!==null||result.mayActivate!==false||!result.mappingVerified||hash(result.privateMapping)!==result.mappingDigest)return null;
 const r=result.chosen,components=r.union?.rectangles,sourceRect=result.sourceRect,marker=result.originalDoorPoint;
 if(!/^road-\d+$/.test(result.door??'')||!rect(sourceRect)||!pt(marker)||!Array.isArray(components)||!components.length||components.length>64||components.some((c,i)=>!rect(c)||components.slice(0,i).some(q=>overlap(c,q))||inside(marker,c))||!connectedRectilinearComponents(components)||Math.abs(covered(sourceRect,components)-area(sourceRect))>EPS||r.union.requiredSpacesRetained!==true||r.union.sourceFootprintRetained!==true)return null;
 if(!id(frame?.requestId)||!['isolated-fixture','candidate-owner-reviewed-frame'].includes(frame.reviewMode)||!id(frame.mapRevision)||!id(frame.manifestDigest)||!id(frame.sourceGeometryVersion)||!id(frame.rightsRevision)||!id(frame.roadRevision)||!id(frame.topologyRevision)||!id(frame.districtId)||!eq(r.dependencyDistrictIds,[frame.districtId]))return null;
 const old=result.privateMapping.mappings,seen=new Set;
 if(old.length!==result.sourceDeficientFloors||new Set(old.map(f=>f.floor)).size!==old.length||old.some(f=>!Number.isInteger(f.floor)||f.oldFloorKey!==result.door+':'+f.floor||f.originalDoorId!==result.door||!eq(f.originalDoorPoint,marker)||!id(f.candidateFloorDigest)||f.units.length!==4||f.units.some((u,i)=>u.oldHomeId!==result.door+'#'+f.floor+'0'+(i+1)||seen.has(u.oldHomeId)||!pt(u.candidateDoorPoint)||(seen.add(u.oldHomeId),false))))return null;
 const componentDigest=hash([result.door,sourceRect,marker,components,result.mappingDigest]);
 // Only the private mapping digest and count leave C. No raw old unit IDs
 // or business timestamps are needed by A/B/parcel/topology owners.
 const q={scope:'candidate-original-rectilinear-extension-v1',requestId:frame.requestId,reviewMode:frame.reviewMode,buildingId:result.door,originalDoorId:result.door,districtId:frame.districtId,originalRect:sourceRect.slice(),originalMarker:marker.slice(),components:components.map(c=>c.slice()),componentDigest,mappingDigest:result.mappingDigest,oldAddressCount:seen.size,floorDigests:old.map(f=>({floor:f.floor,digest:f.candidateFloorDigest})),mapRevision:frame.mapRevision,manifestDigest:frame.manifestDigest,sourceGeometryVersion:frame.sourceGeometryVersion,rightsRevision:frame.rightsRevision,roadRevision:frame.roadRevision,topologyRevision:frame.topologyRevision,sourceFootprintPreserved:true,wallReserve:r.union.wallReserve,actualLandRights:null,...auth};
 return {...q,requestDigest:hash(q)};
}
function valid(q){
 if(!q?.requestDigest||q.scope!=='candidate-original-rectilinear-extension-v1'||q.actualLandRights!==null||q.mayActivate!==false||q.formalWriteAuthorized!==false||q.sourceFootprintPreserved!==true||!/^road-\d+$/.test(q.buildingId??'')||q.originalDoorId!==q.buildingId||!rect(q.originalRect)||!pt(q.originalMarker)||!Array.isArray(q.components)||!q.components.length||q.components.length>64||q.components.some((c,i)=>!rect(c)||q.components.slice(0,i).some(x=>overlap(c,x))||inside(q.originalMarker,c))||!connectedRectilinearComponents(q.components)||Math.abs(covered(q.originalRect,q.components)-area(q.originalRect))>EPS)return false;
 if(!['isolated-fixture','candidate-owner-reviewed-frame'].includes(q.reviewMode)||!['requestId','districtId','mapRevision','manifestDigest','sourceGeometryVersion','rightsRevision','roadRevision','topologyRevision','mappingDigest'].every(k=>id(q[k]))||!Number.isFinite(q.wallReserve)||q.wallReserve<8||!Array.isArray(q.floorDigests)||!q.floorDigests.length||q.oldAddressCount!==4*q.floorDigests.length||new Set(q.floorDigests.map(f=>f.floor)).size!==q.floorDigests.length||q.floorDigests.some(f=>!Number.isSafeInteger(f.floor)||f.floor<1||!id(f.digest)))return false;
 const {requestDigest,...r}=q;return hash(r)===requestDigest&&q.componentDigest===hash([q.buildingId,q.originalRect,q.originalMarker,q.components,q.mappingDigest]);
}
const exact=(r,q)=>r?.requestDigest===q.requestDigest&&r.componentDigest===q.componentDigest&&r.mappingDigest===q.mappingDigest&&r.reviewMode===q.reviewMode&&r.mapRevision===q.mapRevision&&r.manifestDigest===q.manifestDigest&&r.sourceGeometryVersion===q.sourceGeometryVersion&&r.rightsRevision===q.rightsRevision&&r.roadRevision===q.roadRevision&&r.topologyRevision===q.topologyRevision&&r.candidateOnly===true&&r.formalWriteAuthorized===false;
export async function reviewRectilinearResidentialExtension(q,{checkRectangle,readTopologyReview,readParcelRights,readComponentRoadGeometry,readCollisionMarginReview}={}){
 if(!valid(q))return deny('rectilinear-candidate-request-invalid',q);
 try{
  // Explicit negative owner evidence takes precedence even when parcel/topology are absent.
  const hull=typeof readCollisionMarginReview==='function'?await readCollisionMarginReview(q):null,hullObservation=verifyCurrentComponentHullObservation(q,hull);
  if(hullObservation)return {...deny('rectilinear-current-independent-static-bus-hull-conflict',q),currentHullObservation:hullObservation};
  const road=typeof readComponentRoadGeometry==='function'?await readComponentRoadGeometry(q):null,observation=verifyCurrentComponentRoadObservation(q,road);
  if(observation)return {...deny('rectilinear-current-independent-road-conflict',q),currentRoadObservation:observation};
  if(typeof checkRectangle!=='function'||typeof readTopologyReview!=='function'||typeof readParcelRights!=='function'||typeof readComponentRoadGeometry!=='function')return deny('rectilinear-original-owners-required',q);
  for(const r of q.components){const a=await checkRectangle({rectangle:r,declaredDistricts:[q.districtId]});if(a?.strictContainmentVerified!==true||!Number.isFinite(a.rectangleAreaM2)||Math.abs(a.rectangleAreaM2-area(r))>EPS)return deny('rectilinear-administrative-component-unverified',q);}
  const topology=await readTopologyReview(q);
  if(!exact(topology,q)||topology.scope!=='candidate-rectilinear-topology-review-v1'||topology.componentUnionConnected!==true||topology.originalFootprintPreserved!==true||topology.originalDoorPreserved!==true||topology.requiredRoomAndCoreSpacesRetained!==true||topology.oldAddressMappingVerified!==true||!id(topology.receiptId)||topology.actualConstructionApproved!==false)return deny('rectilinear-topology-owner-review-unverified',q);
  const rights=await readParcelRights(q);
  if(!exact(rights,q)||rights.scope!=='candidate-rectilinear-parcel-rights-review-v1'||!Array.isArray(rights.parcels)||!rights.parcels.length||rights.parcels.length>128||rights.actualRightsGranted!==false)return deny('rectilinear-parcel-owner-review-unverified',q);
  const ids=new Set(),rects=[];let original=null;
  for(const p of rights.parcels){if(!id(p.lotId)||ids.has(p.lotId)||!rect(p.rectWorld)||p.candidateRightsCleared!==true||p.conflictingRights!==false||!id(p.receiptId)||!['existing-preserve','approved-extension'].includes(p.operation))return deny('rectilinear-parcel-missing-or-conflicting',q);
   ids.add(p.lotId);if(p.lotId===q.buildingId){if(p.operation!=='existing-preserve')return deny('rectilinear-original-parcel-not-preserved',q);original=p.rectWorld;}else if(p.operation!=='approved-extension')return deny('rectilinear-neighbor-not-approved',q);
   rects.push(p.rectWorld);
  }
  if(!original||Math.abs(covered(q.originalRect,[original])-area(q.originalRect))>EPS||rects.some((r,i)=>rects.slice(0,i).some(x=>overlap(x,r)))||q.components.some(c=>Math.abs(covered(c,rects)-area(c))>EPS))return deny('rectilinear-exact-parcel-coverage-unverified',q);

  if(!exact(road,q)||road.scope!=='candidate-rectilinear-road-geometry-review-v1'||!eq(road.originalMarker,q.originalMarker)||road.originalDoorPreserved!==true||road.geometryCoverageComplete!==true||road.connectedWalkAccess!==true||road.vehicleEmergencyReviewed!==true||!Array.isArray(road.blockingRects)||road.blockingRects.length||!id(road.receiptId)||road.actualConstructionApproved!==false)return deny('rectilinear-component-road-owner-review-unverified',q);
  const v={scope:'candidate-original-rectilinear-extension-review-v1',status:'candidate-rectilinear-review-complete-only',requestDigest:q.requestDigest,reviewMode:q.reviewMode,componentDigest:q.componentDigest,mappingDigest:q.mappingDigest,placement:{buildingId:q.buildingId,components:q.components,originalMarker:q.originalMarker,originalFootprintPreserved:true,oldAddressCount:q.oldAddressCount,topologyReceiptId:topology.receiptId,parcelReceiptIds:rights.parcels.map(p=>p.receiptId),roadReceiptId:road.receiptId},...auth};
  return {...v,reviewDigest:hash(v)};
 }catch{return deny('rectilinear-owner-read-failed',q);}
}
export function withdrawRectilinearResidentialReview(q,r,{expectedReviewDigest}={}){
 if(!valid(q)||r?.status!=='candidate-rectilinear-review-complete-only'||r.requestDigest!==q.requestDigest||r.reviewDigest!==expectedReviewDigest)return deny('rectilinear-review-changed',q);
 const {reviewDigest,...v}=r;if(hash(v)!==reviewDigest)return deny('rectilinear-review-tampered',q);
 return {scope:r.scope,status:'candidate-rectilinear-review-withdrawn',requestDigest:q.requestDigest,mappingDigest:q.mappingDigest,originalMarker:q.originalMarker,placement:null,rollbackReferenceOnly:true,...auth};
}
