import {localLane} from './city2d-grid.js';
import {originY,width,column,row} from './city2d-region.js';
import {roadCenter,onRoad,pedestrianRoadPlace} from './city2d-streets.js';
import {blocker} from './city2d-geometry.js';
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
export function* physicalBusWork(world,spec){
 const tile=(i,j)=>world.at(i*width,originY(j));
 const roadX=(i,v)=>{const t=world.at(i*width+420,v);return t&&i*width+roadCenter(t,v-t.y)};
 const roadY=j=>{const t=tile(spec.stops[0].i,j);return t&&t.y+t.dy+280};
 const stop=station=>{
  const {name,i,j,busCurb}=station;
  const t=tile(i,j);
  if(!t||column(t.x)!==i||row(t.y)!==j)return null;
  const curb=busCurb&&resolveSurveyedBusCurb(world,station,t);
  const foot=busCurb?(curb&&[curb.x,curb.y,'公交站']):t.stops['stop'+t.key];
  if(!foot||foot[2]!=='公交站'||blocker('street',foot[0],foot[1],world,true))return null;
  const x=foot[0]+36,y=roadY(j)-lane;
  const door=[x-36,y-model[1]];
  const n=Math.max(1,Math.ceil(distance(door,foot)/2));
  for(let k=0;k<=n;k++)if(blocker('street',door[0]+(foot[0]-door[0])*k/n,door[1]+(foot[1]-door[1])*k/n,world,true))return null;
  return {x,y,footX:foot[0],footY:foot[1],doorX:door[0],doorY:door[1],name}
 };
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
   points.push([x,y]);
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
  let p=[from.x,from.y],points=[];
  for(const [i,j,enter,exit,radius=turnRadius] of turns){
   if(!Number.isFinite(radius)||radius<turnRadius||radius>180)return null;
   const curve=turn(i,j,enter,exit,radius);
   const [dx,dy]=enter,[x,y]=curve[0];
   if(dx*(x-p[0])+dy*(y-p[1])<100)return null; // direction cannot reverse at a seam
   points.push(...(yield* line(p,[x,y],dy?i:undefined)).slice(0,-1),...curve.slice(0,-1));
   p=last(curve)
  }
  if(to.x>p[0]-100)return null;
  points.push(...(yield* line(p,[to.x,to.y])));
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
  const leg=yield* compile(stations[k],stations[1-k],turns);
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
export function apricotSixSurvey({timer=()=>performance.now()}={}){
 let scope,work,state='idle',route=null;
 function use(world){
  if(world===scope)return;
  scope=world;work=null;state='idle';route=null
 }
 return {
  request(world){
   use(world);
   if(world&&state==='idle'){work=physicalBusWork(world,apricotBus);state='validating'}
   return route
  },
  state(world){use(world);return state},
  relevant(x,y,pad=1200){
   const {west,east,north,south}=apricotBus.bounds;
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
  color:route.color,stopped,atStop:stopped?station.name:null,nextStop:route.stations[to].name,
  doorX:stopped?station.doorX:undefined,doorY:stopped?station.doorY:undefined,
  footX:stopped?station.footX:undefined,footY:stopped?station.footY:undefined,spin:pose.length/8}
}

export const apricotBusAt=(t,route)=>route?.key===apricotBus.key?compiledPhysicalBusAt(t,route):null;
