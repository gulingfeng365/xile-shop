import {localLane,coreI,coreJ,coreX,coreY,national} from './city2d-grid.js';
import {originY,width,column,row} from './city2d-region.js';
import {roadCenter,onRoad,pedestrianRoadPlace} from './city2d-streets.js';
import {blocker,streetStops} from './city2d-geometry.js';
import {clearDriveHull} from './city2d-drive-ground.js';
import {transitSize} from './city2d-vehicles.js';

// Reviewed itinerary rides the actual right-hand street lanes. This is not a
// generated map connection or the abstract transit catalogue's 3-second leg.
const E=[1,0],W=[-1,0],N=[0,-1],S=[0,1],lane=localLane/2;
const turnRadius=75, maxPace=.18, dwell=9000;
const model=transitSize['公交'].slice(0,2).map(v=>v/2);
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const last=a=>a.at(-1);
export const apricotBus={
 key:'apricot-north-bus:06',name:'杏花北苑 6 路',mode:'公交',color:'#25836c',
 stops:[{name:'杏花北苑',i:9403,j:11617},{name:'杏花北苑西南站',i:9399,j:11621}],
 bounds:{west:9397*840,east:9406*840,north:originY(11615),south:originY(11623)},
 turns:[
  [[9402,11617,W,N],[9402,11616,N,E],[9404,11616,E,S],[9404,11621,S,W]],
  [[9398,11621,W,N],[9398,11616,N,E],[9404,11616,E,S],[9404,11617,S,W]]
 ]
};
// A custom curb is a surveyed approach to a real existing public door.
// Refuse the whole service on stale, obstructed or carriageway-only access.
/** A local, cancellable intention to walk, never an issued ride. */
export function silverRightApproachWait({timeoutMs=15000}={}){
 let job=null;
 const valid=c=>!!(c?.world&&c?.scope&&c?.control&&c?.valid)&&[c.x,c.y,c.now].every(Number.isFinite);
 return {
  arm(context){
   if(job||!valid(context))return false;
   job={world:context.world,scope:context.scope,control:context.control,x:context.x,y:context.y,until:context.now+timeoutMs};
   return true
  },
  current:()=>job,
  cancel(){
   if(!job)return false;
   job=null;return true
  },
  tick(context){
   if(!job)return null;
   const previous=job;
   const finish=(kind)=>{job=null;return {kind,control:previous.control}};
   if(!valid(context)||context.world!==job.world||context.scope!==job.scope||context.control!==job.control||
      Math.hypot(context.x-job.x,context.y-job.y)>.15)return finish('invalid');
   if(context.now>=job.until)return finish('timeout');
   if(context.state==='unavailable'||context.state==='operating'&&!context.berth)return finish('unavailable');
   if(context.state==='operating'){
    const p=context.berth;
    if(p.id!=='silver-right:银杏路'||![p.x,p.y].every(Number.isFinite))return finish('unavailable');
    return {...finish('walk'),berth:{x:p.x,y:p.y}}
   }
   return null
  }
 }
}

// Silver has two opposite-direction berths on the existing block loop.
// The eastbound boarding point is the south verge of the parallel north street,
// not the old north curb on the main street. The terminal beside the university
// remains its original north curb, reached by westbound right-hand traffic.
export const silverRightBus={
 key:'silver-bus:01',name:'银杏 1 路',mode:'公交',color:'#317865',
 stops:[{name:'银杏路',i:coreI,j:coreJ-1,heading:1,surveyedFoot:[545,522]},
        {name:'大学路',i:coreI+1,j:coreJ}],
 bounds:{west:(coreI-1)*width,east:(coreI+3)*width,north:originY(coreJ-1),south:originY(coreJ+1)},
 turns:[[[coreI+2,coreJ-1,E,S],[coreI+2,coreJ,S,W]],[[coreI-1,coreJ,W,N],[coreI-1,coreJ-1,N,E]]],
 // Gradually ease away from the two old solid camera bases along the main
 // westbound lane. Do not move the fixtures or suppress vehicle collisions.
 roadOffset:(x,y,a,b)=>y===coreY+280-lane&&a[0]>b[0]?
  10*Math.max(0,Math.min(1,(x-coreX+180)/90,(coreX+1020-x)/90)):0
};

