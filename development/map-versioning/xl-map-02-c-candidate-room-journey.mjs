// Candidate-only private room walk. Uses original native studio collision
// predicate and exact selected floor variant, never a formal room/owner route.
import {createHash} from 'node:crypto';
import {canWalkIndependentStudio,urbanInteriorDesignAuthority} from '../../site/city2d-urban-independent-interiors.js';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const authority={candidateOnly:true,mayEnter:false,mayActivate:false,formalRestoreAuthorized:false,formalArrivalVerified:false,actualRights:null,sanitaryOperational:null};
const blocked=reason=>({status:'blocked',reason,...authority});
const inside=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
const local=(p,r)=>[p[0]-r[0],p[1]-r[1]];
const sample=(a,b)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));return Array.from({length:n+1},(_,i)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);};
export function readExactCandidateRoomPlan(map,review,group,floor,options={}){
 const wanted=group?.floors?.find(f=>f.floor===floor),c=wanted&&compareDoubleBankPlacement(map,review,floor,options);
 return c?.alternatives.find(a=>a.placement.candidateFloorDigest===wanted.candidateFloorDigest)??null;
}
export function buildCandidateRoomWalk(group,exact,homeId,{shadowFurniture=[]}={}){
 const floor=group?.floors?.find(f=>f.oldKeys.includes(homeId)),p=exact?.plan,w=exact?.placement;
 if(!floor||!p?.bankSourceValidated||w?.door!==group.door||w.floor!==floor.floor||w.candidateFloorDigest!==floor.candidateFloorDigest||!eq(w.floorWorld,floor.worldGeometry))return blocked('exact-candidate-floor-required');
 const room=p.parts.find(x=>x.kind==='private-studio'&&x.homeId===homeId),portal=p.parts.find(x=>x.kind==='door-portal'&&x.index===room?.index);
 if(!room||!portal||!inside(room.door,room.rect)||!inside(room.door,portal.rect))return blocked('target-door-unverified');
 const r=room.rect,fixtures=p.overlays.filter(x=>x.roomIndex===room.index);
 if(fixtures.length!==2||!fixtures.some(x=>x.kind==='bed')||!fixtures.some(x=>x.kind==='private-sanitary-zone')||fixtures.some(x=>!inside(x.rect,r)||!inside([x.rect[0]+x.rect[2],x.rect[1]+x.rect[3]],r)))return blocked('fixture-geometry-unverified');
 const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
 // Explicit private candidate furniture only: no replacement/removal of
 // source bed/bath, no wall/door/common-space edits, <=4 bounded overlays.
 if(!Array.isArray(shadowFurniture)||shadowFurniture.length>4)return blocked('candidate-furniture-limit');
 const extra=[];
 for(const f of shadowFurniture){
  const rr=f?.rect;
  if(!['candidate-desk','candidate-storage'].includes(f?.kind)||!Array.isArray(rr)||rr.length!==4||!rr.every(Number.isFinite)||rr[2]<12||rr[3]<12||rr[2]>48||rr[3]>48||
   !inside([rr[0]-8,rr[1]-8],r)||!inside([rr[0]+rr[2]+8,rr[1]+rr[3]+8],r)||[...fixtures,...extra].some(q=>overlap(rr,q.rect)))return blocked('candidate-furniture-placement-unverified');
  extra.push({kind:f.kind,rect:rr.slice()});
 }
 const layout={width:r[2],height:r[3],fixtures:[...fixtures,...extra].map(f=>({kind:f.kind,bounds:[f.rect[0]-r[0],f.rect[1]-r[1],f.rect[2],f.rect[3]]}))};
 const walk=q=>canWalkIndependentStudio({layout},...local(q,r),urbanInteriorDesignAuthority);
 const d=room.door,n=[d[0]===r[0]?1:d[0]===r[0]+r[2]?-1:0,d[1]===r[1]?1:d[1]===r[1]+r[3]?-1:0];
 if(Math.abs(n[0])+Math.abs(n[1])!==1)return blocked('door-wall-orientation-unverified');
 // Door wall segment is the actual opening, width32 from plan. Only
 // approach normal to the exact verified portal center, then native walk.
 const entry=[d[0]+n[0]*8,d[1]+n[1]*8],opening=sample(d,entry);
 if(extra.some(f=>opening.some(q=>inside(q,[f.rect[0]-6,f.rect[1]-6,f.rect[2]+12,f.rect[3]+12]))))return blocked('candidate-furniture-door-clearance');
 if(Math.min(portal.rect[2],portal.rect[3])!==8||Math.max(portal.rect[2],portal.rect[3])!==32||!walk(entry)||opening.some(q=>!inside(q,r)))return blocked('candidate-opening-blocked');
 const key=q=>q.join(','),queue=[entry],prev=new Map([[key(entry),null]]),points=new Map([[key(entry),entry]]),targets={};
 const dist=(q,b)=>Math.hypot(Math.max(b[0]-q[0],0,q[0]-b[0]-b[2]),Math.max(b[1]-q[1],0,q[1]-b[1]-b[3]));
 for(let i=0;i<queue.length&&i<12000;i++){
  const q=queue[i];
  for(const f of fixtures)if(!targets[f.kind]&&dist(q,f.rect)>=6&&dist(q,f.rect)<=24)targets[f.kind]=q;
  for(const [x,y] of [[4,0],[-4,0],[0,4],[0,-4]]){const z=[q[0]+x,q[1]+y],k=key(z);if(prev.has(k)||!sample(q,z).every(walk))continue;prev.set(k,key(q));points.set(k,z);queue.push(z);}
  if(targets.bed&&targets['private-sanitary-zone'])break;
 }
 if(!targets.bed||!targets['private-sanitary-zone'])return blocked('candidate-fixture-approach-not-connected');
 const pathTo=q=>{const a=[];for(let k=key(q);k!==null;k=prev.get(k))a.push(points.get(k));return a.reverse();};
 const bed=pathTo(targets.bed),bath=pathTo(targets['private-sanitary-zone']),steps=[
  {kind:'candidate-room-opening',path:opening},
  {kind:'candidate-bed-approach',path:bed},
  {kind:'candidate-sanitary-approach',path:bed.slice().reverse().concat(bath.slice(1))},
  {kind:'candidate-return-same-room-entry',path:bath.slice().reverse()},
  {kind:'candidate-exit-same-room-opening',path:opening.slice().reverse()}
 ];
 if(steps.slice(1,-1).some(s=>s.path.some(q=>!walk(q)))||steps.slice(0,-1).some((s,i)=>!eq(s.path.at(-1),steps[i+1].path[0])))return blocked('candidate-room-path-unverified');
 const world=q=>[w.floorWorld.origin[0]+q[0],w.floorWorld.origin[1]+q[1]],worldDoor=world(d);
 if(!eq(floor.worldGeometry.parts.find(q=>q.homeId===homeId)?.door,worldDoor))return blocked('old-door-mismatch');
 const result={status:'candidate-room-walk-only',homeId,floor:floor.floor,candidateFloorDigest:floor.candidateFloorDigest,originalRoomDoor:worldDoor,steps:steps.map(s=>({...s,path:s.path.map(world)})),fixturesApproachable:true,...(extra.length?{shadowFurniture:extra,shadowFurnitureOnly:true,actualFireEgressVerified:null}:{}),...authority};
 return {...result,roomWalkDigest:hash(result)};
}
export function candidateRoomWalkAt(walk,cursor){
 if(!walk?.roomWalkDigest||!Number.isSafeInteger(cursor)||cursor<0||cursor>walk.steps.length)return blocked('candidate-room-cursor-unverified');
 const {roomWalkDigest,...rest}=walk;if(hash(rest)!==roomWalkDigest)return blocked('candidate-room-digest-unverified');
 return {status:'candidate-room-walk-cursor-only',cursor,complete:cursor===walk.steps.length,kind:cursor?walk.steps[cursor-1].kind:'candidate-room-door',point:cursor?walk.steps[cursor-1].path.at(-1):walk.originalRoomDoor,nextKind:walk.steps[cursor]?.kind??null,roomWalkDigest,...authority};
}

