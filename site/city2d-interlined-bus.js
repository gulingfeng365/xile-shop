import {compiledPhysicalBusAt,physicalBusWork} from './city2d-physical-bus.js';
import {certifiedCityBusSpecs} from './city2d-city-bus-certified.js';

const hubDwell=9000;
const sharedVehicle='city-interline:qinghe-north:01';
export const qingheSpecs=Object.freeze(certifiedCityBusSpecs.filter(s=>/^清河北苑 [1-8] 路$/.test(s.name)));
const near=(s,x,y,margin)=>x>=s.bounds.west-margin&&x<=s.bounds.east+margin&&y>=s.bounds.north-margin&&y<=s.bounds.south+margin;
const samePose=(a,b)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<.001&&
 Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<.001;
const validTime=t=>Number.isFinite(t)&&t>=0;

// Use each surveyed passenger platform once on the outward trip.
// A route key now names the section ending at its original outer stop.
export function linkDistrict(group){
 if(!group.runs||group.runs.length<2||group.runs[0].corridor)return group;
 const bounds=group.bounds??group.runs.reduce((b,{bounds:s})=>({west:Math.min(b.west,s.west),east:Math.max(b.east,s.east),north:Math.min(b.north,s.north),south:Math.max(b.south,s.south)}),group.runs[0].bounds);
 const hub=group.runs[0].stops[0],runs=[],pool=group.runs.slice();
 const dist=(a,b)=>Math.hypot((a.i-b.i)*840,(a.j-b.j)*720);
 let a=hub,prev;
 while(pool.length){
  pool.sort((u,v)=>dist(a,u.stops[1])-dist(a,v.stops[1])||v.stops[1].j-u.stops[1].j||u.stops[1].i-v.stops[1].i);
  const next=pool.shift(),b=next.stops[1];
  const turns=prev?[[...prev.turns[1],...next.turns[0]],[...next.turns[1],...prev.turns[0]]]:next.turns;
  runs.push({...next,corridor:true,stops:[a,b],bounds,turns});
  a=b;prev=next
 }
 return {...group,bounds,runs}
}
function corridorSchedule(routes){
 const runs=[],key=new Map();
 let period=0;
 for(const reverse of [false,true]){
  for(const route of reverse?routes.slice().reverse():routes){
   const i=reverse?1:0,leg=route.legs[i],prev=runs.at(-1);
   if(prev&&!samePose(prev.leg.poses.at(-1),leg.poses[0]))return null;
   if(!key.has(route.key))key.set(route.key,{route,times:[]});
   key.get(route.key).times[i]=period;
   const start=i?hubDwell+route.legs[0].travel:0;
   runs.push({route,leg,start,offset:period,end:period+=hubDwell+leg.travel})
  }
 }
 return samePose(runs.at(-1).leg.poses.at(-1),runs[0].leg.poses[0])?{period,runs,key,corridor:true}:null
}

function schedule(routes){
 if(!routes.length)return null;
 const hub=routes[0].legs[0].poses[0];
 if(routes.some(r=>!samePose(r.legs[0].poses[0],hub)||!samePose(r.legs[1].poses.at(-1),hub)))return null;
 let period=0;
 const runs=routes.map(route=>{const entry={route,offset:period};period+=route.cycleMs;return entry});
 return {period,runs,key:new Map(runs.map(r=>[r.route.key,r]))}
}

