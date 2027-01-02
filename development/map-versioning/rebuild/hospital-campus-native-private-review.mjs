// Private source-only distributed hospital identity/geometry contract.
// Not imported by the game. Does not register rooms, grant access, or activate a campus.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {serviceFloor,serviceShell,institutionalEnvelopeVersion} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {measureServiceRoomAccess} from '../../../site/city2d-rebuild-floor.js';
import {requirePin,requireId,sameRevision,routeMetres} from '../../../site/city2d-map-contract.js';
import {readArtifact} from './artifact.mjs';
const SHA='6e68426a89d4d886a23fb1bdc8c061e3991c04c0e5daac09188843714f0367c5';
const hash=b=>createHash('sha256').update(b).digest('hex');
const canon=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
const digest=x=>hash(canon(x)),id=x=>{try{return requireId(x)===x&&!x.startsWith('xl-cand-')}catch{return false}};
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-6;
const key=(b,f,r)=>JSON.stringify([b,f,r]);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const has=(r,p)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
const clone=x=>structuredClone(x),freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const refuse=reason=>freeze({scope:'hospital-campus-private-review-v1',status:'blocked',reason,actualLandRights:null,actualAccess:null,actualOperatingCapacity:null,actualMedicalOperation:null,authorizesWrite:false,authorizesAccess:false,mayActivate:false});
const measures=['grossM2','usableM2','freeM2','walkableM2'];
const facing={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
const inside=(a,b)=>has(b,[a[0],a[1]])&&has(b,[a[0]+a[2],a[1]+a[3]]);
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
// Pure native room enclosure predicate. The existing v1 service floor uses
// a wall-band door midpoint 2 world units beyond the open room rectangle.
// A point merely in the corridor, or a common-area exemption, is not a room.
function roomDoorBoundary(r){
 if(!r||!rect(r.rect)||!point(r.door)||!point(r.point)||!has(r.rect,r.point))return null;
 const [x,y,w,h]=r.rect,[u,v]=r.door,radius=8,candidates=[
  {normal:0,edge:x,tangent:v,along:[y,y+h],sign:1},
  {normal:0,edge:x+w,tangent:v,along:[y,y+h],sign:-1},
  {normal:1,edge:y,tangent:u,along:[x,x+w],sign:1},
  {normal:1,edge:y+h,tangent:u,along:[x,x+w],sign:-1}
 ].filter(d=>Math.abs(r.door[d.normal]-d.edge)<=4&&d.tangent>d.along[0]+radius&&d.tangent<d.along[1]-radius);
 if(candidates.length!==1)return null;return candidates[0];
}
export function inspectNativeHospitalFloorRoomEnclosures(spec,plan){
 if(!plan||!Array.isArray(plan.rooms)||!Array.isArray(plan.walls)||!Array.isArray(plan.fixtures))return 'native-floor-room-shape';
 if(plan.rooms.some(r=>r.common!==undefined&&r.common!==false))return 'native-common-room-unsupported';
 if(plan.rooms.some(r=>!rect(r.rect)))return 'native-room-rectangle';
 if(plan.rooms.some((r,i)=>plan.rooms.slice(i+1).some(q=>overlap(r.rect,q.rect))))return 'native-room-overlap';
 for(const r of plan.rooms){
  const side=roomDoorBoundary(r);if(!side)return 'native-room-door-boundary';
  const n=side.normal,t=1-n,normalValue=r.door[n],tangentValue=r.door[t],radius=8;
  // Both actual bounding wall segments must exist alongside the aperture.
  // The open segment must pass between them, not just terminate in a corridor.
  const adjacent=plan.walls.filter(w=>rect(w)&&normalValue>=w[n]&&normalValue<=w[n]+w[n+2]&&w[t]<side.along[1]&&w[t]+w[t+2]>side.along[0]);
  const before=adjacent.filter(w=>w[t]+w[t+2]<=tangentValue).map(w=>w[t]+w[t+2]),after=adjacent.filter(w=>w[t]>=tangentValue).map(w=>w[t]);
  if(!before.length||!after.length||tangentValue-Math.max(...before)<=radius||Math.min(...after)-tangentValue<=radius)return 'native-room-door-opening';
  const inside=r.door.slice(),outside=r.door.slice();inside[n]=side.edge+side.sign*(radius+1);outside[n]=side.edge-side.sign*(radius+5);
  if(!has(r.rect,inside)||!floorClear(spec,plan,outside,inside)||!floorClear(spec,plan,inside,outside))return 'native-room-door-not-clear';
 }
 return null;
}
function physicalRoom(room,plan){
 if(!room||!id(room.id)||!id(room.kind)||room.common===true||!roomDoorBoundary(room))throw Error('invalid physical room');
 const fixtures=plan.fixtures.filter(f=>f.room===room.id);
 if(fixtures.some(f=>!rect(f.rect)||!has(room.rect,[f.rect[0],f.rect[1]])||!has(room.rect,[f.rect[0]+f.rect[2],f.rect[1]+f.rect[3]])))throw Error('room fixture containment');
 const designBeds=fixtures.filter(f=>f.kind==='patient-bed').length,designWorkstations=fixtures.filter(f=>f.kind==='workstation').length;
 if(room.kind==='ward'&&room.capacity!==designBeds||room.kind!=='ward'&&designBeds>0)throw Error('room beds inconsistent');
 return {roomId:room.id,kind:room.kind,rect:room.rect,door:room.door,areaM2:room.rect[2]*room.rect[3]/576,designBeds,designWorkstations};
}
export function openOriginalHospitalRequirements({parentRoot,programmeProofBytes}={}){
 if(hash(programmeProofBytes)!==SHA)throw Error('original exact programme evidence differs');
 const proof=JSON.parse(programmeProofBytes),artifact=readArtifact(parentRoot),districts=new Map(),profiles=new Map();
 if(!same(artifact.pin,proof.parentPin)||proof.targetCount!==31||proof.profileCount!==6||proof.designBeds!==4032||proof.designWorkstations!==777||proof.mayActivate!==false)throw Error('original scope differs');
 function readOriginal(sourceId){
  const row=proof.rows.find(r=>r.originalBuildingID===sourceId);if(!row)return null;
  let d=districts.get(row.district);if(!d){d=openDistrict(artifact.district(row.district));districts.set(row.district,d);}
  const lot=d.locate(sourceId),p=proof.profiles.find(q=>q.levels===row.originalLevels);
  if(!lot||!p||lot.spec.type!=='hospital-outpatient-and-ward'||!same(lot.point,row.originalDoor)||!same(lot.threshold,row.originalThreshold)||lot.spec.beds!==row.designBeds||lot.spec.workstations!==row.designWorkstations)throw Error('native old hospital scope differs');
  let cached=profiles.get(row.originalLevels);if(!cached){
   const spec=lot.spec,target=serviceShell(spec.type,{use:spec.use,levels:spec.levels,programLevels:spec.programLevels,institutionalEnvelope:institutionalEnvelopeVersion}),rooms=[],m=[{},{}];
   for(let level=1;level<=spec.levels;level++){
    const a=serviceFloor(spec,level),b=serviceFloor(target,level),reach=new Map(measureServiceRoomAccess(spec,level).map(r=>[r.id,r.reachable]));
    if(a.rooms.length!==b.rooms.length)throw Error('changed original native programme');
    for(const [i,s,f] of [[0,spec,a],[1,target,b]]){const x=measureFloor(s,f);for(const k of measures)m[i][k]=(m[i][k]??0)+x[k]}
    for(let i=0;i<a.rooms.length;i++){
     const x=physicalRoom(a.rooms[i],a),y=physicalRoom(b.rooms[i],b),ref=p.roomPairs.find(q=>q.id===x.roomId);
     if(!ref||x.roomId!==y.roomId||x.kind!==y.kind||x.kind!==ref.kind||!close(x.areaM2,ref.oldM2)||!close(y.areaM2,ref.targetM2)||x.designBeds!==y.designBeds||x.designBeds!==ref.beds||x.designWorkstations!==y.designWorkstations)throw Error('native source room changed');
     rooms.push({logicalRoomId:x.roomId,sourceLevel:level,kind:x.kind,originalPhysical:x,targetAreaM2:y.areaM2,designBeds:x.designBeds,designWorkstations:x.designWorkstations,originalNativeRoomRouteReachable:reach.get(x.roomId)===true});
    }
   }
   if(rooms.length!==p.roomCount||new Set(rooms.map(r=>r.logicalRoomId)).size!==rooms.length||rooms.reduce((n,r)=>n+r.designBeds,0)!==row.designBeds||rooms.reduce((n,r)=>n+r.designWorkstations,0)!==row.designWorkstations||measures.some(k=>!close(m[0][k],p.original[k])||!close(m[1][k],p.target[k])))throw Error('source room/measurement conservation failed');
   cached=freeze({spec:clone(spec),rooms,original:m[0],target:m[1]});profiles.set(row.originalLevels,cached);
  }
  if(!same(cached.spec,lot.spec))throw Error('original same-profile spec changed');
  const core={scope:'unplaced-hospital-campus-requirements-v1',sourcePin:clone(artifact.pin),programmeProofSHA:SHA,sourceHospitalID:sourceId,district:row.district,originalDoor:lot.point,originalThreshold:lot.threshold,originalFacing:lot.facing,originalRect:lot.rect,originalParcel:lot.parcel,originalParking:lot.bays,originalSpec:cached.spec,rooms:cached.rooms,original:cached.original,target:cached.target,designBeds:row.designBeds,designWorkstations:row.designWorkstations,actualLandRights:null,actualAccess:null,actualOperatingCapacity:null,mayActivate:false,authorizesWrite:false};
  return freeze({...core,requirementsDigest:digest(core)});
 }
 return Object.freeze({readOriginal,sourceIds:freeze(proof.rows.map(r=>r.originalBuildingID))});
}
// No authority is inferred here. Candidate IDs cannot become native identities.
// Composite physical room key is [physical building, native floor, native room].
export function inspectHospitalCampusMapping(requirements,proposal){
 try{
  const {requirementsDigest,...core}=requirements??{};if(digest(core)!==requirementsDigest||core.scope!=='unplaced-hospital-campus-requirements-v1')return refuse('original-requirements-unverified');
  const p=clone(proposal);if(p?.sourceHospitalID!==core.sourceHospitalID||p.requirementsDigest!==requirementsDigest||!same(p.sourcePin,core.sourcePin))return refuse('source-scope-mismatch');
  requirePin(p.targetPin);
  // The currently signed old map is neither new annex evidence nor a new revision.
  if(sameRevision(p.targetPin,core.sourcePin)||p.targetPin.revision===core.sourcePin.revision||p.targetPin.manifestDigest===core.sourcePin.manifestDigest)return refuse('target-revision-is-original');
  if(!Array.isArray(p.buildingIDs)||p.buildingIDs.length<2||p.buildingIDs.length>16||new Set(p.buildingIDs).size!==p.buildingIDs.length||!p.buildingIDs.includes(core.sourceHospitalID)||!p.buildingIDs.every(id))return refuse('invalid-or-duplicate-native-building');
  if(p.buildingIDs.some(b=>b!==core.sourceHospitalID&&!/^xlb-/.test(b)))return refuse('candidate-building-is-not-native');
  if(!Array.isArray(p.aliases)||p.aliases.length!==core.rooms.length)return refuse('incomplete-room-assignment');
  const originals=new Map(core.rooms.map(r=>[r.logicalRoomId,r])),seenLogical=new Set(),seenPhysical=new Set();
  for(const a of p.aliases){
   const r=originals.get(a?.logicalRoomId);if(!r||seenLogical.has(a.logicalRoomId))return refuse('duplicate-or-unknown-logical-room');
   if(!p.buildingIDs.includes(a.physicalBuildingID)||!Number.isSafeInteger(a.physicalFloor)||a.physicalFloor<1||a.physicalFloor>99||!id(a.physicalRoomID))return refuse('invalid-native-physical-room');
   const k=key(a.physicalBuildingID,a.physicalFloor,a.physicalRoomID);
   if(seenPhysical.has(k))return refuse('duplicate-physical-room');
   seenLogical.add(a.logicalRoomId);seenPhysical.add(k);
  }
  // Retiring a relocated original room is an explicit owner decision, not a
  // deleted room, changed login or a silently duplicated bed/workstation.
  if(p.buildingIDs.some(b=>b!==core.sourceHospitalID&&!p.aliases.some(a=>a.physicalBuildingID===b)))return refuse('unassigned-annex-building');
  const oldRelocated=p.aliases.filter(a=>{const r=originals.get(a.logicalRoomId);return a.physicalBuildingID!==core.sourceHospitalID||a.physicalFloor!==r.sourceLevel||a.physicalRoomID!==r.logicalRoomId}).map(a=>a.logicalRoomId).sort();
  if(!Array.isArray(p.retiredOriginalLogicalRooms)||!same([...p.retiredOriginalLogicalRooms].sort(),oldRelocated))return refuse('original-room-disposition-incomplete');
  return freeze({scope:'hospital-campus-mapping-shape-review-only-v1',proposal:freeze(p),proposalDigest:digest(p),retiredOriginalLogicalRooms:oldRelocated,physicalGeometryVerified:false,ownerAuthorizationVerified:false,actualOperatingCapacity:null,actualLandRights:null,authorizesAccess:false,authorizesWrite:false,mayActivate:false});
 }catch{return refuse('malformed-mapping')}
}
// No native access grant. Reuse the exact room criterion in static checks and
// the private whole-campus review. A remote room cannot enlarge the old one
// by area aggregation; it must itself be the complete mapped enclosure.
export function inspectOriginalRoomRequirement(original,physical){
 if(!original||!physical||physical.kind!==original.kind)return 'native-room-function-mismatch';
 if(!close(physical.designBeds,original.designBeds)||!close(physical.designWorkstations,original.designWorkstations))return 'native-room-design-capacity-mismatch';
 if(!Number.isFinite(physical.areaM2)||physical.areaM2+1e-6<original.targetAreaM2)return 'native-room-area-below-target';
 return null; // geometry requirement only, no identity or rights result.
}
// Pure geometry/preflight only: it cannot authorize, sign or validate an owner.
// Suitable for static review of actual source and malformed proposed data.
export function inspectHospitalCampusPhysical(requirements,proposal,e){
 try{
  const shape=inspectHospitalCampusMapping(requirements,proposal);
  if(!shape.proposal)return shape;
  const sourceHospitalID=requirements.sourceHospitalID;
   const p=shape.proposal,building=new Map(),physical=new Map(),source=new Map(requirements.rooms.map(r=>[r.logicalRoomId,r]));
   if(e.buildings.length!==p.buildingIDs.length)return refuse('native-building-coverage');
   for(const b of e.buildings){
    if(!p.buildingIDs.includes(b?.id)||building.has(b.id)||b.hospitalOwnerID!==sourceHospitalID||b.district!==requirements.district||!point(b.entry)||!rect(b.rect)||!rect(b.parcel)||!Array.isArray(b.floors)||!b.floors.length||b.floors.length>99)return refuse('native-building-scope');
    const v=facing[b.facing];if(!v||!point(b.threshold)||!same(b.entry,b.threshold.map((n,i)=>n+v[i]*24))||!inside(b.rect,b.parcel)||[...building.values()].some(x=>overlap(x.rect,b.rect)))return refuse('native-building-geometry-mismatch');
    if(b.id===sourceHospitalID&&(!same(b.entry,requirements.originalDoor)||!same(b.threshold,requirements.originalThreshold)||b.facing!==requirements.originalFacing||!same(b.rect,requirements.originalRect)||!same(b.parcel,requirements.originalParcel)||!same(b.parking,requirements.originalParking)||b.floors.length!==requirements.originalSpec.levels))return refuse('original-core-identity-or-placement-changed');
    const levelSeen=new Set();for(const f of b.floors){
     if(!Number.isSafeInteger(f.level)||f.level<1||f.level>b.floors.length||levelSeen.has(f.level)||!Array.isArray(f.plan?.rooms)||!Array.isArray(f.plan?.fixtures)||!Array.isArray(f.plan?.walls)||!Number.isFinite(f.frontage)||!Number.isFinite(f.depth))return refuse('invalid-native-floor');
     const w=v[0]?b.rect[3]:b.rect[2],h=v[0]?b.rect[2]:b.rect[3];
     if(!close(f.frontage,w)||!close(f.depth,h)||!point(f.level===1?f.plan.entry:f.plan.core)||!floorClear({frontage:w,depth:h},f.plan,f.level===1?f.plan.entry:f.plan.core))return refuse('native-floor-envelope-or-entry-mismatch');
     levelSeen.add(f.level);
     // This binds actual room enclosure geometry, never a declared area scalar.
     const enclosureFailure=inspectNativeHospitalFloorRoomEnclosures({frontage:f.frontage,depth:f.depth},f.plan);if(enclosureFailure)return refuse(enclosureFailure);
     measureFloor({frontage:f.frontage,depth:f.depth},f.plan);
     if(!Array.isArray(f.roomRoutes)||f.roomRoutes.length!==f.plan.rooms.length||new Set(f.roomRoutes.map(r=>r?.roomID)).size!==f.plan.rooms.length)return refuse('native-room-route-coverage');
     const nativeIDs=new Set(f.plan.rooms.map(r=>r.id)),capacityFixtures=f.plan.fixtures.filter(r=>['patient-bed','workstation'].includes(r.kind));
     if(capacityFixtures.some((r,i)=>!nativeIDs.has(r.room)||capacityFixtures.slice(i+1).some(q=>overlap(r.rect,q.rect))))return refuse('unassigned-or-overlapping-capacity-fixture');
     if(physical.size+f.plan.rooms.length>requirements.rooms.length*2+64)return refuse('physical-review-size-bound');
     const landing=f.level===1?f.plan.entry:f.plan.core;
     for(const r of f.plan.rooms){const a=physicalRoom(r,f.plan);if(!floorClear({frontage:f.frontage,depth:f.depth},f.plan,a.door))return refuse('native-room-door-not-clear');const roomRoute=f.roomRoutes.find(q=>q.roomID===a.roomId),route=roomRoute?.points;
      if(!Array.isArray(route)||route.length<2||route.length>4096||!route.every(point)||!same(route[0],landing)||!same(route.at(-1),a.door)||route.slice(1).some((q,i)=>!floorClear({frontage:f.frontage,depth:f.depth},f.plan,route[i],q)))return refuse('native-room-route-not-clear');
      const insideRoute=roomRoute?.insidePoints,roomInset=[r.rect[0]+8,r.rect[1]+8,r.rect[2]-16,r.rect[3]-16];
      if(!rect(roomInset)||!Array.isArray(insideRoute)||insideRoute.length<2||insideRoute.length>4096||!insideRoute.every(point)||!same(insideRoute[0],r.door)||!same(insideRoute.at(-1),r.point)||!insideRoute.slice(1).every(q=>has(roomInset,q))||insideRoute.slice(1).some((q,i)=>!floorClear({frontage:f.frontage,depth:f.depth},f.plan,insideRoute[i],q)))return refuse('native-room-interior-access-not-clear');
      const k=key(b.id,f.level,a.roomId);if(physical.has(k))return refuse('duplicate-native-room');physical.set(k,a);}
    }
    building.set(b.id,b);
   }
   if(physical.size>requirements.rooms.length*2+64)return refuse('physical-review-size-bound');
   if(!Array.isArray(e.roomDispositions)||e.roomDispositions.length!==physical.size)return refuse('physical-room-disposition-coverage');
   const disp=new Map();for(const d of e.roomDispositions){const k=key(d?.buildingID,d?.floor,d?.roomID);if(!physical.has(k)||disp.has(k)||!['assigned','retired-original','unallocated-zero-design'].includes(d.status))return refuse('duplicate-or-invalid-physical-disposition');disp.set(k,d);}
   let beds=0,workstations=0;const assigned=new Set();
   for(const a of p.aliases){
    const original=source.get(a.logicalRoomId),k=key(a.physicalBuildingID,a.physicalFloor,a.physicalRoomID),r=physical.get(k),d=disp.get(k);
    if(inspectOriginalRoomRequirement(original,r)||d?.status!=='assigned'||d.logicalRoomId!==a.logicalRoomId)return refuse('native-room-area-function-or-design-capacity-mismatch');
    assigned.add(k);beds+=r.designBeds;workstations+=r.designWorkstations;
   }
   for(const [k,d] of disp){if(assigned.has(k))continue;const r=physical.get(k),original=source.get(d.logicalRoomId);
    if(d.status==='retired-original'){if(!original||d.buildingID!==sourceHospitalID||d.floor!==original.sourceLevel||d.roomID!==original.logicalRoomId||!p.retiredOriginalLogicalRooms.includes(d.logicalRoomId)||d.activeDesignBeds!==0||d.activeDesignWorkstations!==0)return refuse('retired-original-room-disposition-unverified');}
    else if(d.status!=='unallocated-zero-design'||d.logicalRoomId!==null||r.designBeds!==0||r.designWorkstations!==0)return refuse('unassigned-active-capacity');
   }
   for(const logical of p.retiredOriginalLogicalRooms){const r=source.get(logical),d=disp.get(key(sourceHospitalID,r.sourceLevel,logical));if(d?.status!=='retired-original')return refuse('relocated-original-room-still-active');}
   if(beds!==requirements.designBeds||workstations!==requirements.designWorkstations)return refuse('campus-design-capacity-not-conserved');
   // Preserve the complete reference envelope/room/common clearance metrics.
   // Retired/unallocated physical rooms contribute no usable or accessible area;
   // treating their enclosure as a solid keeps the proof conservative.
   const activeMetrics=Object.fromEntries(measures.map(k=>[k,0]));
   for(const b of building.values())for(const f of b.floors){
    const active=f.plan.rooms.filter(r=>assigned.has(key(b.id,f.level,r.id))),inactive=f.plan.rooms.filter(r=>!assigned.has(key(b.id,f.level,r.id)));
    const measured=measureFloor({frontage:f.frontage,depth:f.depth},{...f.plan,rooms:active,walls:[...f.plan.walls,...inactive.map(r=>r.rect)]});
    for(const k of measures)activeMetrics[k]+=measured[k];
   }
   if(measures.some(k=>activeMetrics[k]+1e-6<requirements.target[k]))return refuse('campus-active-area-or-clearance-below-full-reference');
   // Both directions must be independently supplied by the original route owner,
   // using actual entry endpoints and path lengths; proximity alone is not access.
   const annexes=p.buildingIDs.filter(id=>id!==sourceHospitalID);
   if(e.routes.length!==annexes.length*2)return refuse('actual-public-route-coverage');
   for(const annex of annexes)for(const [from,to] of [[sourceHospitalID,annex],[annex,sourceHospitalID]]){
    const routes=e.routes.filter(r=>r.from===from&&r.to===to);
    if(routes.length!==1)return refuse('duplicate-or-missing-public-route');
    const r=routes[0],points=r.points;if(!Array.isArray(points)||points.length<2||points.length>8192||!points.every(point)||!same(points[0],building.get(from).entry)||!same(points.at(-1),building.get(to).entry)||routeMetres(points)<=0||routeMetres(points)>800||r.nativeRoadGeometryClear!==true||r.nativePedestrianAccessVerified!==true||r.actualDoorAccessVerified!==true)return refuse('unverified-or-out-of-range-native-route');
   }
   return freeze({scope:'hospital-campus-private-review-v1',status:'physical-requirements-only',designBeds:beds,designWorkstations:workstations,activeMeasuredAreaM2:activeMetrics,ownerAuthorizationVerified:false,actualLandRights:null,actualAccess:null,actualOperatingCapacity:null,actualMedicalOperation:null,authorizesAccess:false,authorizesWrite:false,mayActivate:false});
 }catch{return refuse('native-physical-evidence-invalid')}
}
// Native owner proof is deliberately unavailable. A real caller must be the
// existing authorized host, not a public API or a user-supplied callback.
// Both signed-map geometry and original authority/road owners must validate the
// same immutable payload, under a live same-snapshot scope. Even a successful
// review here produces no access grant, mutation or activation.
// Static shape/time predicate only, never an authorization. The wall-clock
// expiration is evaluated after the real asynchronous reread resolves.
export async function inspectOwnerSnapshotFreshness(snapshot,reread){
 if(!snapshot||!Number.isSafeInteger(snapshot.expiresAtMs)||snapshot.expiresAtMs<=Date.now()||typeof reread!=='function')return false;
 try{const pinned=freeze(clone(snapshot)),current=await reread();return pinned.expiresAtMs>Date.now()&&same(current,pinned);}catch{return false;}
}
// Unmounted module-owned bridge. There is deliberately NO external setter,
// no factory argument, and no user/caller-supplied callback promotion.
// Only a separately reviewed source change importing the actual private
// native map/authority owner may replace this null constant.
const installedNativeHospitalBridge=null;
export function createHospitalCampusPrivateReviewer(){
 if(installedNativeHospitalBridge===null)return Object.freeze({review:async()=>refuse('native-campus-authority-and-signed-room-owner-not-installed')});
 return buildNativeHospitalCampusReviewer(installedNativeHospitalBridge);
}
// This function is module-private and is reachable only via the lexical
// installed bridge above, not a public callback injection interface.
function buildNativeHospitalCampusReviewer({originalRequirements,readCurrentOwnerSnapshot,readNativeCampusEvidence,verifyNativeOwnerReceipt}){
 const complete=[originalRequirements?.readOriginal,readCurrentOwnerSnapshot,readNativeCampusEvidence,verifyNativeOwnerReceipt].every(f=>typeof f==='function');
 return Object.freeze({async review(sourceHospitalID,proposal){
  if(!complete)return refuse('native-campus-authority-and-signed-room-owner-not-installed');
  try{
   const requirements=originalRequirements.readOriginal(sourceHospitalID);if(!requirements)return refuse('unknown-original-hospital');
   const shape=inspectHospitalCampusMapping(requirements,proposal);if(!shape.proposal)return shape;
   const ss=freeze(clone(await readCurrentOwnerSnapshot(sourceHospitalID)));if(!ss||!id(ss.environment)||!id(ss.dbOwner)||!id(ss.authorityEpoch)||!id(ss.ownerRevision)||!id(ss.nativeMapOwner)||!id(ss.committedOwnerHead)||!id(ss.snapshotID)||!Number.isSafeInteger(ss.expiresAtMs)||ss.expiresAtMs<=Date.now()||!same(ss.targetPin,shape.proposal.targetPin)||!same(ss.sourcePin,requirements.sourcePin)||ss.sourceHospitalID!==sourceHospitalID)return refuse('native-snapshot-scope-mismatch');
   const ask=freeze({scope:'hospital-campus-owner-review-request-v1',snapshot:ss,requirementsDigest:requirements.requirementsDigest,proposalDigest:shape.proposalDigest,sourceHospitalID});
   const e=freeze(clone(await readNativeCampusEvidence(ask)));if(!e||!same(e.request,ask)||!Array.isArray(e.buildings)||!Array.isArray(e.routes)||!Array.isArray(e.receipts))return refuse('native-owner-evidence-missing');
   const clinical=e.clinicalPlan,logicalIDs=requirements.rooms.map(r=>r.logicalRoomId).sort();
   if(!clinical||clinical.sourceHospitalID!==sourceHospitalID||clinical.proposalDigest!==shape.proposalDigest||!same(clinical.logicalRoomIDs,logicalIDs)||!['clinicalAdjacency','patientTransfer','emergencyEgress','verticalAccess','utilityAccess'].every(k=>clinical[k]?.verified===true&&/^[a-f0-9]{64}$/.test(clinical[k].evidenceDigest)))return refuse('independent-clinical-connection-evidence-missing');
   const payload=freeze({request:ask,buildings:e.buildings,routes:e.routes,roomDispositions:e.roomDispositions,clinicalPlan:clinical});
   const payloadDigest=digest(payload),roles=['original-hospital-authority','signed-native-map-room-owner','parcel-rights-owner','native-road-access-owner','clinical-and-emergency-owner'];
   if(e.receipts.length!==roles.length||new Set(e.receipts.map(r=>r?.role)).size!==roles.length)return refuse('native-owner-receipt-coverage');
   for(const role of roles){const r=e.receipts.find(q=>q.role===role);if(!r||r.payloadDigest!==payloadDigest||!same(r.request,ask)||await verifyNativeOwnerReceipt({role,receipt:r,request:ask,payloadDigest})!==true)return refuse('unverified-native-owner-receipt');}
   const physical=inspectHospitalCampusPhysical(requirements,shape.proposal,e);
   if(physical.status!=='physical-requirements-only')return physical;
   // Re-read live owner snapshot after all asynchronous owner proof reads. No
   // stale or same-title new generation may produce a source evidence review.
   if(!await inspectOwnerSnapshotFreshness(ss,()=>readCurrentOwnerSnapshot(sourceHospitalID)))return refuse('owner-snapshot-changed');
   return freeze({scope:'hospital-campus-private-review-v1',status:'review-evidence-only',sourceHospitalID,requirementsDigest:requirements.requirementsDigest,proposalDigest:shape.proposalDigest,evidenceDigest:payloadDigest,designBeds:physical.designBeds,designWorkstations:physical.designWorkstations,activeMeasuredAreaM2:physical.activeMeasuredAreaM2,actualLandRights:null,actualAccess:null,actualOperatingCapacity:null,actualMedicalOperation:null,authorizesAccess:false,authorizesWrite:false,mayActivate:false});
  }catch{return refuse('native-evidence-invalid-or-unavailable')}
 }});
}
