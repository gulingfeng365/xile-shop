// New compact-retrofit alternative with a conservative clear-reference gate.
// Never updates the historical C13/C24 geometry, prior candidate records,
// original address IDs, declared legal area, or authoritative occupancy.
import {createHash} from 'node:crypto';
import {blockCoords} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {planIndependentUrbanFloor,validateIndependentGeometry,canWalkIndependentStudio,urbanInteriorDesignAuthority as authority} from '../../site/city2d-urban-independent-interiors.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {proposeDoubleBankExpansion} from './xl-map-02-c-double-bank.mjs';
import {reviewCandidateEnvelope} from './xl-map-02-c-placement.mjs';
import {newHousingClearPlanningPolicy as policy} from './xl-map-02-c-new-housing-clear-qualification.mjs';
import {auditLegacyCompactCandidateFloor} from './xl-map-02-c-legacy-candidate-clear-audit.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const W=8,HALL=36,DOOR=32;
const auth={candidateOnly:true,actualUsableM2:null,actualAvailable:null,actualLandRights:null,actualOccupants:null,fireEgressVerified:false,actualStructureVerified:null,formalWriteAuthorized:false,mayActivate:false};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const poly=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
const dist=(p,[x,y,w,h])=>Math.hypot(Math.max(x-p[0],0,p[0]-x-w),Math.max(y-p[1],0,p[1]-y-h));
function paths(layout){
 const start=layout.entry,key=p=>p.join(','),walk=p=>canWalkIndependentStudio({layout},...p,authority);
 if(!walk(start))return null;const queue=[start],seen=new Map([[key(start),null]]),points=new Map([[key(start),start]]),targets={};
 for(let i=0;i<queue.length;i++){
  const p=queue[i];for(const f of layout.fixtures)if(!targets[f.kind]&&dist(p,f.bounds)>6&&dist(p,f.bounds)<=24)targets[f.kind]=p;
  if(Object.keys(targets).length===layout.fixtures.length)break;
  for(const [dx,dy] of [[4,0],[-4,0],[0,4],[0,-4]]){const q=[p[0]+dx,p[1]+dy],k=key(q);if(seen.has(k)||!walk(q)||!walk([p[0]+dx/2,p[1]+dy/2]))continue;seen.set(k,key(p));points.set(k,q);queue.push(q);}
 }
 if(Object.keys(targets).length!==layout.fixtures.length)return null;
 return Object.fromEntries(Object.entries(targets).map(([kind,p])=>{const route=[];for(let k=key(p);k!==null;k=seen.get(k))route.push(points.get(k));return [kind,route.reverse()];}));
}
function candidateRoom(source,w,d,measure){
 const bed=source.fixtures.find(f=>f.kind==='bed'),bath=source.fixtures.find(f=>f.kind==='private-sanitary-zone');
 if(!bed||!bath||source.fixtures.length!==2)return null;
 const inner=[W,W,w-2*W,d-2*W],clear=measure(poly(inner),{unitsPerMetre:24});
 if(clear+1e-8<policy.singleHouseholdMinimumClearM2)return null;
 // Preserve the source bed and sanitary footprint, do not scale either.
 // Kitchen reserve 48×14wu uses the same bounded counter template as C38;
 // it is a new candidate fitting, never existing kitchen/plumbing evidence.
 for(const [bw,bh] of [bed.bounds.slice(2),[bed.bounds[3],bed.bounds[2]]]){
  const b={...bed,bounds:[W,W,bw,bh]},s={...bath,bounds:[W,d-W-bath.bounds[3],...bath.bounds.slice(2)]};
  for(const k of [[w-W-14,W,14,48],[w-W-48,W,48,14]]){
   const fixtures=[b,s,{kind:'candidate-kitchen',bounds:k}];
   if(fixtures.some((f,i)=>!inside(f.bounds,inner)||fixtures.slice(0,i).some(g=>overlap(f.bounds,g.bounds))))continue;
   const entry=[Math.floor((w-24)/4)*4,d-W];if(entry[0]-DOOR/2<W||entry[0]+DOOR/2>w-W)continue;
   const layout={width:w,height:d,entry,fixtures,floorAreaM2:measure(poly([0,0,w,d]),{unitsPerMetre:24}),sanitaryFixturesOperational:false,candidateKitchenOperational:false};
   const route=paths(layout);if(route)return {layout,route,clearReferenceM2:clear};
  }
 }
 return null;
}
function actualFloorRoomRoutes(p){
 const rooms=p.parts.filter(q=>q.kind==='private-studio'),hall=p.parts.find(q=>q.kind==='hall');if(rooms.length!==4||!hall)return null;
 const routes=[];for(const room of rooms){
  const [x,y,w,d]=room.rect,door=room.door,normal=[door[0]===x?1:door[0]===x+w?-1:0,door[1]===y?1:door[1]===y+d?-1:0],portal=p.parts.find(q=>q.kind==='door-portal'&&q.index===room.index);
  if(Math.abs(normal[0])+Math.abs(normal[1])!==1||!portal||![8,32].every(z=>portal.rect.slice(2).includes(z))||!inside([door[0],door[1],0,0],portal.rect)||!inside([...room.hallDoor,0,0],hall.rect))return null;
  const entry=[door[0]-x+normal[0]*W,door[1]-y+normal[1]*W],fixtures=p.overlays.filter(q=>q.roomIndex===room.index).map(q=>({kind:q.kind,bounds:[q.rect[0]-x,q.rect[1]-y,...q.rect.slice(2)]}));
  if(fixtures.length!==3||fixtures.some((q,i)=>!inside(q.bounds,[0,0,w,d])||fixtures.slice(0,i).some(r=>overlap(q.bounds,r.bounds))))return null;
  const route=paths({width:w,height:d,entry,fixtures});if(!route)return null;
  // Every route starts at the actual door's inner threshold and goes back
  // to that same threshold. The actual portal and shared hall are retained.
  const at=q=>[q[0]+x,q[1]+y],start=at(entry),world=Object.fromEntries(Object.entries(route).map(([k,points])=>[k,points.map(at)]));
  if(Object.values(world).some(points=>!eq(points[0],start)))return null;
  routes.push({roomIndex:room.index,door:door.slice(),hallDoor:room.hallDoor.slice(),entry:start,opening:[door.slice(),start],...world,returnToSameDoor:true});
 }
 return routes;
}
function bank(templates,keys,source){
 const span=templates.reduce((n,t)=>n+t.layout.width,0)+(templates.length-1)*W,w=span+2*W,d=templates[0].layout.height+3*W+HALL,hall=[W,d-W-HALL,w-2*W,HALL];let x=W;
 const units=templates.map((t,i)=>{const a=t.layout,bounds=[x,W,a.width,a.height],door=[x+a.entry[0],W+a.height],u={homeId:keys[i],roomKey:keys[i],bounds,door,corridorDoor:[door[0],hall[1]+HALL/2],portal:[door[0]-16,door[1],DOOR,W],layout:a};x+=a.width+W;return u;});
 const value={width:w,depth:d,rotate:false,corridor:hall,landing:[W+12,hall[1]+HALL/2],units,access:source.access,exterior:source.exterior};
 return validateIndependentGeometry(value)?value:null;
}
export function createClearFourAddressFloorAlternatives(source,oldKeys,{measurePolygon,maxWidth=152,maxDepth=176}={}){
 if(typeof measurePolygon!=='function'||!validateIndependentGeometry(source)||source.units.length!==2||oldKeys?.length!==4||new Set(oldKeys).size!==4||source.units.some((u,i)=>u.homeId!==oldKeys[i])||!Number.isSafeInteger(maxWidth)||!Number.isSafeInteger(maxDepth)||maxWidth<112||maxWidth>192||maxDepth<128||maxDepth>208)return [];
 const dims=[];for(let w=112;w<=maxWidth;w+=4)for(let d=128;d<=maxDepth;d+=4)if((w-16)*(d-16)/576+1e-8>=policy.singleHouseholdMinimumClearM2)dims.push([w,d]);
 dims.sort((a,b)=>a[0]*a[1]-b[0]*b[1]||Math.abs(a[0]-a[1])-Math.abs(b[0]-b[1])||a[0]-b[0]);
 const out=[];for(const [w,d] of dims){
  const templates=source.units.map(u=>candidateRoom(u.layout,w,d,measurePolygon));if(templates.some(t=>!t))continue;
  const b=bank(templates,oldKeys,source);if(!b)continue;
  const alts=proposeDoubleBankExpansion(b,oldKeys).filter(v=>v.strategy==='unchanged-source-template');
  if(alts.length!==2)continue;
  for(const p of alts){
   if(p.overlays.filter(o=>o.kind==='candidate-kitchen').length!==4)continue;
   const routes=actualFloorRoomRoutes(p);if(!routes)continue;
   const clear=p.parts.filter(q=>q.kind==='private-studio').map(q=>measurePolygon(poly([0,0,q.rect[2]-2*W,q.rect[3]-2*W]),{unitsPerMetre:24}));
   if(clear.length!==4||clear.some(n=>n+1e-8<policy.singleHouseholdMinimumClearM2))continue;
   out.push({...p,strategy:'new-clear-qualified-four-address-fixture-reference',oldAddressIdsUnchanged:true,sourceNativeStudioDimensions:source.units.map(u=>[u.layout.width,u.layout.height]),candidatePrivateClearM2:clear,sourceNativeFixtureSizes:source.units.map(u=>u.layout.fixtures.map(f=>[f.kind,...f.bounds.slice(2)])),candidateFixturePaths:routes,candidateFixturePathsPerRoomReference:true,minimumClearReferenceM2:policy.singleHouseholdMinimumClearM2,...auth});
  }
  if(out.length===2)return out;
 }
 return [];
}
function sourceFor(map,review,floor){
 const match=/^road-(0|[1-9]\d*)$/.exec(review.door??''),id=match&&Number(match[1]);if(!Number.isSafeInteger(id))return null;
 const c=blockCoords(Math.floor(id/4));if(!c)return null;const tile=map.at(c.i*width+420,originY(c.j)+220),lot=tile?.lots?.find(l=>l.plotId===review.door);
 if(!lot||!eq(reviewResidentialLot(lot),review))return null;
 return planIndependentUrbanFloor(map,tile,lot,floor,authority);
}
export function createClearFourAddressSourceFloorAlternatives(map,review,floor,options){const f=review?.floors?.find(x=>x.floor===floor),source=f&&sourceFor(map,review,floor);return source&&f.legacyRoomKeys.length===4?createClearFourAddressFloorAlternatives(source,f.legacyRoomKeys,options):[];}
export function reviewClearFourAddressBuilding(map,review,{measurePolygon,boundaryLocator,localDoorAccess,screenRoadGround,screenBusHull,sourcePins}={}){
 if(!['sourceRevision','geometryOwner','roadOwner','hullOwner'].every(k=>sha(sourcePins?.[k]))||!Array.isArray(review?.floors)||!review.floors.length||typeof measurePolygon!=='function'||typeof screenRoadGround!=='function'||typeof screenBusHull!=='function'||!boundaryLocator||typeof localDoorAccess!=='function')throw Error('exact source/road owners required');
 const all=[];for(const f of review.floors){
  const src=sourceFor(map,review,f.floor);if(!src||f.legacyRoomKeys.length!==4)return {status:'source-floor-template-unavailable',...auth};
  const options=createClearFourAddressFloorAlternatives(src,f.legacyRoomKeys,{measurePolygon});if(options.length!==2)return {status:'clear-floor-template-unavailable',...auth};all.push({floor:f.floor,options});
 }
 const alternatives=[];for(let rotate=0;rotate<2;rotate++)for(const lateralBalance of [0,.5,1]){
  const floors=all.map(f=>{const plan=f.options[rotate],placement=reviewCandidateEnvelope(map,review,f.floor,plan,{boundaryLocator,localDoorAccess,lateralBalance});return {floor:f.floor,plan,placement};});
  if(!floors.length||floors.some(x=>!x.placement.floorWorld))continue;
  const p=floors[0].placement,core=x=>x.placement.floorWorld.parts.find(q=>q.kind==='candidate-vertical-core')?.geometry;
  if(floors.some(x=>!eq(x.placement.candidateRect,p.candidateRect)||!eq(x.placement.originalDoorPoint,p.originalDoorPoint)||!eq(core(x),core(floors[0]))||!x.plan.core))continue;
  const audits=floors.map(x=>auditLegacyCompactCandidateFloor({oldKeys:x.placement.oldKeys,sourceCandidateBedPlaces:4,worldGeometry:x.placement.floorWorld,observedGeometricConflict:x.placement.geometryConflicts,actualAvailable:null,mayActivate:false},measurePolygon));
  if(audits.some(a=>a.counts.qualifiedRooms!==4))continue;
  const q={buildingId:review.door,originalRect:p.sourceRect,originalMarker:p.originalDoorPoint,components:[p.candidateRect]},road=screenRoadGround(map,q),groundPassed=road?.status==='no-conflict-in-bounded-ground-samples'&&road.limited===false&&road.unknown===0&&road.road===0&&road.water===0&&road.footway===0&&Number.isSafeInteger(road.tested)&&road.tested>0;
  const hull=groundPassed?screenBusHull(map,q):null,blocked=floors.some(x=>x.placement.geometryConflicts||!x.placement.administrativeBoundary?.strictContainmentVerified||!x.placement.doorOuterPointPreserved||x.placement.originalRoadEdge?.status!=='local-road-edge'||x.placement.unknownGroundSamples!==0)||!groundPassed||!hull||hull.status!=='no-hull-conflict-in-bounded-original-poses'||!Number.isSafeInteger(hull.validOriginalPoseCount)||hull.validOriginalPoseCount<=0||hull.lostPhysicalCount!==0||hull.lostHypotheticalMarginCount!==0;
  const body={scope:'new-clear-four-address-common-envelope-alternative-v1',buildingId:review.door,sourcePins,originalRect:p.sourceRect,originalDoor:p.originalDoorPoint,candidateRect:p.candidateRect,rotation:!!rotate,lateralBalance,commonCoreWorld:core(floors[0]),floors,qualifiedReferenceRooms:floors.length*4,qualifiedReferenceBeds:floors.length*4,road,hull,observedOrUnknownBlocking:!!blocked,ownerPlacementRequired:true,...auth};
  alternatives.push({...body,alternativeDigest:hash(body)});
 }
 const value={scope:'new-clear-four-address-building-review-v1',buildingId:review.door,sourcePins,alternatives,status:alternatives.length?'unplaced-clear-qualified-reference-alternatives':'no-common-qualified-envelope',...auth};return {...value,reviewDigest:hash(value)};
}
