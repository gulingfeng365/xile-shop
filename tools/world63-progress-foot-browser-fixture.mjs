import {region,simulate,width,originY} from '../site/city2d-region.js';import {expand} from '../site/city2d-roam.js';import {blocker} from '../site/city2d-geometry.js';import {pedestrianRoadPlace,pedestrianWalkingPenalty,surveyedCurbExit,surveyedZebraExit} from '../site/city2d-streets.js';import {occupiedLanding,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';import {address} from '../site/city2d-jobs.js';import {markedDetour,frontageWalk,outwardFootSegment,nextFootSegment,findFootPath,roadsideWalkingPath,localMarkedCrossing,preferPedestrianPath,buildingDoorDetour,localFootObstacleDetour,journeyGuide,createProgressFootQueue} from '../site/city2d-journey-guide.js';import {UI_PATH_SLICE_MS} from '../site/city2d-path-budget.js';
const out=document.getElementById('result'),hud=document.getElementById('route-status'),world=region(simulate(0));expand(world,0,()=>{},false);const addr=address(0,7),t=world.at(addr.i*width+420,originY(addr.j)+220),door=t.stops[addr.id],target={x:door[0],y:door[1],mode:'步行',name:door[2]};
const roadBodies=[],roadWalkers=[],outerCrossings=[],watching=false,world63OwnerPlay=true,silverRightSurvey={relevant:()=>false};
let x,y,nav,path=[],curbEgressPath,waypoint=null,status='',clock=0,segments=0,checked=0,exposure=0,length=0,waiting=0,blocked=0,slices=0;
const refresh=()=>{},walkable=(a,b)=>!blocker('street',a,b,world,true),route=(u,v,o)=>findFootPath([x,y],[u,v],{width:world.w,...o}),roadPlace=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),walkCost=(u,v)=>pedestrianWalkingPenalty(world.at(u,v),u,v);
const footEscapeQueue=createProgressFootQueue();
const footEscapeContext=target=>({owner:waypoint,scene:world,from:[x,y],target});
function startFootSegment(target){
 if(watching)stopWatching();
 const from=[x,y],exactBusPoint=target.exactBusPoint??target.exactFootPoint??target.station?.point?.exactBusPoint??target.station?.point?.exactFootPoint;
 // Match the swept walking hull. A wide safety expansion here can seal
 // real, walkable gaps between a bus, bicycle racks and a wall.
 const occupied=(i,j)=>roadBodies.some(b=>{
  if(b.level==='underpass')return false;
  const dx=i-b.x,dy=j-b.y;
  return Math.abs(dx*b.c+dy*b.s)<=b.halfLength+7&&Math.abs(dy*b.c-dx*b.s)<=b.halfWidth+7
 });
 const passable=(i,j)=>walkable(i,j)&&!occupied(i,j);
 const groundPassable=(a,b,u,v)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
  for(let i=1;i<=n;i++)if(!walkable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
  return true
 };
 const edgePassable=(a,b,u,v)=>!pedestrianVehicleBlocked(roadBodies,a,b,u,v)&&groundPassable(a,b,u,v);
 // A bus can sweep over someone standing on a narrow verge. Leave its
 // expanded envelope by the first swept opening, then retry the same trip
 // from the real feet. Never loosen either collision map or the door radius.
 const atVehicle=(i,j)=>occupiedLanding(roadBodies,i,j);
 if(atVehicle(...from)){
  const lead=outwardFootSegment(from,{walkable,occupied:atVehicle,edgePassable});
  if(!lead)return null;
  nav='';path=lead;refresh();return path;
 }
 const roadPlace=(i,j)=>pedestrianRoadPlace(world.at(i,j),i,j);
 const walkCost=(i,j)=>pedestrianWalkingPenalty(world.at(i,j),i,j);
 const avoidLane=(point,keepOnSide=false)=>roadsideWalkingPath(from,point,{roadPlace,edgePassable,keepOnSide});
 // A continuous short finish avoids snapping to a cell outside the real
 // arrival radius. Use the same collision predicate, never a teleport.
 const remaining=Math.hypot(target.x-x,target.y-y);
 // A station frontage can exhaust every synchronous slice at the same
 // fixed obstruction. Only the current verified metro entrance may use
 // the resumable pavement search. This never changes the final gate.
 const point=target.station?.point??target;
 const gate=world63OwnerPlay&&exactBusPoint&&remaining>24&&remaining<=1350&&
  typeof point.id==='string'&&point.id.startsWith('metro-')&&!point.walkingProof&&!target.walkingProof&&
  autoTrip?.state==='metro-approach'&&autoTrip.metro&&autoTrip.from===target.name&&
  autoTrip.scope&&autoTrip.scope===society?.visualReturnScope()&&!society.sessionRejected()&&metroStreetGate(autoTrip.from);
 const metroApproach=gate&&gate.id===point.id&&gate.x===target.x&&gate.y===target.y;
 const escapeEligible=world63OwnerPlay&&(target.mode??waypoint?.mode)==='步行'&&(!exactBusPoint&&remaining>320||metroApproach);
 const escapeContext=footEscapeContext(target);
 const queuedEscape=escapeEligible?footEscapeQueue.take(escapeContext):null;
 if(queuedEscape?.pending)return null;
 // A completed result is single-use. A new pedestrian can invalidate it
 // before the first step. Keep this result for the current tick so only
 // the guide's normal delayed retry can start another bounded search.
 if(metroApproach&&queuedEscape)footEscapeQueue.reset();
 if(queuedEscape?.path?.length){
  const p=queuedEscape.path;
  if(p.every((q,i)=>edgePassable(...(i?p[i-1]:from),...q)&&!pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),...(i?p[i-1]:from),...q))){
   nav='';path=p;refresh();return path
  }
 }
 if(remaining>.01&&remaining<24&&edgePassable(x,y,target.x,target.y)){
  nav='';path=[[target.x,target.y]];refresh();return path
 }
 // Start and retry use the same surveyed path owner. A blocked zebra
 // waits for clearance instead of skipping to another unmarked crossing.
 const surveyed=world63OwnerPlay&&silverRightSurvey.relevant(target.x,target.y)
  ?silverRightWalkFor(target,{world,from,scope:society?.visualReturnScope(),berth:silverRightPlatform(silverRightBus.stops[0].name)})
  :null;
 // An interrupted long route can leave feet on a real zebra. Finish
 // the swept short exit onto its connected pavement, keeping the verified
 // walking proof/target for the next normal continuation.
 if(world63OwnerPlay&&!exactBusPoint&&!surveyed&&remaining>320&&
    (target.mode??waypoint?.mode)==='步行'&&['zebra','road'].includes(roadPlace(...from))){
  const exit=surveyedZebraExit(world.at(x,y),from,{groundPassable,nearbyRoad:true,
   edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});
  if(exit){
   if(exit.waiting)return null;
   nav='';curbEgressPath=path=exit.approach?[exit.approach,exit.point]:[exit.point];refresh();return path;
  }
 }
 // An actual short marked crossing takes precedence over the generic
 // grid and its direct fallback. Keep authored bus/bridge approaches.
 if(world63OwnerPlay&&!exactBusPoint&&!surveyed&&(target.mode??waypoint?.mode)==='步行'){
  const marked=localMarkedCrossing(from,[target.x,target.y],{roadPlace,groundPassable,edgePassable});
  if(marked){
   if(marked.waiting)return null;
   nav='';path=marked.path;refresh();return path;
  }
 }
 if(!walkable(x,y)){
  for(const radius of [6,12,18,28]){
   let snapped=null;
   for(const [dx,dy] of [[radius,0],[-radius,0],[0,radius],[0,-radius],[radius,radius],[-radius,-radius]]){
    if(walkable(x+dx,y+dy)&&edgePassable(x,y,x+dx,y+dy)){snapped=[x+dx,y+dy];break}
   }
   if(snapped){nav='';path=[snapped];refresh();return path}
  }
 }
 const proof=surveyed??target.walkingProof??target.station?.point?.walkingProof;
 // Match only an actual mapped destination door, never a synthetic
 // station/marker; the collision engine validates the entire detour.
 if(!exactBusPoint&&!surveyed&&remaining<900){
  const door=Object.values(world.at(target.x,target.y)?.stops??{}).find(q=>
   Array.isArray(q)&&q[0]===target.x&&q[1]===target.y&&Array.isArray(q[4]));
  if(door&&world63OwnerPlay&&!proof&&remaining<=420&&
     (target.mode??waypoint?.mode)==='步行'&&waypoint?.station?.point?.personalWalk===true){
   const walkers=roadWalkers.concat(outerCrossings);
   const local=localFootObstacleDetour(from,[target.x,target.y],{roadPlace,groundPassable,
    edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(walkers,a,b,u,v)});
   if(local){if(local.waiting)return null;nav='';curbEgressPath=path=local.path;refresh();return path}
  }
  const detour=door&&buildingDoorDetour(from,[target.x,target.y],door[4],{roadPlace,edgePassable});
  if(detour){nav='';path=detour;refresh();return path}
 }
 if(proof){
  const next=nextProvenWalkingChunk(proof,from,{edgePassable,passable,preserveWaypoints:!!surveyed,
   preferPath:points=>preferPedestrianPath(from,points,{roadPlace,edgePassable,
    plan:point=>route(...point,{cell:12,maxNodes:1300,passable,edgePassable,
      costAt:(i,j)=>60*walkCost(i,j),deadline:performance.now()+UI_PATH_SLICE_MS})}),
   detour:point=>avoidLane(point)??route(...point,{cell:10,maxNodes:1300,passable,edgePassable,costAt:(i,j)=>50*walkCost(i,j)})});
  if(next){nav='';path=next;refresh();return next}
  // A retry can strand the walker at a vehicle-blocked bend. Within
  // local range use the same swept curb planner as a resumed approach.
  // Keep authored crossings and all other itineraries on their proof.
  const curb=target.station?.point;
  if(surveyed||!curb?.exactBusPoint||remaining>1350||autoTrip?.state!=='approach'||
     autoTrip.leg?.from!==target.name||curb.x!==target.x||curb.y!==target.y||
     !autoTrip.scope||autoTrip.scope!==society?.visualReturnScope()||society.sessionRejected())return null;
 }
 let walkDeadline=performance.now()+UI_PATH_SLICE_MS;
 const planner=(cell,maxNodes)=>(u,v)=>{
  if(!walkable(u,v))return null;
  const final=u===target.x&&v===target.y,exact=exactBusPoint&&final;
  const verge=avoidLane([u,v],!final);
  if(verge)return verge;
  const points=route(u,v,{maxNodes,cell,passable,edgePassable,deadline:walkDeadline,costAt:(i,j)=>5*cell*walkCost(i,j)});
  if(!points.length||(!exact&&cell<=10))return points;
  // Grid path endpoints can be several units short of the selected curb.
  // Keep the final metres on foot; do not widen the actual bus door check.
  const end=points.at(-1);
  return edgePassable(end[0],end[1],u,v)?[...points,[u,v]]:null
 };
 const wideRetry=world63OwnerPlay&&(target.mode??waypoint?.mode)==='步行'&&!exactBusPoint&&remaining>320;
 if(wideRetry){
  const crossing=markedDetour(from,target,{roadPlace,clear:(a,b,u,v)=>
   edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});
  if(crossing){nav='';curbEgressPath=path=crossing;refresh();return path}
 }
 let next=null,timedOut=false;
 for(let slice=0;slice<4&&!next;slice++){
  walkDeadline=performance.now()+UI_PATH_SLICE_MS;
  const plannerBudget=(cell,maxNodes)=>(u,v)=>{
   if(performance.now()>walkDeadline){timedOut=true;return null}
   return planner(cell,maxNodes)(u,v);
  };
  // A second identical 10-unit search exhausts the same node budget at
  // long building fronts. Try wider grids within the existing four slices.
  // Every edge is still swept at two-unit intervals, including the last
  // link to the real door. Keep exact transit and short approaches intact.
  const cell=wideRetry?[10,20,30,10][slice]:10;
  // A long search can consume every slice before a near detour is tried.
  // Reserve the final repeated grid for a short, swept leg in that case.
  let maxSpan=1350;
  if(wideRetry&&slice===3&&timedOut){
   // When a fixed obstacle blocks the very first stride, stop the
   // near search before the next lane. Its queue can exhaust this slice
   // even though there is a clear path around the obstacle at our feet.
   const stride=10/remaining;
   maxSpan=walkable(x+(target.x-x)*stride,y+(target.y-y)*stride)?260:96;
  }
  const ordinary=nextFootSegment({from,target,maxSpan,plan:plannerBudget(cell,900)});
  // Use finer coordinates only to get through the immediate bottleneck,
  // never to expand an entire distant leg. Motion still uses normal steer().
  next=ordinary??(performance.now()>walkDeadline?null:nextFootSegment({from,target,maxSpan:260,plan:plannerBudget(2,700)}));
  if(!next&&performance.now()<=walkDeadline)timedOut=false;
  if(!next&&!timedOut&&(!wideRetry||slice>=2))break;
 }
 if(next){
  // Prefer a safe existing waypoint near the end of an intermediate long
  // leg rather than parking the next planning cycle in an ordinary lane.
  // No path is invented: only trim an already swept suffix, up to 192u,
  // and preserve meaningful progress. Keep exact approaches unchanged.
  if(wideRetry&&next.length>1&&roadPlace(...next.at(-1))==='road'){
   let tail=0;
   for(let i=next.length-2;i>=0;i--){
    tail+=Math.hypot(next[i][0]-next[i+1][0],next[i][1]-next[i+1][1]);
    if(tail>192)break;
    if(roadPlace(...next[i])==null&&remaining-Math.hypot(target.x-next[i][0],target.y-next[i][1])>=16){
     next=next.slice(0,i+1);break
    }
   }
  }
  // Once off the old polyline, never lead the walker back to that bend.
  if(proof)delete target.station.point.walkingProof;
  nav='';path=next;refresh();return next
 }
 if(proof)return null;
 // A long walk whose bounded search exhausted can still have a genuine
 // connected frontage. Use that swept pavement continuation before the
 // unsurveyed 28-unit bearing step, which can drift into a vehicle lane.
 if(wideRetry){
  const side=frontageWalk(from,target,{roadPlace,clear:(a,b,u,v)=>
   edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});
  if(side){nav='';path=side;refresh();return path}
 }
 if(escapeEligible&&(!metroApproach||remaining>320||!edgePassable(x,y,target.x,target.y))){
  // Static wall/frontage traps need not have a directly aligned candidate.
  // Persist a local, swept search across movement ticks instead of
  // burning each 14ms deadline on the same straight-line candidates.
  if(!queuedEscape&&footEscapeQueue.request(escapeContext,{passable:walkable,metroApproach,
    edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),a,b,u,v),
    roadPlace,walkCost}))return null
 }
 if(remaining>1){
  const step=Math.min(28,remaining),nx=x+(target.x-x)/remaining*step,ny=y+(target.y-y)/remaining*step;
  if(edgePassable(x,y,nx,ny)){nav='';path=[[nx,ny]];refresh();return path}
 }
 if(!world63OwnerPlay||exactBusPoint)return null;
 // Both radial bands can land entirely inside buildings even when the
 // player can reach the footway directly. Exit this road, then replan the
 // original destination on foot from that verified, exact curb.
 const exit=surveyedCurbExit(world.at(x,y),from,target,(a,b,u,v)=>
  edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v));
 if(!exit)return null;
 nav='';curbEgressPath=path=[exit];refresh();return path
}