export function silverRightPedestrianApproach(world){
 if(!national||!world)return null;
 const [fromX,fromY]=streetStops.bus,station=silverRightBus.stops[0],tile=world.at(station.i*width,originY(station.j));
 if(!tile||column(tile.x)!==station.i||row(tile.y)!==station.j)return null;
 const [u,v]=station.surveyedFoot,x=tile.x+u,y=tile.y+v;
 // Actual zebra north of the main Ginkgo intersection; its painted edge is
 // four units short of the curb line. The surveyed path follows the east
 // verge north after the crossing, then turns along the south footway.
 const points=[[fromX,fromY],[coreX+344,coreY+174],[coreX+493,coreY+174],[coreX+493,y],[x,y]];
 const road=(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v);
 let usedZebra=false,distance=0;
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[c,d]=points[i],length=Math.hypot(c-a,d-b),n=Math.ceil(length/2);
  for(let k=0;k<=n;k++){
   const u=a+(c-a)*k/n,v=b+(d-b)*k/n,place=road(u,v);
   if(blocker('street',u,v,world,true)||place==='road'&&![[-6,0],[6,0],[0,6],[0,-6]].some(([dx,dy])=>road(u+dx,v+dy)==='zebra'))return null;
   if(place==='zebra')usedZebra=true;
  }
  distance+=length;
 }
 return usedZebra?{points,distance}:null;
}
// A guide's first callback gets its point; after an obstruction it gets
// the marker that wraps the same point. Keep progress with that point, not
// the temporary marker. Never use it for another berth, character or world.
const silverWalkJobs=new WeakMap();
export function silverRightWalkFor(target,{world,scope,from,berth}={}){
 const point=target?.station?.point??target;
 if(!point||typeof point!=='object'||!world||typeof scope!=='string'||!scope||
    !Array.isArray(from)||from.length!==2||
    ![target?.x,target?.y,point.x,point.y,berth?.x,berth?.y,...from].every(Number.isFinite))return null;
 const old=silverWalkJobs.get(point);
 const sameGoal=target.x===point.x&&target.y===point.y&&point.x===berth.x&&point.y===berth.y;
 if(old&&(!sameGoal||old.world!==world||old.scope!==scope||old.x!==point.x||old.y!==point.y))
  silverWalkJobs.delete(point);
 if(!sameGoal)return null;
 const saved=silverWalkJobs.get(point);
 if(saved)return saved.proof;
 if(Math.hypot(from[0]-streetStops.bus[0],from[1]-streetStops.bus[1])>=25)return null;
 const proof=silverRightPedestrianApproach(world);
 const end=proof?.points.at(-1);
 if(!end||end[0]!==berth.x||end[1]!==berth.y)return null;
 silverWalkJobs.set(point,{world,scope,x:point.x,y:point.y,proof});
 return proof
}
export function silverRightRunAt(phase,compiled,key){
 if(compiled?.key!==silverRightBus.key||key!=null&&key!==silverRightBus.key)return null;
 const bus=compiledPhysicalBusAt(phase,compiled);
 if(!bus)return null;
 const origin=bus.nextStop===compiled.stations[1].name?0:1;
 return {...bus,vehicleId:bus.route,arrivalPhase:bus.cycle*compiled.cycleMs+
  (origin?compiled.cycleMs:dwell+compiled.legs[0].travel),groundRevision:'silver-right-berths-v1'}
}
export function silverRightNextArrival(phase,compiled,name){
 const bus=silverRightRunAt(phase,compiled);
 if(!bus)return null;
 if(bus.stopped&&bus.atStop===name)return phase;
 if(bus.nextStop===name)return bus.arrivalPhase;
 if(compiled.stations.every(s=>s.name!==name))return null;
 return bus.arrivalPhase+dwell+compiled.legs[bus.nextStop===compiled.stations[0].name?0:1].travel
}
// This is an in-page ride stamp only. It must never certify paid occupancy.
export function silverRightArrival(ride,compiled,phase){
 if(!ride?.silverStop||!compiled||ride.silverGeometry!==compiled||
    !Number.isFinite(phase)||phase<ride.arrivalPhase)return null;
 const bus=silverRightRunAt(ride.boardedPhase,compiled);
 const stop=compiled.stations.find(s=>s.name===ride.to);
 if(!stop||!bus?.stopped||bus.atStop!==ride.from||bus.nextStop!==ride.to||
    bus.arrivalPhase!==ride.arrivalPhase||bus.groundRevision!==ride.serviceRevision)return null;
 return {x:stop.footX,y:stop.footY}
}
export function resolveSurveyedBusCurb(world,station,tile){
 const c=station?.busCurb;
 if(!c||!tile||column(tile.x)!==station.i||row(tile.y)!==station.j||
    ![c.u,c.v].every(Number.isFinite)||c.u<10||c.u>width-10||c.v<10||c.v>560+tile.dy-10)return null;
 const entry=c.entrance==='rail-terminal'?tile.terminal?.name===c.entranceName&&tile.stops['metro-'+tile.key]:tile.stops[c.entrance];
 if(!entry||entry[2]!==c.entranceName)return null;
 const x=tile.x+c.u,y=tile.y+c.v,range=Math.hypot(x-entry[0],y-entry[1]),n=Math.max(1,Math.ceil(range/2));
 if(range>200)return null;
 for(let i=0;i<=n;i++){
  const u=x+(entry[0]-x)*i/n,v=y+(entry[1]-y)*i/n;
  if(blocker('street',u,v,world,true)||pedestrianRoadPlace(world.at(u,v),u,v))return null;
 }
 return {id:c.id,x,y,entrance:[entry[0],entry[1]]};
}
// Paint only: keep a validated static label while the viewpoint moves. Never
// use this memo for walking/boarding admission or vehicle/pedestrian collision.
export function surveyedBusCurbPaint(){
 const worlds=new WeakMap();
 return (world,station,tile)=>{
  const rev=world?.busGroundRevision?.(),c=station?.busCurb;
  if(!Number.isSafeInteger(rev)||rev<0||!c||!tile)return resolveSurveyedBusCurb(world,station,tile);
  const entry=c.entrance==='rail-terminal'?tile.stops['metro-'+tile.key]:tile.stops[c.entrance];
  // This optimization caches only a proved, wholly within-tile segment.
  // Other path shapes and unknown door geometry still do a fresh survey.
  if(!entry||column(entry[0])!==column(tile.x)||row(entry[1])!==row(tile.y))
   return resolveSurveyedBusCurb(world,station,tile);
  let cache=worlds.get(world);
  if(cache?.rev!==rev){cache={rev,tiles:new WeakMap()};worlds.set(world,cache)}
  let stops=cache.tiles.get(tile);
  if(!stops){stops=new WeakMap();cache.tiles.set(tile,stops)}
  const old=stops.get(station);
  if(old&&old.x===entry[0]&&old.y===entry[1]&&old.name===entry[2]&&
     old.c===c&&old.u===c.u&&old.v===c.v&&old.id===c.id&&old.entrance===c.entrance&&old.entranceName===c.entranceName&&
     old.i===station.i&&old.j===station.j&&old.boxes===tile.boxes&&old.lights===tile.streetLights&&
     old.water===tile.water&&old.network===tile.network&&old.terminal===tile.terminal?.name)return old.point;
  const point=resolveSurveyedBusCurb(world,station,tile);
  if(point)stops.set(station,{point,c,x:entry[0],y:entry[1],name:entry[2],
   u:c.u,v:c.v,id:c.id,entrance:c.entrance,entranceName:c.entranceName,i:station.i,j:station.j,
   boxes:tile.boxes,lights:tile.streetLights,water:tile.water,network:tile.network,terminal:tile.terminal?.name});
  else stops.delete(station);
  return point
 }
}
// Station surveys and route compilation must agree on lane, curb and door.
export function physicalStopPose(world,station,roadY){
  const {name,i,j,busCurb}=station;
  const t=world.at(i*width,originY(j));
  if(!t||column(t.x)!==i||row(t.y)!==j)return null;
  const curb=busCurb&&resolveSurveyedBusCurb(world,station,t);
  const d=station.heading??-1;
  if(![1,-1].includes(d))return null;
  let foot=busCurb?(curb&&[curb.x,curb.y,'公交站']):t.stops['stop'+t.key];
  if(station.surveyedFoot){
   const [u,v]=station.surveyedFoot;
   if(![u,v].every(Number.isFinite)||u<10||u>width-10||v<10||v>560+t.dy-10)return null;
   foot=[t.x+u,t.y+v,'公交站'];
   if(pedestrianRoadPlace(t,foot[0],foot[1]))return null;
  }
  if(!foot||foot[2]!=='公交站'||blocker('street',foot[0],foot[1],world,true))return null;
  const pullIn=station.outerBay&&t.fourLane?57:0;
  const x=foot[0]-d*36,y=(roadY?roadY(j):t.y+t.dy+280)+d*lane-(t.busCourt?72:0)-pullIn;
  const door=[x+d*36,y+d*model[1]];
  const n=Math.max(1,Math.ceil(distance(door,foot)/2));
  for(let k=0;k<=n;k++)if(blocker('street',door[0]+(foot[0]-door[0])*k/n,door[1]+(foot[1]-door[1])*k/n,world,true))return null;
  return {x,y,pullIn,footX:foot[0],footY:foot[1],doorX:door[0],doorY:door[1],name,d,court:!!t.busCourt}
}
export function surveyBusBerth(world,station){
 const pose=physicalStopPose(world,station);
 if(!pose)return null;
 const {x,y,d}=pose,angle=d===1?0:Math.PI;
 const t=world.at(x,y);
 if(!t||t.lake||t.wilderness||t.network?.tunnel||!onRoad(t,x,y)||
    !clearDriveHull(world,model,x,y,angle))return null;
 return {...pose,angle};
}
export function* physicalBusWork(world,spec){
 if(spec===silverRightBus&&!silverRightPedestrianApproach(world))return null;
 const tile=(i,j)=>world.at(i*width,originY(j));
 const roadX=(i,v)=>{const t=world.at(i*width+420,v);return t&&i*width+roadCenter(t,v-t.y)};
 const roadY=j=>{const t=tile(spec.stops[0].i,j);return t&&t.y+t.dy+280};
 const stop=station=>physicalStopPose(world,station,roadY);
 function* line(a,b,i){
  const n=Math.max(1,Math.ceil(distance(a,b)/8)),off=-Math.sign(b[1]-a[1])*lane;
  const points=[];
  for(let k=0;k<=n;k++){
   const f=k/n,y=a[1]+f*(b[1]-a[1]);let x=a[0]+f*(b[0]-a[0]);
   if(i!==undefined){
    const through=roadX(i,y)+off,linear=(1-f)*(roadX(i,a[1])+off)+f*(roadX(i,b[1])+off);
    const weight=Math.min(1,distance(a,[x,y])/48,distance(b,[x,y])/48);
    x=through+(x-linear)*(1-weight)
   }
   const offset=i===undefined&&a[1]===b[1]&&spec.roadOffset?spec.roadOffset(x,y,a,b):0;
   if(!Number.isFinite(offset)||Math.abs(offset)>10)return [];
   const adjusted=y+offset;
   points.push([x,adjusted]);
   if(k%16===15)yield;
  }
  return points
 }
 function turn(i,j,enter,exit,radius){
  const [dx,dy]=enter,[u,v]=exit,y=roadY(j),x=roadX(i,y),r=radius;
  const center=[x-(dy||v)*lane,y+(dx||u)*lane];
  const a=[center[0]-r*dx,center[1]-r*dy],b=[center[0]+r*u,center[1]+r*v];
  const n=Math.ceil(r*1.6/5),h=r*.55228475;
  return Array.from({length:n+1},(_,k)=>{
   const f=k/n,g=1-f;
   return [0,1].map(p=>g**3*a[p]+3*f*g*g*(a[p]+h*enter[p])+3*f*f*g*(b[p]-h*exit[p])+f**3*b[p])
  })
 }
 function* compile(from,to,turns){
  let p=[from.x,from.y+(from.court?72:from.pullIn)],points=[];
  let tangent=[from.d,0];
  for(const [i,j,enter,exit,radius=turnRadius] of turns){
   if(tangent[0]!==enter[0]||tangent[1]!==enter[1])return null;
   tangent=exit;
   if(!Number.isFinite(radius)||radius<turnRadius||radius>180)return null;
   const curve=turn(i,j,enter,exit,radius);
   const [dx,dy]=enter,[x,y]=curve[0];
   if(dx*(x-p[0])+dy*(y-p[1])<100)return null; // direction cannot reverse at a seam
   const straight=yield* line(p,[x,y],dy?i:undefined);
   if(!straight.length)return null;
   points.push(...straight.slice(0,-1),...curve.slice(0,-1));
   p=last(curve)
  }
  if(tangent[0]!==to.d||tangent[1]!==0||to.d*(to.x-p[0])<100)return null;
  const straight=yield* line(p,[to.x,to.y+(to.court?72:to.pullIn)]);if(!straight.length)return null;
  points.push(...straight);
  // Shift the axle progressively over the court throat and leave the
  // last 35 units tangent to the passenger platform at both ends.
  for(const station of [from,to])if(station.court||station.pullIn){
   const step=station===from?1:-1;
   for(let j=step>0?0:points.length-1;j>=0&&j<points.length;j+=step){
    const p=points[j],offset=Math.abs(p[0]-station.x);
    const span=station.pullIn?365:285;
    if(offset>=span)break;
    if(Math.abs(p[1]-station.y-(station.pullIn||72))>.01)return null;
    const u=Math.max(0,(offset-35)/(span-35));
    p[1]-=(station.pullIn||72)*(1-u*u*(3-2*u))
   }
  }
  let length=0,travel=0;
  const poses=points.map(([x,y],k)=>{
   const p=points[k-1]??points[k],q=points[k+1]??points[k];
   const angle=Math.atan2(q[1]-p[1],q[0]-p[0]);
   const delta=k?distance(p,[x,y]):0;
   length+=delta;
   // Reduce speed in turns (continuous interpolation, not time warp).
   const d=Math.abs(angleDelta(Math.atan2(y-p[1],x-p[0]),Math.atan2(q[1]-y,q[0]-x)));
   const pace=k>0&&k+1<points.length&&d>.015?maxPace*.59:maxPace;
   travel+=delta/pace;
   return {x,y,angle,length,travel}
  });
  const clear=p=>[p.x,p.y,p.angle].every(Number.isFinite)&&onRoad(world.at(p.x,p.y),p.x,p.y)&&
   clearDriveHull(world,model,p.x,p.y,p.angle);
  for(let k=0;k<poses.length;k++){
   yield;
   const p=poses[k],q=poses[k+1];
   if(!clear(p))return null;
   if(!q)continue;
   if(Math.abs(angleDelta(p.angle,q.angle))>.2||
      !clear({x:(p.x+q.x)/2,y:(p.y+q.y)/2,angle:p.angle+angleDelta(p.angle,q.angle)/2}))return null;
  }
  return {poses,length,travel}
 }
 const stations=spec.stops.map(stop);
 if(stations.some(s=>!s))return null;
 const legs=[];
 for(const [k,turns] of spec.turns.entries()){
  let leg=null;
  if(spec.corridor){
   const a=spec.stops[k],b=spec.stops[1-k];
   const candidates=[];
   if(a.j===b.j&&a.i>b.i)candidates.push([]);
   if(a.i>b.i+1&&a.j!==b.j){
    const d=a.j<b.j?S:N;
    for(let x=a.i-1;x>b.i;x--)candidates.push([[x,a.j,W,d],[x,b.j,d,W]])
   }
   for(const [w,e,h] of [[0,0,1],[1,0,1],[0,1,1],[0,0,2],[1,1,1]]){
    for(const d of [N,S]){
     const v=d===N?Math.min(a.j,b.j)-h:Math.max(a.j,b.j)+h,op=d===N?S:N;
     const l=a.i-1-w,r=b.i+1+e;
     if(r<=l)continue;
     candidates.push([[l,a.j,W,d],[l,v,d,E],[r,v,E,op],[r,b.j,op,W]])
    }
   }
   const {west,east,north,south}=spec.bounds;
   for(const path of candidates){
    if(path.some(([x,y])=>x*width<west||(x+1)*width>east||originY(y)<north||originY(y+1)>south))continue;
    leg=yield* compile(stations[k],stations[1-k],path);
    if(leg)break
   }
  }
  if(!leg){
   leg=yield* compile(stations[k],stations[1-k],turns);
   if(leg&&spec.corridor)leg.viaOriginal=true
  }

  if(!leg)return null;legs.push(leg)
 }
 return {key:spec.key,name:spec.name,color:spec.color,stations,legs,cycleMs:dwell*2+legs[0].travel+legs[1].travel}
}
export function compilePhysicalBus(world,spec){
 const work=physicalBusWork(world,spec);let q=work.next();
 while(!q.done)q=work.next();
 return q.value
}
export const compileApricotBus=world=>compilePhysicalBus(world,apricotBus);

