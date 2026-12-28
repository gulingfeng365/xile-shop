// Ground-envelope candidate review. Existing map, doors, footprints and
// ownership are never changed. The road grid is a conservative SAMPLE, not a
// proof that every curve or parcel boundary is free. No current cadastral
// approval exists here; an external owner-verifier is explicitly injected.
import {createHash} from 'node:crypto';
import {blockCoords} from '../../site/city2d-grid.js';
import {column,row,width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {driveSurface,driveWater} from '../../site/city2d-drive-ground.js';
import {blocker,inside} from '../../site/city2d-geometry.js';
import {rentalDoorAccess} from '../../site/city2d-destination-search.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
import {planVerifiedResidentialFloor} from './xl-map-02-c-floor-layout.mjs';
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const same=(a,b)=>a?.length===b?.length&&a.every((v,i)=>v===b[i]);
const overlaps=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const contains=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const poly=r=>({type:'Polygon',coordinates:[[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0]+r[2],r[1]+r[3]],[r[0],r[1]+r[3]],[r[0],r[1]]]]});
const ground=(tile,l)=>[tile.x+l.u-l.w/2,tile.y+l.v-l.footprint,l.w,l.footprint];
const pointIn=(p,r)=>inside(p[0],p[1],r);
const translate=(t,r)=>[t.x+r[0],t.y+r[1],r[2],r[3]];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const intersection=(a,b)=>{if(!overlaps(a,b))return null;const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]);return [x,y,Math.min(a[0]+a[2],b[0]+b[2])-x,Math.min(a[1]+a[3],b[1]+b[3])-y];};
const addedOverlap=(r,candidate,source)=>{const overlap=intersection(r,candidate);return !!overlap&&!contains(overlap,source);};
const kinds=new Set(['N','E','S','W']);
const boundsOf=tile=>[tile.x,tile.y,width,560+tile.dy];

