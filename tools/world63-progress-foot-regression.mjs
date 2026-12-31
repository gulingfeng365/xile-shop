import {region,simulate,width,originY} from '../site/city2d-region.js';import {expand} from '../site/city2d-roam.js';import {blocker} from '../site/city2d-geometry.js';import {pedestrianRoadPlace,pedestrianWalkingPenalty,surveyedCurbExit,surveyedZebraExit} from '../site/city2d-streets.js';import {occupiedLanding,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';import {address} from '../site/city2d-jobs.js';import {markedDetour,frontageWalk,outwardFootSegment,nextFootSegment,findFootPath,roadsideWalkingPath,localMarkedCrossing,preferPedestrianPath,buildingDoorDetour,localFootObstacleDetour} from '../site/city2d-journey-guide.js';import {UI_PATH_SLICE_MS} from '../site/city2d-path-budget.js';
const world=region(simulate(0));expand(world,0,()=>{},false);const addr=address(0,7),t=world.at(addr.i*width+420,originY(addr.j)+220),door=t.stops[addr.id],target={x:door[0],y:door[1],mode:'步行',name:door[2]};const sx=9414*width,sy=originY(11623);
const roadBodies=[],roadWalkers=[],outerCrossings=[],watching=false,world63OwnerPlay=true,silverRightSurvey={relevant:()=>false},waypoint={mode:'步行',station:{point:{personalWalk:true}}};let x,y,nav,path,curbEgressPath;const refresh=()=>{},walkable=(a,b)=>!blocker('street',a,b,world,true),route=(u,v,o)=>findFootPath([x,y],[u,v],{width:world.w,...o}),roadPlace=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v),walkCost=(u,v)=>pedestrianWalkingPenalty(world.at(u,v),u,v);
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
  const escaped=escape();if(escaped.path?.length){nav='';path=escaped.path;return path}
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

console.log({target,addr,origin:[sx,sy],tile:world.at(sx+420,sy+360)?.name,meters:Math.hypot(target.x-sx-420,target.y-sy-360)/24});