function check(b,s){if(!b)throw Error(s)} const pause=()=>new Promise(r=>setTimeout(r,0));
const guide=journeyGuide({atPlatform:()=>Math.hypot(x-target.x,y-target.y)<16,canWalk:()=>true,currentPosition:()=>[x,y],startWalk:startFootSegment,continueWalk:startFootSegment,segmentEnded:p=>p===path&&!p.length,walkActive:p=>p===path&&p.length,stopWalk:p=>{if(p===path)path=[]},setMarker:m=>{waypoint=m},clearMarker:m=>{if(m===waypoint)waypoint=null},publish:s=>{status=s?.state??'';hud.textContent=status;if(status==='waiting')waiting++;if(status==='blocked')blocked++},blockedRetryDelay:6000,blockedRetryLimit:Infinity,planningPending:p=>footEscapeQueue.pending(footEscapeContext(p)),advancePlanning:p=>{slices++;return footEscapeQueue.advance(footEscapeContext(p))},now:()=>clock});
try{
 const qs=new URLSearchParams(location.search),short=qs.get('short')==='1';[x,y]=short?[7907773.440810742,8368227.42139838]:[7908020,8368600];const origin=[x,y],beg=performance.now();
 guide.start({name:target.name,point:{x:target.x,y:target.y,personalWalk:true}},'步行',target,{retryObstructions:true});
 let ticks=0;while(status!=='arrived'&&ticks++<14000){clock+=250;guide.tick();if(path.length){segments++;for(const b of [...path]){let a=[x,y],d=Math.hypot(b[0]-x,b[1]-y);for(let i=1,n=Math.max(1,Math.ceil(d/2));i<=n;i++){const u=a[0]+(b[0]-a[0])*i/n,v=a[1]+(b[1]-a[1])*i/n;check(walkable(u,v),'solid collision on actual swept path');if(roadPlace(u,v)==='road')exposure+=d/n;checked++;x=u;y=v}length+=d;path.shift()}if(short&&segments>=3)break}
  if(ticks%32===0||status==='waiting')await pause();
 }
 check(short?segments>=3:status==='arrived','not reached '+status+' '+Math.hypot(x-target.x,y-target.y));check(waiting>=1&&slices>=1,'no actual resumed planning');check(exposure/length<.15,'ordinary roadway exposure too high');
 out.textContent='PASS '+JSON.stringify({start:origin,final:[x,y],segments,checked,waiting,blocked,slices,routeLength:length,ordinaryRoadExposure:exposure,remaining:Math.hypot(x-target.x,y-target.y),elapsedMs:performance.now()-beg,view:innerWidth,full:!short});
}catch(e){out.textContent='FAIL '+e.stack}