// Requests from the viewport, the transit directory and the journey planner
// must not compile a full circuit synchronously. Keep the previously used
// world-instance lifetime so a completed route survives camera/area changes.
function physicalBusSurvey(spec,{timer=()=>performance.now()}={}){
 let scope,work,state='idle',route=null;
 function use(world){
  if(world===scope)return;
  scope=world;work=null;state='idle';route=null
 }
 return {
  request(world){
   use(world);
   if(world&&state==='idle'){work=physicalBusWork(world,spec);state='validating'}
   return route
  },
  state(world){use(world);return state},
  relevant(x,y,pad=1200){
   const {west,east,north,south}=spec.bounds;
   return x>=west-pad&&x<=east+pad&&y>=north-pad&&y<=south+pad
  },
  pump(world,{budgetMs=3,maxSteps=128}={}){
   use(world);
   if(state!=='validating')return false;
   const end=timer()+budgetMs;
   for(let i=0;i<maxSteps&&(i===0||timer()<end);i++){
    const part=work.next();
    if(part.done){
     route=part.value??null;state=route?'operating':'unavailable';work=null;
     return true
    }
   }
   return false
  }
 }
}


export const apricotSixSurvey=opts=>physicalBusSurvey(apricotBus,opts);
export const silverRightBusSurvey=opts=>physicalBusSurvey(silverRightBus,opts);

