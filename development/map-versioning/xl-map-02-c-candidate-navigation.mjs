// Isolated candidate path graph. Horizontal line segments are contained in
// verified candidate rectangles; vertical links express a proposed adjacent
// floor core transition, not physical stair travel or formal arrival.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=g=>{const r=g?.coordinates?.[0];if(g?.type!=='Polygon'||g.coordinates.length!==1||r?.length!==5||!r.every(finite)||!eq(r[0],r[4]))return null;const xs=r.map(p=>p[0]),ys=r.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y,corners=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];return w>0&&h>0&&corners.every(c=>r.slice(0,4).some(p=>eq(c,p)))&&r.slice(1).every((p,i)=>(p[0]===r[i][0])!==(p[1]===r[i][1]))?[x,y,w,h]:null;};
const inRect=(p,r,pad=0)=>finite(p)&&r&&p[0]>=r[0]+pad&&p[0]<=r[0]+r[2]-pad&&p[1]>=r[1]+pad&&p[1]<=r[1]+r[3]-pad;
const overlaps=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const EPS=1e-7;
const journeyStates=new WeakSet();
const authority={mayEnter:false,mayActivate:false,formalArrivalVerified:false,formalRestoreAuthorized:false,actualVerticalRouteVerified:false,actualRights:null};
function adjacentJoin(a,b){
 const x0=Math.max(a[0],b[0]),x1=Math.min(a[0]+a[2],b[0]+b[2]),y0=Math.max(a[1],b[1]),y1=Math.min(a[1]+a[3],b[1]+b[3]);
 if(x1-x0>=32&&(Math.abs(a[1]+a[3]-b[1])<EPS||Math.abs(b[1]+b[3]-a[1])<EPS)){
  const edge=Math.abs(a[1]+a[3]-b[1])<EPS?b[1]:a[1],normal=edge===a[1]?-1:1,x=(x0+x1)/2;
  return {contact:[x,edge],aPoint:[x,edge-normal*8],bPoint:[x,edge+normal*8]};
 }
 if(y1-y0>=32&&(Math.abs(a[0]+a[2]-b[0])<EPS||Math.abs(b[0]+b[2]-a[0])<EPS)){
  const edge=Math.abs(a[0]+a[2]-b[0])<EPS?b[0]:a[0],normal=edge===a[0]?-1:1,y=(y0+y1)/2;
  return {contact:[edge,y],aPoint:[edge-normal*8,y],bPoint:[edge+normal*8,y]};
 }
 return null;
}
// For convex rectangles, both endpoints inside means the enclosed segment
// stays inside. Portal traversal must use the actual shared edge point.
function doorPortalContact(hall,portal,door,hallDoor){
 if(!inRect(door,portal)||!inRect(hallDoor,hall))return null;
 if(Math.abs(door[0]-hallDoor[0])<EPS){
  const y=portal[1]===hall[1]+hall[3]?portal[1]:portal[1]+portal[3]===hall[1]?hall[1]:null;
  const p=[door[0],y];
  return y!==null&&inRect(p,portal)&&inRect(p,hall)?p:null;
 }
 if(Math.abs(door[1]-hallDoor[1])<EPS){
  const x=portal[0]===hall[0]+hall[2]?portal[0]:portal[0]+portal[2]===hall[0]?hall[0]:null;
  const p=[x,door[1]];
  return x!==null&&inRect(p,portal)&&inRect(p,hall)?p:null;
 }
 return null;
}
const floorId=(door,floor,kind)=>door+':'+floor+':'+kind;
function verifiedFloor(building,f){
 if(!f||!Number.isInteger(f.floor)||f.floor<1||!f.commonHallConnected||!f.coreNonOverlapVerified||!eq(f.coreWorld,building.commonCoreWorld)||
   !f.worldGeometry||!finite(f.worldGeometry.candidateLanding)||!Array.isArray(f.oldKeys))return null;
 const parts=f.worldGeometry.parts,hr=parts.filter(p=>p.kind==='hall'),cr=parts.filter(p=>p.kind==='candidate-vertical-core');
 if(hr.length!==1||cr.length!==1||!eq(hr[0].geometry,f.hallWorld)||!eq(cr[0].geometry,f.coreWorld))return null;
 const hall=rect(hr[0].geometry),core=rect(cr[0].geometry),outer=rect(f.worldGeometry.outline);
 if(!hall||!core||!outer||overlaps(hall,core)||!inRect(f.worldGeometry.candidateLanding,hall))return null;
 const join=adjacentJoin(hall,core);if(!join||!inRect(join.aPoint,hall)||!inRect(join.bPoint,core))return null;
 const roomParts=parts.filter(p=>p.kind==='private-studio'),portals=parts.filter(p=>p.kind==='door-portal');
 if(roomParts.length!==f.oldKeys.length||portals.length!==roomParts.length||!eq(roomParts.map(p=>p.homeId),f.oldKeys))return null;
 const expectedPrefix=building.door+'#'+f.floor+'0';
 if(f.oldKeys.some((id,i)=>id!==expectedPrefix+(i+1)))return null;
 const doors=[];
 for(const room of roomParts){
  const rr=rect(room.geometry);if(!rr||!inRect(room.door,rr)||overlaps(rr,hall)||overlaps(rr,core))return null;
  const matches=portals.filter(p=>inRect(room.door,rect(p.geometry)));
  if(matches.length!==1)return null;
  const portal=rect(matches[0].geometry);if(overlaps(portal,rr)||overlaps(portal,hall)||overlaps(portal,core))return null;
  const edge=doorPortalContact(hall,portal,room.door,room.hallDoor);if(!edge)return null;
  doors.push({id:room.homeId,point:room.door,path:[f.worldGeometry.candidateLanding,room.hallDoor,edge,room.door]});
 }
 return {floor:f.floor,landing:f.worldGeometry.candidateLanding,corePoint:join.bPoint,corePath:[f.worldGeometry.candidateLanding,join.aPoint,join.contact,join.bPoint],doors,
  originalDoorAccessVerified:f.originalDoorAccessVerified,originalRoadEdgeStatus:f.originalRoadEdge?.status??null};
}
export function buildCandidateInteriorNavigation(building){
 const blank={scope:'isolated-candidate-interior-navigation-v1',door:building?.door??null,nodes:[],edges:[],unverifiedFloors:[],sourceDwellingFloors:building?.sourceDwellingFloors??[],entryCandidateVerified:false,...authority};
 if(building?.status!=='consistent-envelope-and-core-reservation-only'||!finite(building.originalDoorPoint)||building.originalDoorId!==building.door||building.mayActivate!==false)return {...blank,status:'no-consistent-candidate'};
 const nodes=[],edges=[],floors=[],seen=new Set(),unverifiedFloors=[];
 for(const f of building.floors){
  if(seen.has(f.floor))return {...blank,status:'duplicate-candidate-floor'};
  seen.add(f.floor);const v=verifiedFloor(building,f);
  if(!v){unverifiedFloors.push(f.floor);continue;}floors.push(v);
  const hid=floorId(building.door,v.floor,'landing'),cid=floorId(building.door,v.floor,'core');
  nodes.push({id:hid,kind:'landing',floor:v.floor,point:v.landing},{id:cid,kind:'core',floor:v.floor,point:v.corePoint});
  edges.push({a:hid,b:cid,kind:'candidate-horizontal-core-approach',floor:v.floor,path:v.corePath});
  for(const r of v.doors){nodes.push({id:r.id,kind:'private-room-door-only',floor:v.floor,point:r.point});edges.push({a:hid,b:r.id,kind:'candidate-room-door-approach',floor:v.floor,path:r.path});}
 }
 floors.sort((a,b)=>a.floor-b.floor);
 for(let i=1;i<floors.length;i++){
  const a=floors[i-1],b=floors[i];
  if(b.floor!==a.floor+1||!eq(a.corePoint,b.corePoint))continue;
  edges.push({a:floorId(building.door,a.floor,'core'),b:floorId(building.door,b.floor,'core'),kind:'candidate-adjacent-floor-transition',fromFloor:a.floor,toFloor:b.floor,coreWorld:building.commonCoreWorld,point:a.corePoint,actualVerticalRouteVerified:false});
 }
 const ground=floors.find(f=>f.floor===1),entryCandidateVerified=!!ground?.originalDoorAccessVerified;
 if(entryCandidateVerified){
  const outside=floorId(building.door,0,'original-door');
  nodes.push({id:outside,kind:'original-outdoor-marker',floor:0,point:building.originalDoorPoint});
  // Source exterior marker is preserved. The actual wall-to-candidate-floor
  // transition, stairs and structural connection remain unverified.
  edges.push({a:outside,b:floorId(building.door,1,'landing'),kind:'candidate-entry-portal-not-physical-route',originalDoorPoint:building.originalDoorPoint,candidateLanding:ground.landing,actualEntryVerified:false});
 }
 const core={...blank,status:floors.length?'candidate-graph-only':'no-verified-candidate-floor',nodes,edges,unverifiedFloors,entryCandidateVerified,
  originalDoorPoint:building.originalDoorPoint,verifiedCandidateFloors:floors.map(f=>f.floor),buildingArchiveVariantDigest:building.commonVariantDigest};
 return {...core,graphDigest:hash(core)};
}
function endpoint(graph,endpoint){
 if(endpoint?.door!==graph.door)return null;
 if(endpoint.kind==='outside')return graph.nodes.find(n=>n.kind==='original-outdoor-marker');
 if(endpoint.kind==='room-door')return graph.nodes.find(n=>n.kind==='private-room-door-only'&&n.id===endpoint.homeId);
 if(endpoint.kind==='landing'&&Number.isInteger(endpoint.floor))return graph.nodes.find(n=>n.kind==='landing'&&n.floor===endpoint.floor);
 return null;
}
export function routeCandidateInterior(graph,{from,to}={}){
 const deny=reason=>({status:'blocked',reason,steps:[],...authority});
 if(graph?.scope!=='isolated-candidate-interior-navigation-v1'||!graph.graphDigest)return deny('candidate-graph-unavailable');
 const {graphDigest,...core}=graph;if(hash(core)!==graphDigest)return deny('stale-or-mutated-graph');
 const a=endpoint(graph,from),b=endpoint(graph,to);if(!a||!b)return deny('unknown-building-floor-or-room-door');
 const adjacent=new Map(graph.nodes.map(n=>[n.id,[]]));
 for(const e of graph.edges){adjacent.get(e.a)?.push({next:e.b,edge:e,reverse:false});adjacent.get(e.b)?.push({next:e.a,edge:e,reverse:true});}
 const queue=[a.id],previous=new Map([[a.id,null]]);
 for(let i=0;i<queue.length;i++){const node=queue[i];if(node===b.id)break;for(const k of adjacent.get(node)??[]){if(previous.has(k.next))continue;previous.set(k.next,{...k,prior:node});queue.push(k.next);}}
 if(!previous.has(b.id))return deny('candidate-floors-not-connected');
 const steps=[];for(let id=b.id;id!==a.id;){const k=previous.get(id),e=k.edge;
  steps.push({from:k.prior,to:id,kind:e.kind,path:e.path?(k.reverse?e.path.slice().reverse():e.path.slice()):null,fromFloor:graph.nodes.find(n=>n.id===k.prior).floor,toFloor:graph.nodes.find(n=>n.id===id).floor,originalDoorPoint:e.originalDoorPoint??null,coreWorld:e.coreWorld??null});id=k.prior;}
 steps.reverse();
 // No intermediate private-room node can be used as a shortcut or authority.
 if(steps.slice(0,-1).some(s=>graph.nodes.find(n=>n.id===s.to)?.kind==='private-room-door-only'))return deny('private-room-transit-blocked');
 const r={status:'isolated-candidate-route-only',door:graph.door,graphDigest,from:a.id,to:b.id,steps,...authority};
 return {...r,routeDigest:hash(r)};
}
function rememberJourney(state){Object.freeze(state);journeyStates.add(state);return state;}
function sampleHorizontal(path){
 if(!path)return null;const points=[path[0]];
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));for(let k=1;k<=n;k++)points.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
 return points;
}
export function startCandidateJourney(graph,request){
 const route=routeCandidateInterior(graph,request);if(!route.routeDigest)return route;
 return rememberJourney({scope:'isolated-candidate-journey-v1',route,cursor:0,current:route.from,complete:route.steps.length===0,...authority});
}
export function advanceCandidateJourney(state,{routeDigest,expectedCursor}={}){
 if(!journeyStates.has(state)||state?.scope!=='isolated-candidate-journey-v1'||state.route.routeDigest!==routeDigest||state.cursor!==expectedCursor)return {status:'blocked',reason:'stale-candidate-journey',...authority};
 const {route}=state,{routeDigest:d,...core}=route;if(hash(core)!==d)return {status:'blocked',reason:'mutated-candidate-route',...authority};
 if(state.complete)return state;
 const step=route.steps[state.cursor];if(step?.from!==state.current)return {status:'blocked',reason:'candidate-state-mismatch',...authority};
 const cursor=state.cursor+1;return rememberJourney({...state,cursor,current:step.to,complete:cursor===route.steps.length,lastStep:{...step,horizontalCandidateSamples:sampleHorizontal(step.path)},...authority});
}
// Classify every source record, including buildings with no layout candidate.
// Candidate reachability is counted from the preserved outdoor marker only.
export function surveyCandidateNavigation(archive,records){
 const groups=new Map(archive.districts.flatMap(d=>d.data.buildings.map(b=>[b.door,b]))),districts=new Map(archive.districts.map(d=>[d.district,{district:d.district,sourceBuildings:0,candidateGraphBuildings:0,noCandidateBuildings:0,candidateOnlyEntryBuildings:0,candidateReachableRoomDoors:0,candidateReachableRoomDoorsZeroObservedConflict:0,candidateAdjacencyLinks:0,unverifiedSourceFloors:0,actualArrivalVerified:null}]));
 const seen=new Set();
 for(const {review,district} of records){
  if(seen.has(review.door))throw Error('duplicate source building');seen.add(review.door);const r=districts.get(district);if(!r)throw Error('unmapped district');
  r.sourceBuildings++;const b=groups.get(review.door),g=buildCandidateInteriorNavigation(b),noObservedConflict=b?.floors.length>0&&b.floors.every(f=>!f.observedGeometricConflict);
  if(!g.graphDigest){r.noCandidateBuildings++;r.unverifiedSourceFloors+=review.floors.length;continue;}
  r.candidateGraphBuildings++;r.unverifiedSourceFloors+=review.floors.length-g.verifiedCandidateFloors.length;
  r.candidateAdjacencyLinks+=g.edges.filter(e=>e.kind==='candidate-adjacent-floor-transition').length;
  if(g.entryCandidateVerified){r.candidateOnlyEntryBuildings++;for(const node of g.nodes.filter(n=>n.kind==='private-room-door-only')){
   if(routeCandidateInterior(g,{from:{door:g.door,kind:'outside'},to:{door:g.door,kind:'room-door',homeId:node.id}}).routeDigest){r.candidateReachableRoomDoors++;if(noObservedConflict)r.candidateReachableRoomDoorsZeroObservedConflict++;}
  }}
 }
 return {districts:[...districts.values()],mayActivate:false,actualArrivalVerified:null};
}
