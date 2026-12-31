function* surveyBoardingWalk(a,b,{width,passable,roadway,walkCost=roadway,sliceMs=5}){
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function clear(x,y,u,v){
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/3));
  for(let i=1;i<=n;i++)if(!passable(x+(u-x)*i/n,y+(v-y)*i/n))return false;
  return true;
 }
 if(!passable(a.x,a.y)||!passable(b.x,b.y))return null;
 if(gap(a,b)<29&&clear(a.x,a.y,b.x,b.y))return {points:[[b.x,b.y]],distance:gap(a,b)};
 // A 48-unit lattice can miss a 24-unit zebra completely. On local
 // approaches use a crossing-scale grid, and scale the road penalty
 // with the actual edge length rather than the former fixed six units.
 // A coarse fallback is retained for genuinely long or constrained links.
 let points=[];
 for(const cell of gap(a,b)<=900?[12,24,48]:gap(a,b)<=1700?[24,48]:gap(a,b)>24000?[240,48]:[48]){
  points=yield* findFootPath([a.x,a.y],[b.x,b.y],{width,passable,cell,maxNodes:7200,
   sliceMs,lazySweep:true,edgePassable:clear,costAt:(u,v)=>(cell===240 ? .4 : 5)*cell*walkCost(u,v)});
  if(points.length&&clear(...points.at(-1),b.x,b.y))break;
  points=[]
 }
 if(!points.length){
  // If the finite preference search found no viable geometry (e.g.
  // an unpaved country road), preserve the swept existing connector.
  points=yield* findFootPath([a.x,a.y],[b.x,b.y],{width,passable,cell:48,maxNodes:7200,
   sliceMs,lazySweep:true,edgePassable:clear,costAt:(u,v)=>6*roadway(u,v)});
 }
 if(!points.length||!clear(...points.at(-1),b.x,b.y))return null;
 points.push([b.x,b.y]);
 let u=a.x,v=a.y,distance=0;
 for(const [px,py] of points){distance+=Math.hypot(px-u,py-v);u=px;v=py}
 return {points,distance};
}
function* surveyBusWalks(){}
function startFootSegment(target){
 footCrossingWait.reset();
 if(pedestrianRoadFramePending)return null;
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
 // Surveyed widened rural shoulder: first leave the carriageway and
 // stop before its unmarked cross street. Blocked shoulder means normal
 // waiting, not a generic route back into traffic or a fake arrival.
 if(world63OwnerPlay&&!exactBusPoint&&!surveyed&&!target.walkingProof&&
    !target.station?.point?.walkingProof&&(target.mode??waypoint?.mode)==='步行'){
  const shoulder=surveyedRuralShoulderPath(world.at(x,y),from,target,{layout:streetLayout,localFootwaySpan,roadPlace,groundPassable,
   edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),a,b,u,v)});
  if(shoulder){
   if(shoulder.waiting)return null;
   nav='';curbEgressPath=path=shoulder.path;refresh();return path;
  }
 }
 // An interrupted long route can leave feet on a real zebra. Finish
 // the swept short exit onto its connected pavement, keeping the verified
 // walking proof/target for the next normal continuation.
 if(world63OwnerPlay&&!exactBusPoint&&!surveyed&&remaining>320&&
    (target.mode??waypoint?.mode)==='步行'&&['zebra','road'].includes(roadPlace(...from))){
  const readExit=()=>surveyedZebraExit(world.at(x,y),from,{groundPassable,nearbyRoad:true,
   edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)});
  const exit=readExit();
  if(exit){
   if(exit.waiting){footCrossingWait.hold(footEscapeContext(target),()=>pedestrianRoadFramePending||readExit()?.waiting===true);return null;}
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
  // A long, verified bus approach can be interrupted on the actual zebra.
  // Only retreat to the existing connected pavement when the original
  // forward proof is blocked by a real vehicle and no next chunk exists.
  // The exact boarding target and its proof cursor remain unchanged.
  if(world63OwnerPlay&&!surveyed&&exactBusPoint&&curb?.exactBusPoint===true&&curb.walkingProof===proof&&remaining>1350&&
     autoTrip?.state==='approach'&&autoTrip.leg?.from===target.name&&curb.x===target.x&&curb.y===target.y&&
     autoTrip.scope&&autoTrip.scope===society?.visualReturnScope()&&!society.sessionRejected()&&roadPlace(...from)==='zebra'&&
     proof.points?.at(-1)?.[0]===target.x&&proof.points.at(-1)[1]===target.y){
   const forward=proof.points[proof.rejoinGoal??proof.cursor??0];
   if(forward&&forward.every(Number.isFinite)&&groundPassable(x,y,...forward)&&pedestrianVehicleBlocked(roadBodies,x,y,...forward)){
    const clear=(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(roadWalkers.concat(outerCrossings),a,b,u,v);
    const exit=surveyedZebraExit(world.at(x,y),from,{groundPassable,edgePassable:clear});
    if(exit&&!exit.waiting&&exit.point&&roadPlace(...exit.point)==null&&
       (exit.point[0]-x)*(forward[0]-x)+(exit.point[1]-y)*(forward[1]-y)<0){
     const retreat=exit.approach?[exit.approach,exit.point]:[exit.point];
     if(retreat.every((p,i)=>clear(...(i?retreat[i-1]:from),...p))){
      nav='';curbEgressPath=path=retreat;refresh();return path
     }
    }
   }
  }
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
function updateBridgeApproach(){}
function refreshBoardedBusClock(){
  const ride=silverRide;
  if(!ride||ride.scopeChanged||ride.refreshing||performance.now()<(ride.nextClockRead??0))return;
  const epoch=ride.resumeEpoch;
  ride.refreshing=true;
  society?.refreshResidents().then(sample=>{
   if(ride!==silverRide||document.hidden||epoch!==ride.resumeEpoch)return;
   const identity=busSeatScope(ride.scope,sample?.visualReturnScope,society?.sessionRejected());
   if(identity==='changed')ride.scopeChanged=true;
   if(identity!=='same'||sample.visualReturnScope!==society?.visualReturnScope())return;
   const phase=confirmedBusResumePhase({before:ride.lastPhase,wallBefore:ride.wallAt,
    sample:sample?.trafficClock,wallAfter:Date.now()});
   if(sample?.me&&sample.paused===false&&sample.trafficClock?.paused===false&&phase!==null&&(!ride.apricotStamp||phase>=ride.apricotStamp.boardedPhase)){
    ride.waitingClock=false;
    // A valid time sample alone does not verify a road or a vehicle.
    // Chromium can drop a queued RAF during a Page freeze. Complete the
    // same existing ride from this verified sample before scheduling paint.
    updateSilverBus(phase);
    if(silverRide===ride&&!ride.waitingClock&&!ride.groundBlocked)
     tell('已恢复 '+busNumber(ride.line)+'，前往 '+(ride.line.throughTo??ride.to)+'。');
    resumeMainFrame()
   }
  }).finally(()=>{
   ride.refreshing=false;ride.nextClockRead=performance.now()+1500;
   // Android can lose the paint callback while networking recovers.
   // Retry independently of rendering; no new proof means no seat motion.
   armBusClockRetry(ride,{current:()=>silverRide,hidden:()=>document.hidden,retry:refreshBoardedBusClock,
    schedule:setTimeout,cancel:clearTimeout});
  })
 }
 // A restored document may have missed visibilitychange entirely. Every
 // browser suspension boundary invalidates only the pending clock read,
 // not the accepted seat, itinerary or original arrival checkpoint.
 function invalidateBoardedBusRead(){
  if(!silverRide)return false;
  clearTimeout(silverRide.clockRetry);silverRide.clockRetry=null;
  silverRide.resumeEpoch=(silverRide.resumeEpoch??0)+1;
  silverRide.waitingClock=true;
  return true
 }
 document.addEventListener('visibilitychange',()=>{
  if(!silverRide)return;
  persistBoardedRide(sessionStorage,silverRide.scope,silverRide,autoTrip);
  invalidateBoardedBusRead();
  if(document.hidden)return;
  silverRide.nextClockRead=0;resumeMainFrame();refreshBoardedBusClock();updateSilverBus();
 });
 document.addEventListener('freeze',invalidateBoardedBusRead);
 addEventListener('pageshow',e=>{
  if(e.persisted&&invalidateBoardedBusRead()){
   silverRide.nextClockRead=0;resumeMainFrame();refreshBoardedBusClock();updateSilverBus()
  }
 });
 addEventListener('pagehide',()=>{
  if(!silverRide)return;
  persistBoardedRide(sessionStorage,silverRide.scope,silverRide,autoTrip);
  invalidateBoardedBusRead()
 });
function updateSilverBus(){}