function runPose(leg,t){
 const poses=leg.poses;
 if(t<=0)return poses[0];
 if(t>=leg.travel)return last(poses);
 let lo=0,hi=poses.length-1;
 while(lo+1<hi){
  const mid=(lo+hi)>>1;
  if(poses[mid].travel<t)lo=mid;else hi=mid
 }
 const a=poses[lo],b=poses[hi],f=(t-a.travel)/(b.travel-a.travel);
 return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,
  angle:a.angle+angleDelta(a.angle,b.angle)*f,length:a.length+(b.length-a.length)*f}
}

export function compiledPhysicalBusAt(t,route){
 if(!Number.isFinite(t)||t<0||!route?.key||!Array.isArray(route.stations)||route.legs?.length!==2||!Number.isFinite(route.cycleMs)||route.cycleMs<=0)return null;
 const cycle=Math.floor(t/route.cycleMs);
 const phase=t-cycle*route.cycleMs;
 const from=phase<dwell+route.legs[0].travel?0:1,to=1-from;
 const q=phase-(from?dwell+route.legs[0].travel:0),stopped=q<dwell;
 const station=route.stations[from],pose=stopped?route.legs[from].poses[0]:runPose(route.legs[from],q-dwell);
 return {route:route.key,name:route.name,cycle,x:pose.x,y:pose.y,angle:pose.angle,bus:true,
  color:route.color,legElapsed:q,stopped,atStop:stopped?station.name:null,nextStop:route.stations[to].name,
  doorX:stopped?station.doorX:undefined,doorY:stopped?station.doorY:undefined,
  footX:stopped?station.footX:undefined,footY:stopped?station.footY:undefined,spin:pose.length/8,brake:stopped}
}