// Every source district is represented even when no candidate exists. Counts
// distinguish verified local fixture paths from reachable public candidate
// doors; neither count establishes a formal occupancy or actual service.
export function surveyCandidateRoomWalks(map,archive,records,{options={},readExact=readExactCandidateRoomPlan}={}){
 const reviewByDoor=new Map(records.map(x=>[x.review.door,x.review]));
 if(reviewByDoor.size!==records.length)throw Error('duplicate source building');
 const districts=archive.districts.map(d=>{
  const row={district:d.district,sourceBuildings:d.data.sourceBuildings,reviewOnlyCandidateFloors:0,candidateRoomDoors:0,verifiedLocalRoomWalks:0,blockedLocalRoomWalks:0,noObservedConflictRoomWalks:0,actualRoomAccess:null,mayActivate:false};
  for(const group of d.data.buildings){
   const review=reviewByDoor.get(group.door);if(!review)throw Error('candidate source building missing');
   for(const f of group.floors){
    row.reviewOnlyCandidateFloors++;
    const exact=readExact(map,review,group,f.floor,options);
    for(const homeId of f.oldKeys){row.candidateRoomDoors++;const w=buildCandidateRoomWalk(group,exact,homeId);
     if(w.roomWalkDigest){row.verifiedLocalRoomWalks++;if(!f.observedGeometricConflict)row.noObservedConflictRoomWalks++;}
     else row.blockedLocalRoomWalks++;
    }
   }
  }
  return row;
 });
 return {scope:'candidate-room-walk-survey-v1',districts,actualRoomAccess:null,mayActivate:false};
}
