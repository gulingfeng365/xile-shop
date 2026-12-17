import {sharedBusBeat,sharedBusTimetable,sharedBusRouteVariants} from './city2d-bus-shared-timetable.js';
// The city's shared, world-clock sampler for physical bus circuits. The
// published baseline service keeps its exact period and phase.
import {compiledPhysicalBusAt} from './city2d-physical-bus.js';
import {transitSize} from './city2d-vehicles.js';
import {stationaryRoadOverlap} from './city2d-traffic.js';
const mod=(n,d)=>((n%d)+d)%d;
const [halfLength,halfWidth]=transitSize['公交'].slice(0,2).map(n=>n/2);
const radius=Math.hypot(halfLength,halfWidth);
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const gcd=(a,b)=>b?gcd(b,a%b):a;
const memo=new WeakMap();

function dynamics(route){
 const cached=memo.get(route);if(cached)return cached;
 if(!route?.key||route.legs?.length!==2||!(route.cycleMs>0)||!Number.isFinite(route.cycleMs))return null;
 let speed=0,turn=0;
 for(const [i,leg] of route.legs.entries()){
  if(!Array.isArray(leg.poses)||leg.poses.length<2)return null;
  const seam=leg.poses.at(-1),next=route.legs[1-i].poses?.[0];
  if(!next||Math.hypot(seam.x-next.x,seam.y-next.y)>.001||Math.abs(delta(seam.angle,next.angle))>.001)return null;
  for(let k=1;k<leg.poses.length;k++){
   const a=leg.poses[k-1],b=leg.poses[k],dt=b.travel-a.travel;
   if(!(dt>0)||![a.x,a.y,a.angle,b.x,b.y,b.angle].every(Number.isFinite))return null;
   speed=Math.max(speed,Math.hypot(b.x-a.x,b.y-a.y)/dt);
   turn=Math.max(turn,Math.abs(delta(a.angle,b.angle))/dt);
  }
 }
 const rates={speed,turn};memo.set(route,rates);return rates;
}

export function makeBusSchedule(route,beat,{offset=0,layoverAt=1}={}){
 if(!dynamics(route)||!(beat>0)||!Number.isFinite(beat)||!Number.isFinite(offset)||![0,1].includes(layoverAt))return null;
 const multiple=Math.max(1,Math.ceil(route.cycleMs/beat-1e-10));
 if(multiple>8)return null;
 const period=multiple*beat,extra=Math.max(0,period-route.cycleMs);
 const dw=(route.cycleMs-route.legs.reduce((n,l)=>n+l.travel,0))/2;
 if(!(dw>0))return null;
 return {route,beat,multiple,period,offset:mod(offset,period),extra,layoverAt,dwell:dw,
  holdStart:layoverAt?(dw+route.legs[0].travel):0};
}

export function scheduledBusAt(t,service){
 if(!service||!Number.isFinite(t)||t<0)return null;
 const raw=t-service.offset,p=mod(raw,service.period),s=service.holdStart;
 const nominal=p<s?p:p<s+service.extra?s:p-service.extra;
 const at=compiledPhysicalBusAt(Math.min(nominal,service.route.cycleMs-1e-7),service.route);
 if(!at)return null;
 const layover=p>=s&&p<s+service.extra;
 // Short circuits can unload at the independent terminal before layover;
 // boarding there still waits for the published departure dwell.
 const alightOnly=layover&&service.layoverAt===1&&p-s<Math.min(3500,service.extra);
 if(alightOnly)return {...at,cycle:Math.floor(raw/service.period),alightOnly:true};
 return {...at,cycle:Math.floor(raw/service.period),...(layover?{
  occupiedStop:at.atStop,atStop:null,stopped:false,layover:true,
  doorX:undefined,doorY:undefined,footX:undefined,footY:undefined
 }:{})};
}

// A centre sample expanded by max translation and corner rotation over the
// half interval encloses every pose in that interval, even when a
// turn or a continuous stop-phase transition lies between samples.
function envelope(p,service,halfStep){
 const rate=dynamics(service.route);
 const pad=rate.speed*halfStep+2*radius*Math.sin(Math.min(Math.PI,rate.turn*halfStep)/2)+.005;
 const c=Math.cos(p.angle),s=Math.sin(p.angle);
 return {x:p.x,y:p.y,c,s,halfLength:halfLength+pad,halfWidth:halfWidth+pad,
  reach:(halfLength+pad)*Math.abs(c)+(halfWidth+pad)*Math.abs(s),
  height:(halfLength+pad)*Math.abs(s)+(halfWidth+pad)*Math.abs(c),stop:p.occupiedStop??p.atStop};
}
export function validateBusSchedules(a,b,{sampleMs=120}={}){
 if(!a||!b||a.route.key===b.route.key||a.beat!==b.beat||!(sampleMs>=30&&sampleMs<=500))
  return {ok:false,reason:'unverified-schedule'};
 const period=a.beat*a.multiple*b.multiple/gcd(a.multiple,b.multiple),steps=Math.ceil(period/sampleMs),dt=period/steps;
 if(steps>50000)return {ok:false,reason:'unverified-schedule'};
 for(let i=0;i<steps;i++){
  const time=(i+.5)*dt;
  const x=envelope(scheduledBusAt(time,a),a,dt/2),y=envelope(scheduledBusAt(time,b),b,dt/2);
  if(Math.abs(x.x-y.x)>x.reach+y.reach||Math.abs(x.y-y.y)>x.height+y.height)continue;
  if(!stationaryRoadOverlap(x,y))continue;
  return {ok:false,reason:x.stop&&y.stop?'shared-berth':'overlapping-approach',
   seconds:time/1000,stopA:x.stop,stopB:y.stop,xy:[x.x,x.y],paired:[y.x,y.y]};
 }
 return {ok:true,period,steps,maxIntervalMs:dt};
}

export function busGeometryStamp(route){
 if(!dynamics(route))return null;
 let h=2166136261;
 for(const leg of route.legs)for(const p of leg.poses){
  for(const n of [p.x,p.y,p.angle,p.travel])h=Math.imul(h^(Math.round(n*1000)|0),16777619)
 }
 return (h>>>0).toString(16).padStart(8,'0');
}

export function sharedBusVariant(spec){
 return Object.hasOwn(sharedBusRouteVariants,spec?.key)?sharedBusRouteVariants[spec.key]:spec
}
export function bindCertifiedBusSchedule(route){
 const policy=Object.hasOwn(sharedBusTimetable,route?.key)?sharedBusTimetable[route.key]:null;
 if(!policy||route.name!==policy.name||Math.abs(route.cycleMs-policy.nativeMs)>.001||
    busGeometryStamp(route)!==policy.geometry)return null;
 const schedule=makeBusSchedule(route,sharedBusBeat,policy);
 return schedule?.multiple===policy.multiple?schedule:null
}