// One actual bus serves the surveyed curbs one line at a time. No independent
// hashes that send multiple buses into an identical physical stop, and no
// render-dependent spawn phase. Both endpoint directions remain selectable.
export function interlinedCityBus({specs=qingheSpecs,work=physicalBusWork,now=()=>performance.now(),vehicleId=sharedVehicle}={}){
 let scope=null,revision=null,next=0,pending=null,routes=[],ready=null,rejected=false;
 function ensure(world){
  const stamp=world?.busGroundRevision?.()??0;
  if(world!==scope||stamp!==revision){
   scope=world;revision=stamp;next=0;pending=null;routes=[];ready=null;rejected=false
  }
 }
 const cycle=(table,t)=>{
  const n=Math.floor(t/table.period);
  return {n,base:n*table.period,phase:t-n*table.period};
 };
 function live(world,t,key){
  ensure(world);
  if(!ready||!validTime(t))return null;
  const {n,base,phase}=cycle(ready,t);
  if(ready.corridor){
   const r=ready.runs.find(q=>phase>=q.offset&&phase<q.end);
   if(!r||key&&key!==r.route.key)return null;
   const bus=compiledPhysicalBusAt(r.start+(phase-r.offset),r.route);
   return bus&&{...bus,vehicleId,cycle:n,arrivalPhase:base+r.end,groundRevision:revision}
  }
  const entry=ready.runs.find(r=>phase>=r.offset&&phase<r.offset+r.route.cycleMs);
  if(!entry||key&&key!==entry.route.key)return null;
  const segment=phase-entry.offset;
  const bus=compiledPhysicalBusAt(segment,entry.route);
  if(!bus)return null;
  const first=segment<hubDwell+entry.route.legs[0].travel;
  const arrivalPhase=base+entry.offset+(first?hubDwell+entry.route.legs[0].travel:entry.route.cycleMs);
  return {...bus,vehicleId,cycle:n,arrivalPhase,groundRevision:revision}
 }
 return {
  pump(world,{x,y,radius=1200,budgetMs=3,maxSteps=256}={}){
   ensure(world);
   if(!world||ready||rejected||!specs.some(s=>near(s,x,y,radius)))return 0;
   const deadline=now()+budgetMs;
   let steps=0;
   while(steps<maxSteps&&(steps===0||now()<deadline)){
    if(!pending)pending=work(world,specs[next]);
    const q=pending.next();steps++;
    if(q.done){
     if(!q.value){rejected=true;pending=null;break}
     routes.push(q.value);pending=null;next++;
     if(next===specs.length){ready=specs[0].corridor?corridorSchedule(routes):schedule(routes);if(!ready)rejected=true;break}
    }
   }
   return steps
  },
  state(world,x,y){
   ensure(world);
   if(!specs.some(s=>near(s,x,y,1200)))return 'out-of-area';
   return ready?'operating':rejected?'unavailable':'validating'
  },
  services(world){
   ensure(world);
   if(!ready)return [];
   return routes.flatMap(route=>{
    const names=route.stations.map(p=>p.name),line={
     path:names,name:route.name,label:route.name,mode:'公交',route:route.key,color:route.color
    };
    return names.map((from,i)=>({from,to:names[1-i],line}))
   })
  },
  at:live,
  nextArrival(world,t,key,stop){
   ensure(world);
   const entry=ready?.key.get(key);
   if(!entry||!validTime(t))return null;
   const i=entry.route.stations.findIndex(p=>p.name===stop);
   if(i<0)return null;
   const {base}=cycle(ready,t);
   const arrival=base+(entry.times?entry.times[i]:entry.offset+(i?hubDwell+entry.route.legs[0].travel:0));
   return arrival+hubDwell>t?Math.max(t,arrival):arrival+ready.period
  },
  arrived(world,t,ride){
   ensure(world);
   if(!ready||!ready.key.has(ride?.key)||ride?.serviceRevision!==revision||
      !validTime(ride?.arrivalPhase)||!validTime(t)||t<ride.arrivalPhase)return null;
   const stop=ready.key.get(ride.key).route.stations.find(p=>p.name===ride.to);
   return stop?{x:stop.footX,y:stop.footY}:null
  },
  nearby(world,t,x,y,radius=1300){
   ensure(world);
   if(!specs.some(s=>near(s,x,y,radius)))return [];
   const bus=live(world,t);
   return bus&&Math.abs(bus.x-x)<=radius&&Math.abs(bus.y-y)<=radius?[bus]:[]
  }
 }
}