export const apricotBusAt=(t,route)=>{
 const bus=route?.key===apricotBus.key?compiledPhysicalBusAt(t,route):null;
 if(!bus)return null;
 const origin=bus.nextStop===route.stations[1].name?0:1;
 return {...bus,arrivalPhase:bus.cycle*route.cycleMs+(origin?route.cycleMs:dwell+route.legs[0].travel)};
};

// The next boarding opportunity is computed from the same phase as the
// vehicle. End-of-dwell is exclusive; being visible is not being boardable.
export function nextPhysicalBusWindow(t,period,opens,duration){
 if(![t,period,opens,duration].every(Number.isFinite)||t<0||period<=0||duration<=0||duration>period)return null;
 const start=Math.floor((t-opens)/period)*period+opens;
 return t<start+duration?t:start+period;
}
export function apricotBusNextArrival(t,route,name){
 if(route?.key!==apricotBus.key)return null;
 const stop=route.stations?.findIndex(s=>s.name===name);
 if(stop!==0&&stop!==1)return null;
 return nextPhysicalBusWindow(t,route.cycleMs,stop?dwell+route.legs[0].travel:0,dwell);
}

// Physical platform selection for the existing on-foot interaction. A name,
// a nearby stop icon, and a visible passing bus are not sufficient.
export function silverRightStationAt(world,route,x,y){
 if(!world||route?.key!==silverRightBus.key||route.stations?.length!==2||![x,y].every(Number.isFinite))return null;
 const i=route.stations.findIndex(s=>column(x)===column(s.footX)&&row(y)===row(s.footY)&&
  Math.hypot(x-s.footX,y-s.footY)<29&&!blocker('street',s.footX,s.footY,world,true));
 return i<0?null:{from:route.stations[i].name,to:route.stations[1-i].name}
}