// A bounded, resumable local escape search. It does not move actors and never
// infers traversability from a painted road. Each actual edge is collision-swept
// by the caller; the result ends on verified dry non-carriageway ground and
// makes strictly positive progress even if the first steps go sideways/back.
function* progressFootEscape(from,target,{passable,edgePassable,roadPlace,walkCost,cell=16,radius=960,maxNodes=2600,sliceMs=5,now=()=>performance.now()}={}){
 if(!Array.isArray(from)||from.length!==2||![...from,target?.x,target?.y].every(Number.isFinite)||typeof passable!=='function'||typeof edgePassable!=='function'||typeof roadPlace!=='function'||typeof walkCost!=='function')return null;
 const [x,y]=from,d0=Math.hypot(target.x-x,target.y-y);if(d0<=320||!passable(x,y))return null;
 const gain=(a,b)=>d0-Math.hypot(target.x-a,target.y-b),desired=Math.min(220,Math.max(96,d0-80));
 // Local lattice relative to the actual starting point; no snap/identity
 // collision at nationwide coordinates. Keep only cardinal checked edges.
 const key=(i,j)=>(i+1024)*2049+(j+1024),coords=(i,j)=>[x+i*cell,y+j*cell];
 const queue=[],seen=new Map(),closed=new Set(),pointCache=new Map();
 function push(q){queue.push(q);let i=queue.length-1;while(i){let p=(i-1)>>1;if(queue[p].score<=q.score)break;queue[i]=queue[p];i=p}queue[i]=q}
 function pop(){let a=queue[0],q=queue.pop();if(queue.length){let i=0;while(i*2+1<queue.length){let p=i*2+1;if(p+1<queue.length&&queue[p+1].score<queue[p].score)p++;if(queue[p].score>=q.score)break;queue[i]=queue[p];i=p}queue[i]=q}return a}
 const ok=(i,j)=>{const k=key(i,j);if(!pointCache.has(k))pointCache.set(k,passable(...coords(i,j)));return pointCache.get(k)};
 const score=(cost,g)=>cost+1.6*Math.max(0,desired-g);
 const source={i:0,j:0,k:key(0,0),cost:0,score:score(0,0),prior:null};seen.set(source.k,source);push(source);
 let best=null,bestValue=-Infinity,expanded=0,until=now()+sliceMs;
 function finish(node){if(!node)return null;const raw=[];for(let q=node;q?.prior;q=q.prior)raw.push(coords(q.i,q.j));raw.reverse();const result=[];
  for(const p of raw){const b=result.at(-1),a=result.at(-2)??from;if(b&&(a[0]===b[0]&&b[0]===p[0]||a[1]===b[1]&&b[1]===p[1]))result[result.length-1]=p;else result.push(p)}
  return result.length?result:null;
 }
 while(queue.length&&expanded<maxNodes){
  if(now()>=until){yield {expanded,frontier:queue.length};until=now()+sliceMs}
  const q=pop();if(closed.has(q.k)||seen.get(q.k)!==q)continue;closed.add(q.k);expanded++;
  const a=coords(q.i,q.j),g=gain(...a);
  if(q.prior&&roadPlace(...a)==null&&g>=16){
   const value=g*2-q.cost*.45;if(value>bestValue){bestValue=value;best=q}
   if(g>=desired)return finish(q)
  }
  for(const [di,dj] of [[0,-1],[-1,0],[1,0],[0,1]]){
   const i=q.i+di,j=q.j+dj,k=key(i,j);if(Math.hypot(i*cell,j*cell)>radius||closed.has(k)||!ok(i,j))continue;
   const b=coords(i,j),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
   if(!edgePassable(...a,...b))continue;
   // A marked zebra is inexpensive; ordinary vehicle lanes are penalized.
   const penalty=Math.max(walkCost(...mid),walkCost(...b)),cost=q.cost+cell*(1+5*penalty);
   if(cost>=(seen.get(k)?.cost??Infinity))continue;
   const node={i,j,k,cost,score:score(cost,gain(...b)),prior:q};seen.set(k,node);push(node)
  }
 }
 return finish(best)
}

const clear=(a,b,u,v)=>{for(let k=1,n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));k<=n;k++)if(!walkable(a+(u-a)*k/n,b+(v-b)*k/n))return false;return true};
const escape=()=>{let iter=progressFootEscape([x,y],target,{passable:walkable,edgePassable:clear,roadPlace,walkCost}),r,slices=0,start=performance.now();do{r=iter.next();slices++}while(!r.done);return {path:r.value,ms:performance.now()-start,slices}};
const starts=[[7908020,8368600],[7907920,8369000],[7908020,8368500]];let outputs=[];for(const pos of starts){[x,y]=pos;let segments=0,routeDistance=0,ordinary=0,non=0,blockedAt=null,started=performance.now();for(let n=0;n<1000;n++){let old=[x,y],d=Math.hypot(x-target.x,y-target.y);if(d<16)break;let p=startFootSegment(target);if(!p?.length){blockedAt=[x,y];break}for(let i=0;i<p.length;i++){let a=i?p[i-1]:old,b=p[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!clear(...a,...b))throw Error('unsafe edge '+JSON.stringify([a,b]));routeDistance+=len;for(let j=1,nn=Math.ceil(len/4);j<=nn;j++){let q=roadPlace(a[0]+(b[0]-a[0])*j/nn,a[1]+(b[1]-a[1])*j/nn);if(q==='road')ordinary+=len/nn;else non+=len/nn}}[x,y]=p.at(-1);segments++;if(segments%100===0)console.log('progress',pos,segments,Math.round(Math.hypot(x-target.x,y-target.y)));}outputs.push({pos,final:[x,y],remaining:Math.hypot(x-target.x,y-target.y),segments,routeDistance,roadExposure:ordinary,nonRoad:non,blockedAt,elapsedMs:performance.now()-started});console.log(JSON.stringify(outputs.at(-1)))}console.log(JSON.stringify({outputs}));