// Read-only threshold projection. Called only with a reply validated by the original
// authenticated street owner, and the viewer’s own CURRENT public ground-floor visit.
// A model shopping interval is not a customer, receipt, sale, or permission to enter.
import {sampleAnonymousCurrentStreetPlan} from './city2d-anonymous-current-street-overlay.js?v=retail-current-model-v1-shopReturn-v1';
import {sameRevision} from './city2d-map-contract.js?v=w63owner3-nation296';
import {floorClear,clip} from './city2d-rebuild-physics.js';
import {createFloorVisit} from './city2d-rebuild-floor.js?v=w63owner3-nation296';
import {contains} from './city2d-rebuild-block.js?v=w63owner3-nation296';
import {isRetailStore} from './city2d-rebuild-services.js?v=w63owner3-nation296';
import {metre} from './city2d-grid.js';
const time=Number.isSafeInteger, point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
// The same previously admitted model shopping interval can include a lawful
// public-area walk inside this exact measured ground floor. This is VISUAL
// model routing only: no new resident, actual presence, entitlement, stock,
// purchase, or visit record. The original foyer remains the short-window,
// unverified-layout and unreachable-public-room fallback.
const publicKinds=new Set(['sales','produce','reading','seating']);
const PUBLIC_ROUTE='sealed-model-retail-public-route-v1',publicRoom='public-retail-area';
const routeCache=new WeakMap(),MAX_ROOMS=24,MAX_FIXTURES=256,MAX_WALLS=160,MAX_ROUTES=12,MAX_ROUTE_TRIES=16,MIN_DWELL_MS=150000;
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const finiteRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const samePlan=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function immutable(o,seen=new WeakSet()){
 if(o===null||typeof o!=='object')return true;
 if(!Object.isFrozen(o))return false;
 if(seen.has(o))return true;
 seen.add(o);return Object.values(o).every(x=>immutable(x,seen));
}
function checkedRoutes(spec,plan,venue){
 if(!isRetailStore(spec)||typeof venue!=='string'||!venue||!plan||!point(plan.entry)||
    !Array.isArray(plan.rooms)||plan.rooms.length>MAX_ROOMS||!Array.isArray(plan.walls)||plan.walls.length>MAX_WALLS||
    !Array.isArray(plan.fixtures)||plan.fixtures.length>MAX_FIXTURES||
    !Number.isFinite(spec.frontage)||!Number.isFinite(spec.depth)||spec.frontage>192*metre||spec.depth>192*metre||
    !plan.rooms.every(r=>r&&typeof r.id==='string'&&finiteRect(r.rect)&&point(r.door)&&point(r.point)))return [];
 const cached=routeCache.get(plan);
 if(cached?.spec===spec&&cached.venue===venue)return cached.rows;
 const [x,y]=plan.entry,foyer=[x,y-2*metre];
 if(!floorClear(spec,plan,plan.entry,foyer))return [];
 // Reuse the native floor's actual path planner against the same exact
 // public plan. The planner holds a private ephemeral viewpoint only;
 // it is never the user's visit or server-authorized position.
 const visit=createFloorVisit({lot:{id:venue,spec},level:1,point:foyer});
 if(!visit||!samePlan(visit.pose().plan,plan))return [];
 const forbidden=plan.rooms.filter(r=>!publicKinds.has(r.kind)),rows=[];
 const allowed=(a,b)=>floorClear(spec,plan,a,b)&&!forbidden.some(r=>clip(r.rect,a,b,8));
 let attempts=0;
 for(const room of plan.rooms){
  if(attempts>=MAX_ROUTE_TRIES||rows.length>=MAX_ROUTES)break;
  if(!publicKinds.has(room.kind))continue;
  const [dx,dy]=room.door,normal=Math.sign(room.point[1]-dy);
  if(!normal)continue;
  // Deterministic actual measured aisle/room targets. Never infer an
  // unknown tenant's shop, a stocked shelf, or the worker's counter.
  const targets=[[dx,dy+normal*2*metre],room.point,[dx,dy+normal*metre],
    [room.rect[0]+room.rect[2]*.25,room.point[1]],
    [room.rect[0]+room.rect[2]*.75,room.point[1]]];
  let accepted=0;
  for(const target of targets){
   if(accepted>=2||rows.length>=MAX_ROUTES||attempts>=MAX_ROUTE_TRIES)break;
   if(!contains(room.rect,...target,-8)||!allowed(target,target))continue;
   attempts++;const tail=visit.planTo(...target);
   if(!Array.isArray(tail)||tail.length<2||tail.length>24||!tail.every(point)||
      !same(tail[0],foyer)||!same(tail.at(-1),target))continue;
   const pts=[plan.entry.slice(),...tail.map(p=>p.slice())];
   if(!pts.slice(1).every((p,i)=>dist(p,pts[i])>0&&allowed(pts[i],p)))continue;
   const lengths=[0];
   for(let i=1;i<pts.length;i++)lengths.push(lengths.at(-1)+dist(pts[i-1],pts[i]));
   const total=lengths.at(-1),legMs=Math.ceil(total/(2*metre)*100000);
   if(!Number.isFinite(total)||total<=2*metre||total>96*metre||!time(legMs))continue;
   const key=JSON.stringify([venue,room.id,pts]);
   if(key.length>2048||rows.some(r=>r.key===key))continue;
   rows.push({key,roomId:room.id,pts,lengths,total,legMs});accepted++;
  }
 }
 // The actual native visit owns deeply frozen plan/spec objects. Never
 // cache a mutable test/alternate floor or stale permission geometry.
 if(immutable(plan)&&immutable(spec))routeCache.set(plan,{spec,venue,rows});
 return rows;
}
function idHash(id){let n=2166136261;for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n;}
// Pure geometry/time illustration. It never admits a packet or any actual actor.
export function sampleRetailPublicRoute({spec,plan,venue,id,windowMs,elapsedMs}){
 if(!/^anon-model-[0-9a-f]{64}$/.test(id)||!time(windowMs)||windowMs<=0||windowMs>14400000||
    !time(elapsedMs)||elapsedMs<0||elapsedMs>=windowMs)return null;
 const rows=checkedRoutes(spec,plan,venue).filter(r=>2*r.legMs+MIN_DWELL_MS<=windowMs);
 if(!rows.length)return null;
 const r=rows[idHash(id)%rows.length],out=elapsedMs<r.legMs,back=elapsedMs>=windowMs-r.legMs;
 const f=out?elapsedMs/r.legMs:back?(windowMs-elapsedMs)/r.legMs:1,d=f*r.total;
 let k=1;while(k<r.lengths.length-1&&r.lengths[k]<d)k++;
 const a=r.pts[k-1],b=r.pts[k],segment=r.lengths[k]-r.lengths[k-1],g=(d-r.lengths[k-1])/segment;
 const x=a[0]+(b[0]-a[0])*g,y=a[1]+(b[1]-a[1])*g;
 if(!floorClear(spec,plan,[x,y]))return null;
 const step=out||back?Math.sin(d/(2*metre)*5*Math.PI)*Math.min(1,d/(metre*.25),(r.total-d)/(metre*.25))*(back?-1:1):0;
 const heading=Math.atan2((b[0]-a[0])*(back?-1:1),(b[1]-a[1])*(back?-1:1));
 return {x,y,phase:out?'entering':back?'leaving':'in-public-area',walkStep:step,heading,
  room:publicRoom,publicTargetRoomId:r.roomId,positionAuthority:PUBLIC_ROUTE,routeProof:r.key,windowMs,elapsedMs};
}
// The independent first-person painter may accept only a point that its
// actual same floor and original deterministic model proof re-derive. The
// complete original receipt/window admission stays in the caller above.
export function verifiedRetailPublicModel(spec,plan,venue,p){
 try{
  if(p?.positionAuthority!==PUBLIC_ROUTE||p.room!==publicRoom||p.venue!==venue)return false;
  const q=sampleRetailPublicRoute({spec,plan,venue,id:p.id,windowMs:p.windowMs,elapsedMs:p.elapsedMs});
  if(!q)return false;
  return ['x','y','walkStep','heading'].every(k=>Number.isFinite(p[k])&&Math.abs(p[k]-q[k])<1e-7)&&
   ['phase','publicTargetRoomId','routeProof'].every(k=>p[k]===q[k]);
 }catch{return false}
}