// Keep original front face and old door coordinate unchanged; expansion can
// only happen sideways/backwards. A smaller upper storey cannot shrink the
// original ground envelope, and no new door identity is ever issued.
export function anchorExpansionEnvelope(original,facing,w,d,lateralBalance=.5){
 if(!validRect(original)||!kinds.has(facing)||!Number.isFinite(w)||!Number.isFinite(d)||w<=0||d<=0||!Number.isFinite(lateralBalance)||lateralBalance<0||lateralBalance>1)return null;
 const [x,y,ow,od]=original,nw=Math.max(w,ow),nd=Math.max(d,od);
 if(facing==='N')return [x+(ow-nw)*lateralBalance,y,nw,nd];
 if(facing==='S')return [x+(ow-nw)*lateralBalance,y+od-nd,nw,nd];
 if(facing==='E')return [x+ow-nw,y+(od-nd)*lateralBalance,nw,nd];
 return [x,y+(od-nd)*lateralBalance,nw,nd];
}
function find(map,door){
 const m=/^road-(0|[1-9]\d*)$/.exec(door??''),id=m&&Number(m[1]);if(!Number.isSafeInteger(id))return null;
 const c=blockCoords(Math.floor(id/4));if(!c)return null;
 const t=map.at(c.i*width+420,originY(c.j)+220),lot=t?.lots?.find(l=>l.plotId===door);
 return lot?{t,lot,c}:null;
}
function witnessDoor(map,t,lot){
 const s=t.stops?.[lot.plotId];if(!s?.slice(0,2).every(Number.isFinite))return null;
 const walk=(x,y)=>!blocker('street',x,y,map,true);
 return rentalDoorAccess(t,lot.plotId,walk,(x,y)=>pedestrianRoadPlace(map.at(x,y),x,y));
}
// Keep both exact geometric overlap and coarse sampled road/ground results.
// No clean outcome can be promoted to buildable land without separate
// boundary/road owner evidence.
// Pure exact original-neighbor/collision screen for a candidate rectangle;
// a component of a rectilinear proposal may not itself contain the old
// footprint. The old source is subtracted in every overlap check.
export function inspectCandidateNeighborGeometry(map,t,lot,candidate){
 if(!validRect(candidate)||!t?.lots?.includes(lot))throw Error('invalid candidate neighbor screen');
 const source=ground(t,lot),neighbors=[],collisionBoxes=[],tiles=new Map();
 const [x,y,w,h]=candidate,lo=column(x),hi=column(x+w),jlo=row(y),jhi=row(y+h);
 if((hi-lo+1)*(jhi-jlo+1)>16)throw Error('candidate exceeds bounded local review');
 for(let j=jlo-1;j<=jhi+1;j++)for(let i=lo-1;i<=hi+1;i++){const q=map.at(i*width+420,originY(j)+220);if(q&&!tiles.has(q.key))tiles.set(q.key,q);}
 const originalBox=t.stops[lot.plotId]?.[4];
 for(const q of tiles.values()){
  for(const l of q.lots??[]){if(l.plotId===lot.plotId)continue;const r=ground(q,l);if(!validRect(r)||!addedOverlap(r,candidate,source))continue;
   neighbors.push({door:l.plotId,tileKey:q.key,geometry:poly(r),class:l.site?'construction-preserve':l.use?'existing-building-preserve':'unbuilt-template-rights-unknown'});}
  for(const b of q.boxes??[]){const global=translate(q,b);if(!validRect(global)||!addedOverlap(global,candidate,source))continue;
   if(q===t&&same(global,originalBox))continue;collisionBoxes.push({tileKey:q.key,geometry:poly(global),class:'existing-collision-box'});}
 }
 return {neighbors,collisionBoxes};
}
// Actual road/ground sampling for any candidate rectangular component;
// source footprint is subtracted. Counts are samples, not measured area.
export function sampleCandidateAddedRectangle(map,t,lot,candidate,{sampleStep=12}={}){
 if(!validRect(candidate)||!Number.isFinite(sampleStep)||sampleStep<4||sampleStep>12||!t?.lots?.includes(lot))throw Error('invalid geometry sample');
 const source=ground(t,lot),districts=new Set,[x,y,w,h]=candidate;
 let roadSamples=0,sidewalkSamples=0,nonDrySamples=0,unknownGroundSamples=0,testedSamples=0,exampleRoad=null;
 const nx=Math.max(1,Math.ceil(w/sampleStep)),ny=Math.max(1,Math.ceil(h/sampleStep));if(nx*ny>100000)throw Error('candidate road grid too large');
 for(let a=0;a<=nx;a++)for(let b=0;b<=ny;b++){const p=[x+w*a/nx,y+h*b/ny];if(pointIn(p,source))continue;testedSamples++;const q=map.at(...p);if(!q){unknownGroundSamples++;continue;}
  const district=districtAtKm(project(...p));if(district)districts.add(district);else unknownGroundSamples++;
  const road=onRoad(q,...p)||pedestrianRoadPlace(q,...p)!==null;if(road){roadSamples++;exampleRoad??=p;}
  const surface=driveSurface(q,...p);if(surface==='sidewalk')sidewalkSamples++;
  if(q.network?.tunnel||driveWater(q,...p)||blocker('street',...p,map)==='water')nonDrySamples++;
 }
 return {roadSamples,sidewalkSamples,nonDrySamples,unknownGroundSamples,testedSamples,sampleStep,exampleRoad,dependencyDistrictIds:[...districts].sort()};
}
// Ground envelope original rectangular review. Existing behavior unchanged.
export function inspectAnchoredEnvelope(map,t,lot,candidate,{sampleStep=12}={}){
 if(!validRect(candidate)||!Number.isFinite(sampleStep)||sampleStep<4||sampleStep>12||!t?.lots?.includes(lot))throw Error('invalid geometry sample');
 const source=ground(t,lot),door=t.stops?.[lot.plotId]?.slice(0,2);
 if(!validRect(source)||!door?.every(Number.isFinite)||!contains(source,candidate))throw Error('candidate loses original footprint');
 const doorAccess=witnessDoor(map,t,lot),{neighbors,collisionBoxes}=inspectCandidateNeighborGeometry(map,t,lot,candidate),sample=sampleCandidateAddedRectangle(map,t,lot,candidate,{sampleStep});
 const {roadSamples,sidewalkSamples,nonDrySamples,unknownGroundSamples,testedSamples,exampleRoad}=sample,districts=new Set(sample.dependencyDistrictIds);
 const originalDistrict=districtAtKm(project(...door));if(originalDistrict)districts.add(originalDistrict);
 const withinOriginalGroundEnvelope=contains(candidate,source)&&contains(source,candidate),withinOriginalTileEnvelope=contains(candidate,boundsOf(t)),doorOuterPointPreserved=!pointIn(door,candidate);
 const geometryConflicts=neighbors.filter(n=>n.class!=='unbuilt-template-rights-unknown').length>0||collisionBoxes.length>0||roadSamples>0||sidewalkSamples>0||nonDrySamples>0||!doorOuterPointPreserved;
 return {sourceGeometry:poly(source),candidateGeometry:poly(candidate),sourceRect:source,candidateRect:candidate,originalDoorId:lot.plotId,originalDoorPoint:door,facing:lot.facing,originalDistrict,
  originalDoorAccessPoint:doorAccess?.point??null,originalDoorAccessVerified:!!doorAccess,doorOuterPointPreserved,withinOriginalGroundEnvelope,withinOriginalTileEnvelope,neighbors,collisionBoxes,roadSamples,sidewalkSamples,nonDrySamples,unknownGroundSamples,testedSamples,sampleStep,exampleRoad,
  dependencyDistrictIds:[...districts].sort(),geometryConflicts,geometryStatus:geometryConflicts?'observed-geometric-conflict':!withinOriginalTileEnvelope||unknownGroundSamples||!doorAccess?'boundary-or-access-needs-review':'sampled-no-conflict-not-proof',cadastralBoundaryVerified:false,completeRoadGeometryVerified:false,actualLandRights:null,mayActivate:false};
}
// Translate each exact validated local floor polygon to the pinned world
// frame. Same-facing outer wall preserved; landing is NOT an outdoor entry.
export function projectCandidateFloorWorld(expansion,envelope,facing){
 const [x,y,w,h]=envelope,a=expansion.width,b=expansion.depth;
 const origin=[facing==='E'?x+w-a:facing==='W'?x:x+(w-a)/2,facing==='S'?y+h-b:facing==='N'?y:y+(h-b)/2];
 const point=p=>[origin[0]+p[0],origin[1]+p[1]],rect=r=>[origin[0]+r[0],origin[1]+r[1],r[2],r[3]];
 return {origin,outline:poly([origin[0],origin[1],a,b]),parts:expansion.parts.map(p=>({kind:p.kind,homeId:p.homeId??null,geometry:poly(rect(p.rect)),door:p.door?point(p.door):null,hallDoor:p.hallDoor?point(p.hallDoor):null})),
  candidateLanding:point(expansion.verticalAccess.landing),actualEntryVerified:false,verticalRouteVerified:false};
}
export function reviewResidentialExpansionPlacement(map,review,floor,options={}){
 const plan=planVerifiedResidentialFloor(map,review,floor,options);
 return reviewCandidateEnvelope(map,review,floor,plan.expansion,options);
}
// Reuse anchored world inspection for another already validated candidate
// geometry. This adapter is read-only, not a geometry or rights issuer.
// Ephemeral per-building memo for one synchronous pinned candidate survey.
// The source map is never mutated during this scan; no cross-map or live
// owner reuse is allowed. Keep ground/road samples once for repeated floors.
const envelopeMemos=new WeakMap(),freezeEnvelopeMemo=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freezeEnvelopeMemo(v);Object.freeze(x);}return x;};
export function createCandidateEnvelopeReviewMemo(map){
 const memo=Object.freeze({scope:'synchronous-candidate-envelope-review-memo'});envelopeMemos.set(memo,{map,building:null,entries:new Map(),road:null,boundaryLocator:null,localDoorAccess:null});return memo;
}
export function reviewCandidateEnvelope(map,review,floor,expansion,options={}){
 const f=find(map,review.door),r=review.floors.find(f=>f.floor===floor),keys=r?.legacyRoomKeys;
 if(!f||!keys||!expansion?.mappingComplete||!same(expansion.representedRoomKeys,keys)||expansion.mayActivate!==false||expansion.physicalMapVerified!==false)
  return {door:review.door,floor,status:'no-exact-key-expansion-candidate',actualLandRights:null,mayActivate:false};
 const actual=reviewResidentialLot(f.lot)?.floors.find(f=>f.floor===floor);
 if(!actual||!same(actual.legacyRoomKeys,keys)||actual.rectangleM2!==r.rectangleM2)return {door:review.door,floor,status:'stale-source-floor-review',actualLandRights:null,mayActivate:false};
 const {t,lot}=f,source=ground(t,lot),envelope=anchorExpansionEnvelope(source,lot.facing,expansion.width,expansion.depth,options.lateralBalance??.5);
 if(!envelope)return {door:review.door,floor,status:'unverified-anchor',actualLandRights:null,mayActivate:false};
 const m=envelopeMemos.get(options.envelopeMemo),memo=m?.map===map?m:null;
 if(memo&&(memo.building!==lot.plotId||memo.boundaryLocator!==options.boundaryLocator||memo.localDoorAccess!==options.localDoorAccess)){memo.building=lot.plotId;memo.boundaryLocator=options.boundaryLocator;memo.localDoorAccess=options.localDoorAccess;memo.entries.clear();memo.road=null;}
 const memoKey=JSON.stringify([source,envelope,lot.facing,t.stops[lot.plotId]?.slice(0,2),options.sampleStep??12]);
 let cached=memo?.entries.get(memoKey);
 if(!cached){
  const result=inspectAnchoredEnvelope(map,t,lot,envelope,options);
  const administrativeBoundary=typeof options.boundaryLocator?.checkRectangle==='function'?options.boundaryLocator.checkRectangle({rectangle:envelope,declaredDistricts:result.dependencyDistrictIds}):null;
  cached={result,administrativeBoundary};if(memo){freezeEnvelopeMemo(cached);memo.entries.set(memoKey,cached);}
 }
 const {result,administrativeBoundary}=cached;
 const originalRoadEdge=typeof options.localDoorAccess==='function'?(memo?(memo.road??=freezeEnvelopeMemo(options.localDoorAccess(map,t,lot.plotId))):options.localDoorAccess(map,t,lot.plotId)):null;
 const world=projectCandidateFloorWorld(expansion,envelope,lot.facing),candidateFloorDigest=hash([review.door,floor,keys,world]);
 return {door:review.door,floor,oldKeys:keys,candidateFloorDimensions:[expansion.width,expansion.depth],floorWorld:world,candidateFloorDigest,
  ...result,administrativeBoundary,originalRoadEdge,crossDistrictOrBoundaryReviewRequired:administrativeBoundary?administrativeBoundary.strictContainmentVerified!==true:true,status:'await-owner-land-and-network-review',actualAvailable:null};
}
// Delegate exact approved-parcel coverage and revision-pinned owner receipt
// validation to D's shared contract. This adapter never creates owner receipts,
// bypasses an observed source conflict, or treats a callback as a write grant.
export function pinResidentialPlacementForOwner(placement,frame,pinExpansionRequest){
 if(!placement?.candidateRect||!placement.originalDistrict||typeof pinExpansionRequest!=='function'||!frame?.mapRevision||!frame.rightsRevision||!frame.roadRevision)return null;
 return pinExpansionRequest({buildingId:placement.door,originalDoorId:placement.originalDoorId,districtId:placement.originalDistrict,face:placement.facing,
  originalMarkerWorld:placement.originalDoorPoint,originalRectWorld:placement.sourceRect,proposedRectWorld:placement.candidateRect,
  candidateFloorDigest:placement.candidateFloorDigest,mapRevision:frame.mapRevision,rightsRevision:frame.rightsRevision,roadRevision:frame.roadRevision});
}
export async function reviewResidentialOwnerPlacement(placement,frame,{pinExpansionRequest,reviewExpansionPlacement,readParcelRights,readRoadAndGeometry}={}){
 const blocked=reason=>({status:'blocked',reason,placement:null,constructionEligible:false,formalWriteAuthorized:false});
 if(placement?.geometryConflicts)return blocked('observed-original-map-conflict');
 const request=pinResidentialPlacementForOwner(placement,frame,pinExpansionRequest);
 if(!request||typeof reviewExpansionPlacement!=='function')return blocked('shared-owner-review-unavailable');
 return reviewExpansionPlacement(request,{readParcelRights,readRoadAndGeometry});
}
export function surveyExpansionPlacements(map,regions,records,options={}){
 const districts=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,{district:r.id,buildings:0,examinedBudgetFloors:0,placedCandidates:0,withinOriginalGroundEnvelope:0,withinOriginalTileEnvelope:0,observedConflict:0,sampledNoConflict:0,unknown:0,notPlaced:0,rightsUnknown:0}]));
 const seen=new Set(),witnesses={};
 for(const {review,district} of records){
  if(seen.has(review.door))throw Error('duplicate source building');seen.add(review.door);
  const d=districts.get(district);if(!d)continue;
  d.buildings++;
  for(const f of planResidentialRetrofit(review,options).floors){
   if(f.status!=='area-budget-fits-needs-layout-and-access')continue;
   d.examinedBudgetFloors++;
   const p=reviewResidentialExpansionPlacement(map,review,f.floor,options);
   if(!p.candidateRect){d.notPlaced++;continue;}
   d.placedCandidates++;d.rightsUnknown++;if(p.withinOriginalGroundEnvelope)d.withinOriginalGroundEnvelope++;if(p.withinOriginalTileEnvelope)d.withinOriginalTileEnvelope++;
   if(p.geometryConflicts)d.observedConflict++;else if(p.geometryStatus==='sampled-no-conflict-not-proof')d.sampledNoConflict++;else d.unknown++;
   witnesses[p.geometryStatus]??=p;
  }
 }
 return {districts:[...districts.values()],witnesses,mayActivate:false,actualAvailability:null};
}
