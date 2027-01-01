// C45 required-space rectilinear alternative for actual C44 near-finalists.
// Original C local conflicts are preserved and rechecked; no suppressed
// collision, reduced room net reference, or automatic placement.
import {createHash} from 'node:crypto';
import {blockCoords} from '../../site/city2d-grid.js';
import {driveSurface} from '../../site/city2d-drive-ground.js';import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';import {width,originY} from '../../site/city2d-region.js';
import {createClearFourAddressSourceFloorAlternatives} from './xl-map-02-c-clear-four-address.mjs';
import {requiredSpaceRectilinearUnion} from './xl-map-02-c-deficient-alternatives.mjs';
import {anchorExpansionEnvelope,projectCandidateFloorWorld,inspectAnchoredEnvelope,inspectCandidateNeighborGeometry,sampleCandidateAddedRectangle} from './xl-map-02-c-placement.mjs';
import {auditLegacyCompactCandidateFloor} from './xl-map-02-c-legacy-candidate-clear-audit.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const auth={candidateOnly:true,actualAvailable:null,actualLandRights:null,actualUsableM2:null,actualExternalRoadClearance:null,actualStructureVerified:null,actualFireEgressVerified:null,formalWriteAuthorized:false,mayActivate:false};
const pointIn=(p,[x,y,w,h])=>p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h;
const uniq=(rows,key)=>[...new Map(rows.map(r=>[key(r),r])).values()];
const groundClass=g=>g?.status==='observed-original-road-ground-conflict'?'observed-conflict':g?.scope==='finite-original-component-road-ground-screen-v1'&&g.status==='no-conflict-in-bounded-ground-samples'&&g.limited===false&&g.unknown===0&&g.road===0&&g.footway===0&&g.water===0&&g.tested>0?'finite-no-observed':'unknown';
const hullClass=h=>h?.status==='observed-original-physical-hull-conflict'||h?.status==='observed-hypothetical-margin-hull-conflict'?'observed-conflict':h?.status==='no-hull-conflict-in-bounded-original-poses'&&h.validOriginalPoseCount>0&&h.lostPhysicalCount===0&&h.lostHypotheticalMarginCount===0?'finite-no-observed':'unknown';
function locate(map,id){const m=/^road-(0|[1-9]\d*)$/.exec(id??''),n=m&&Number(m[1]);if(!Number.isSafeInteger(n))return null;const c=blockCoords(Math.floor(n/4));if(!c)return null;const t=map.at(c.i*width+420,originY(c.j)+220),lot=t?.lots?.find(l=>l.plotId===id);return lot?{t,lot}:null;}
// Re-evaluate the exact same original C 12wu grid positions for
// sidewalk witnesses, then ask B's original ground predicate at those
// coordinates. Never infer one owner's observation subsumes the other.
function sidewalkWitnesses(map,source,components,readIndependentGroundAt){
 const points=[];for(const r of components){const [x,y,w,h]=r,nx=Math.max(1,Math.ceil(w/12)),ny=Math.max(1,Math.ceil(h/12));for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
  const p=[x+w*i/nx,y+h*j/ny];if(pointIn(p,source))continue;const tile=map.at(...p);if(!tile||driveSurface(tile,...p)!=='sidewalk')continue;
  const independent=readIndependentGroundAt(tile,p);points.push({point:p,tileKey:tile.key,component:r,sourceDriveSurface:'sidewalk',sourceRoad:onRoad(tile,...p),sourcePedestrianPlace:pedestrianRoadPlace(tile,...p),independentRoad:independent?.road??null,independentWater:independent?.water??null,independentFootway:independent?.footway??null});
 }}return points;
}
function localComponents(map,t,lot,components,marker,source,readIndependentGroundAt){
 const samples=components.map(r=>sampleCandidateAddedRectangle(map,t,lot,r,{sampleStep:12})),checks=components.map(r=>inspectCandidateNeighborGeometry(map,t,lot,r)),neighbors=uniq(checks.flatMap(x=>x.neighbors),x=>x.door),collisionBoxes=uniq(checks.flatMap(x=>x.collisionBoxes),x=>JSON.stringify([x.tileKey,x.geometry]));
 const totals={roadSamples:0,sidewalkSamples:0,nonDrySamples:0,unknownGroundSamples:0,testedSamples:0};for(const s of samples)for(const k of Object.keys(totals))totals[k]+=s[k];
 const doorCovered=components.some(r=>pointIn(marker,r)),observedConflict=doorCovered||neighbors.some(n=>n.class!=='unbuilt-template-rights-unknown')||collisionBoxes.length>0||totals.roadSamples>0||totals.sidewalkSamples>0||totals.nonDrySamples>0;
 const sidewalk=sidewalkWitnesses(map,source,components,readIndependentGroundAt);if(sidewalk.length!==totals.sidewalkSamples)throw Error('original C sidewalk grid replay mismatch');
 return {neighbors,collisionBoxes,doorCovered,observedConflict,...totals,sidewalkWitnesses:sidewalk,dependencyDistrictIds:uniq(samples.flatMap(s=>s.dependencyDistrictIds),x=>x).sort()};
}
export function reviewClearFourAddressRectilinearFinalist(map,group,sourceReview,districtId,externalPlan,externalDistrict,{verifyExternalDistrict,measurePolygon,componentTopology,localDoorAccess,screenRoadGround,screenBusHull,readIndependentGroundAt,sourcePins}={}){
 if(typeof verifyExternalDistrict!=='function'||!verifyExternalDistrict(externalDistrict,externalPlan)||externalPlan?.districtId!==districtId||typeof measurePolygon!=='function'||typeof componentTopology?.checkComponents!=='function'||typeof localDoorAccess!=='function'||typeof screenRoadGround!=='function'||typeof screenBusHull!=='function'||typeof readIndependentGroundAt!=='function'||!['sourceRevision','c44OwnerCommit','topologyOwnerCommit','bGroundOwnerCommit','bHullOwnerCommit'].every(k=>sha(sourcePins?.[k])))throw Error('exact C44 near-finalist and A/B owners required');
 if(externalPlan.pin.sourceRevision!==sourcePins.sourceRevision||externalPlan.pin.bGroundOwnerCommit!==sourcePins.bGroundOwnerCommit||externalPlan.pin.bHullOwnerCommit!==sourcePins.bHullOwnerCommit)throw Error('old exact external pins changed');
 if(!group||group.door!==sourceReview?.door||group.status!=='consistent-envelope-and-core-reservation-only'||group.floors.length!==sourceReview.floors.length)throw Error('exact all-dwelling-floor old source required');
 const {t,lot}=locate(map,group.door)??{};if(!t||!lot)throw Error('original source building missing');
 const source=group.sourceRect,marker=group.originalDoorPoint,old=externalDistrict.results.filter(r=>r.buildingId===group.door&&r.groundClassification==='finite-no-observed'&&r.hullClassification==='finite-no-observed'&&r.localObservedConflict);
 if(!old.length)throw Error('source not a C44 finite B near-finalist');
 const bases=old.map(r=>{const p=externalPlan.alternatives.find(a=>a.alternativeId===r.alternativeId);if(!p||!eq(p.originalRect,source)||!eq(p.originalDoor,marker))throw Error('old rectangle source mismatch');const local=inspectAnchoredEnvelope(map,t,lot,p.candidateRect,{sampleStep:12});
  if(local.geometryConflicts!==r.localObservedConflict||local.neighbors.length!==r.localNeighborCount||local.collisionBoxes.length!==r.localCollisionBoxCount||local.sidewalkSamples!==r.localSidewalkSamples||local.roadSamples!==r.localRoadSamples)throw Error('historical local observations changed');
  const sidewalk=sidewalkWitnesses(map,source,[p.candidateRect],readIndependentGroundAt);if(sidewalk.length!==local.sidewalkSamples)throw Error('historical C sidewalk grid replay mismatch');
  return {sourceAlternativeId:p.alternativeId,rotation:p.rotation,balance:p.lateralBalance,rect:p.candidateRect,local:{neighbors:local.neighbors,collisionBoxes:local.collisionBoxes,roadSamples:local.roadSamples,sidewalkSamples:local.sidewalkSamples,sidewalkWitnesses:sidewalk,nonDrySamples:local.nonDrySamples,unknownGroundSamples:local.unknownGroundSamples,observedConflict:local.geometryConflicts},oldBResultDigest:r.resultDigest};
 });
 const floors=group.floors.map(f=>({floor:f.floor,oldKeys:f.oldKeys,options:createClearFourAddressSourceFloorAlternatives(map,sourceReview,f.floor,{measurePolygon})}));if(floors.some(f=>f.options.length!==2))throw Error('new clear template unavailable');
 const access=localDoorAccess(map,t,group.door),alternatives=[];
 for(const rotate of [false,true])for(const balance of [0,.125,.25,.375,.5,.625,.75,.875,1]){
  const projected=floors.map(f=>{
   const p=f.options.find(o=>o.rotate===rotate);if(!p||!eq(p.representedRoomKeys,f.oldKeys))return null;
   const envelope=anchorExpansionEnvelope(source,group.facing,p.width,p.depth,balance),world=projectCandidateFloorWorld(p,envelope,group.facing),union=requiredSpaceRectilinearUnion(source,envelope,p,world);
   const audit=auditLegacyCompactCandidateFloor({oldKeys:f.oldKeys,sourceCandidateBedPlaces:4,worldGeometry:world,observedGeometricConflict:false,actualAvailable:null,mayActivate:false},measurePolygon);
   if(!union||!union.requiredSpacesRetained||!union.sourceFootprintRetained||audit.counts.qualifiedRooms!==4||p.candidateFixturePaths.length!==4)return null;
   return {floor:f.floor,plan:p,world,union,envelope,oldKeys:f.oldKeys};
  });
  if(projected.some(f=>!f))continue;const first=projected[0],u=first.union;
  if(projected.some(f=>!eq(f.union.rectangles,u.rectangles)||!eq(f.envelope,first.envelope)||!eq(f.world.parts.find(p=>p.kind==='candidate-vertical-core')?.geometry,first.world.parts.find(p=>p.kind==='candidate-vertical-core')?.geometry))||u.unionM2>=u.bboxM2-1e-7)continue;
  const topology=componentTopology.checkComponents({components:u.rectangles.map((rectangle,i)=>({componentId:group.door+':c45:'+i,sourceObjectId:group.door,rectangle,declaredDistricts:[districtId]})),declaredDistricts:[districtId],originalEntrance:marker,candidateEntrance:marker,originalFootprint:source,entrancePolicy:'outside-components'});
  const local=localComponents(map,t,lot,u.rectangles,marker,source,readIndependentGroundAt),q={buildingId:group.door,originalRect:source,originalMarker:marker,components:u.rectangles},ground=screenRoadGround(map,q),roadClass=groundClass(ground),hull=roadClass==='finite-no-observed'?screenBusHull(map,q):null,busClass=hull?hullClass(hull):'not-screened';
  const topologyVerified=topology?.candidateTopologyVerified===true&&topology.originalFootprintPreserved===true&&topology.originalDoorPreserved===true&&topology.formalTopologyVerified===false,combinedFiniteNoObserved=topologyVerified&&!local.observedConflict&&local.unknownGroundSamples===0&&!local.doorCovered&&access?.status==='local-road-edge'&&roadClass==='finite-no-observed'&&busClass==='finite-no-observed';
  const mappingDigest=hash(projected.map(f=>({floor:f.floor,oldKeys:f.oldKeys,world:f.world}))),candidateCoreWorld=first.world.parts.find(p=>p.kind==='candidate-vertical-core').geometry;
  const value={scope:'new-clear-reference-rectilinear-alternative-v1',buildingId:group.door,districtId,sourcePins,sourceC44NearFinalistIds:bases.map(b=>b.sourceAlternativeId),rotation:rotate,balance,sourceRect:source,originalDoor:marker,envelope:first.envelope,components:u.rectangles,componentAreaM2:u.unionM2,bboxM2:u.bboxM2,savedUnclassifiedAreaM2:u.bboxM2-u.unionM2,requiredSpacesRetainedEveryFloor:true,originalFootprintRetained:true,commonCoreWorld:candidateCoreWorld,originalReferenceFloors:floors.length,originalReferenceRooms:floors.length*4,referenceRoomClearM2:first.plan.candidatePrivateClearM2,privateMappingDigest:mappingDigest,topology,local,originalRoadEdge:access?.status??null,ground,groundClassification:roadClass,hull,hullClassification:busClass,combinedFiniteNoObserved,ownerApprovalRequired:true,...auth};
  alternatives.push({...value,alternativeDigest:hash(value)});
 }
 const unique=uniq(alternatives,a=>hash([a.components,a.commonCoreWorld]));
 const value={scope:'new-clear-reference-rectilinear-finalist-review-v1',buildingId:group.door,districtId,sourcePins,bases,alternatives:unique,externalReviewStatus:'unplaced-alternatives',...auth};return {...value,reviewDigest:hash(value)};
}