// Distances are in game coordinates, with a virtual (not measured) two-metre foyer walk.
// The path is verified against the actual first-floor entry, walls and all fixtures.
export function projectSealedShopThreshold({packet,plan,lot,floor,view}={}){
 try{
  if(packet?.ok!==true||packet.available!==true||packet.source!=='anonymous-current-street-scene-v1'||
     packet.modelOnly!==true||packet.formalPresence!==false||packet.formalWrites!==0||
     packet.modelPopulation!==25000000||packet.actualAttendance!==null||packet.actualPositions!==null||
     !time(packet.sealSequence)||packet.sealSequence<1||!time(packet.sealAsOfWorldMs)||
     !time(packet.scope?.epochAt)||packet.sealAsOfWorldMs<packet.scope.epochAt||
     packet.scope.topologyRevision!==parseInt(packet.pin?.manifestDigest?.slice(0,13),16)||
     packet.mode!=='live-v1'||view?.mode!=='live-v1'||view.scene!=='floor'||view.active!==true||
     typeof view.viewerScope!=='string'||!view.viewerScope||view.viewerScope!==packet.viewerScope||
     !sameRevision(view.pin,packet.pin)||view.district!==packet.district||view.city!==plan.city||
     view.epochId!==packet.scope.epochId||view.epochAt!==packet.scope.epochAt||
     view.sealSequence!==packet.sealSequence||view.sealAsOfWorldMs!==packet.sealAsOfWorldMs||
     !time(view.worldMs)||!time(packet.worldMs)||packet.worldMs<packet.sealAsOfWorldMs||
     view.worldMs<packet.worldMs||view.worldMs-packet.sealAsOfWorldMs>300000||
     !Array.isArray(packet.plans)||!Array.isArray(packet.retailStays??[])||
     packet.plans.length+(packet.retailStays?.length??0)>8)return null;
  const stay=packet.retailStays?.includes(plan)&&plan?.source==='anonymous-sealed-retail-stay-v1';
  if(stay){
   if(plan.modelOnly!==true||plan.formalPresence!==false||plan.formalPurchase!==false||
      plan.confirmedVisit!==false||plan.district!==packet.district||plan.city!==view.city||
      plan.epochId!==packet.scope.epochId||plan.epochAt!==packet.scope.epochAt||plan.topologyRevision!==packet.scope.topologyRevision||
      plan.sealSequence!==packet.sealSequence||plan.sealAsOfWorldMs!==packet.sealAsOfWorldMs||
      !/^anon-model-[0-9a-f]{64}$/.test(plan.modelId)||plan.ordinal!==undefined||plan.cid!==undefined||
      plan.registeredCid!==undefined)return null;
  }else if(!packet.plans.includes(plan)||plan?.intent!=='shopping'||
    !sampleAnonymousCurrentStreetPlan(plan,packet,packet.sealAsOfWorldMs))return null;
  const w=plan.retailWindow;
  if(!w||w.kind!=='sealed-model-shopping-window-v1'||w.modelOnly!==true||w.confirmedVisit!==false||
     w.formalPurchase!==false||!time(w.enteredWorldMs)||!time(w.leftWorldMs)||w.enteredWorldMs<view.epochAt||
     w.leftWorldMs<=w.enteredWorldMs||w.leftWorldMs-w.enteredWorldMs>14400000||
     (stay?(packet.sealAsOfWorldMs<w.enteredWorldMs||packet.sealAsOfWorldMs>=w.leftWorldMs):
      plan.direction==='outbound'?plan.endWorldMs!==w.enteredWorldMs:plan.startWorldMs!==w.leftWorldMs)||
     view.worldMs<w.enteredWorldMs||view.worldMs>=w.leftWorldMs)return null;
  if(!lot||view.venue!==lot.id||lot.district!==view.district||(stay?plan.venue:plan.destination.venue)!==lot.id||
     !isRetailStore(lot.spec)||!same(lot.point,(stay?plan.door:plan.pathPoints.at(-1)))||!same(lot.sidewalk,(stay?plan.sidewalk:plan.pathPoints.at(-2)))||
     view.level!==1||!floor||floor.level!==1||!isRetailStore(floor.spec)||
     floor.spec.type!==lot.spec.type||floor.spec.frontage!==lot.spec.frontage||floor.spec.depth!==lot.spec.depth||
     !point(floor.plan?.entry)||!Array.isArray(floor.plan.walls)||!Array.isArray(floor.plan.fixtures))return null;
  const a=floor.plan.entry,b=[a[0],a[1]-2*metre];
  if(!floorClear(floor.spec,floor.plan,a,b))return null;
  let publicPose=null;
  try{publicPose=sampleRetailPublicRoute({spec:floor.spec,plan:floor.plan,venue:lot.id,id:plan.modelId,
   windowMs:w.leftWorldMs-w.enteredWorldMs,elapsedMs:view.worldMs-w.enteredWorldMs})}catch{/* original verified foyer remains */}
  if(publicPose)return {id:plan.modelId,venue:lot.id,level:1,...publicPose,
   source:'sealed-model-retail-threshold-v1',modelOnly:true,formalPresence:false,
   confirmedVisit:false,formalPurchase:false,solid:false,interactable:false};
  const interval=Math.min(100000,(w.leftWorldMs-w.enteredWorldMs)/2);
  const from=view.worldMs-w.enteredWorldMs,to=w.leftWorldMs-view.worldMs;
  const f=Math.min(1,from/interval,to/interval);
  const phase=from<interval?'entering':to<=interval?'leaving':'in-foyer';
  // Cosmetic stride derives only from this original bounded two-metre
  // walk, not wall time or a new route. Gracefully rest at both ends.
  const walkStep=phase==='in-foyer'?0:Math.sin(f*5*Math.PI)*Math.min(1,f*8,(1-f)*8)*(phase==='entering'?1:-1);
  return {id:plan.modelId,venue:lot.id,level:1,room:'public-retail-foyer',x:a[0],y:a[1]+(b[1]-a[1])*f,
   phase,walkStep,source:'sealed-model-retail-threshold-v1',
   modelOnly:true,formalPresence:false,confirmedVisit:false,formalPurchase:false,solid:false,interactable:false};
 }catch{return null}
}
