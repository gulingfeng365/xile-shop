// Dedicated airside express. Both transfer halls are inside the secured
// areas. A vehicle continuously circulates on the two tracks and end loops.
// All public times are server motionMs, including waiting and the lifts.
import {metre as m} from './city2d-grid.js';
import {routeMetres} from './city2d-map-contract.js';
import {airGate,airAirport} from './city2d-rebuild-air-airport.js';
import {immutable,airGap} from './city2d-rebuild-air-geometry.js';
import {speedProfile,speedAt,motionSeconds,motionDuration} from './city2d-rebuild-air-kinematics.js';

const radius=18,width=2.8,length=12;
const boardMs=2000,dwellMs=12000;
const cache=new WeakMap(),time=t=>Number.isSafeInteger(t)&&t>=0;
const check=(ok,why='invalid airport express')=>{if(!ok)throw Error(why)};
const mod=(n,k)=>((n%k)+k)%k;
const clamp=x=>Math.min(1,Math.max(0,x));
const yaw=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);

// Station A is the airport desk. Station B is within the elevated apron.
export function airportExpress(site){
  check(site&&airAirport(site.id)===site);
  if(cache.has(site))return cache.get(site);
  const {from,to,startM,endM,distanceM,slope}=site.tunnel;
  const heading=yaw(from,to),sn=Math.sin(heading),cs=Math.cos(heading);
  const point=(x,y)=>[from[0]+m*(cs*x-sn*y),from[1]+m*(sn*x+cs*y)];
  const railM=Math.hypot(distanceM,endM-startM);
  const ride=speedProfile(railM,0,40,1.1,1.2),turn=speedProfile(Math.PI*radius,0,4.5,1,1);
  const rideMs=motionDuration(ride.duration),turnMs=motionDuration(turn.duration);
  const halfMs=rideMs+turnMs+dwellMs*2,cycleMs=halfMs*2;
  const fleetSize=Math.max(2,Math.floor(cycleMs/58000));
  const id='xla-express-'+site.city;
  const vehicles=Array.from({length:fleetSize},(_,k)=>({index:k,id:id+'/'+(k+1),
    offsetMs:Math.floor(k*cycleMs/fleetSize)}));
  const line=immutable({id,name:site.name+'捷运',from,to,startM,endM,distanceM,slope,heading,
    railM,point,radius,width,length,ride,turn,rideMs,turnMs,halfMs,dwellMs,cycleMs,
    maxWaitMs:Math.ceil(cycleMs/fleetSize),vehicles});
  cache.set(site,line);return line;
}

export function expressAt(line,index,nowMs){
  const car=line?.vehicles?.[index];
  check(car&&Number.isInteger(index)&&Number.isFinite(nowMs)&&nowMs>=0);
  const t=mod(nowMs-car.offsetMs,line.cycleMs);
  const sign=t<line.halfMs?1:-1,phaseMs=t%line.halfMs;
  const {distanceM:len,ride,turn,rideMs,turnMs,startM,endM}=line;
  const forward=sign===1;
  let x=forward?0:len,v=-sign*radius,a=forward?0:Math.PI,speedMps=0;
  let phase,stop=null;
  if(phaseMs<rideMs){
    phase='ride';
    const travel=speedAt(ride,motionSeconds(phaseMs));
    const f=travel.distance/ride.distance;
    x=len*(forward?f:1-f);speedMps=travel.speed;
  }else{
    x=forward?len:0;stop=forward?'B':'A';
    if(phaseMs<rideMs+dwellMs)phase='unload';
    else if(phaseMs<rideMs+dwellMs+turnMs){
      phase='turn';stop=null;
      const arc=speedAt(turn,motionSeconds(phaseMs-rideMs-dwellMs));
      const r=arc.distance/radius;
      x+=sign*radius*Math.sin(r);v*=Math.cos(r);a+=r;speedMps=arc.speed;
    }else{
      phase='load';v*=-1;a+=Math.PI;
    }
  }
  const heading=line.heading+a;
  return {vehicleId:car.id,point:line.point(x,v),heading:Math.atan2(Math.sin(heading),Math.cos(heading)),
    elevationM:startM+(endM-startM)*clamp(x/len),phase,stop,speedMps};
}

export function nextExpress(line,readyMs,reverse=false){
  check(time(readyMs)&&typeof reverse==='boolean');
  let best;
  for(const car of line.vehicles){
    const offset=car.offsetMs+(reverse?line.halfMs:0);
    const start=readyMs+boardMs,delta=mod(offset-start,line.cycleMs);
    const departMs=start+delta;
    if(!best||departMs<best.departMs)best={index:car.index,vehicleId:car.id,
      departMs,arriveMs:departMs+line.rideMs};
  }
  check(time(best?.arriveMs));return best;
}

function travel(initialPoint,startMs,level){
  const steps=[];
  let point=initialPoint,now=startMs,z=level;
  function add(phase,end,durationMs,toM=z,data={}){
    if(!durationMs)return;
    const endMs=now+durationMs;
    check(time(endMs)&&durationMs>0);
    steps.push({phase,a:point,b:end,startMs:now,endMs,durationMs,fromM:z,toM,...data});
    point=end;now=endMs;z=toM;
  }
  function walk(phase,path,belt=false){
    check(airGap(path[0],point)<1e-7);
    for(let i=1;i<path.length;i++){
      const d=airGap(point,path[i]);
      if(d<1e-7)continue;
      const express=belt&&i===2&&d>=30;
      // The covered concourse has a moving walk, with clear ends for
      // boarding and alighting. Neither the apron nor the platform does.
      if(express){
        const a=point,end=path[i],at=u=>a.map((n,k)=>n+(end[k]-n)*u/d);
        add(phase,at(2),Math.ceil(2000/1.4));
        add('belt',at(d-2),Math.ceil((d-4)*1000/2.3));
        add(phase,end,Math.ceil(2000/1.4));
      }else add(phase,path[i],Math.ceil(d*1000/1.4));
    }
  }
  function lift(toM){
    const profile=speedProfile(Math.abs(toM-z),0,6,1.3,1.3);
    add('lift',point,4000+Math.ceil(profile.duration*1000),toM,{profile});
  }
  return {steps,walk,lift,add,time:()=>now,point:()=>point};
}

// From the original desk to the named airside gate, or exactly the reverse.
// Booking windows must account for this complete trip, including doors.
export function airTransfer(site,service,startMs,reverse=false){
  const gate=airGate(site?.id,service);
  check(gate&&time(startMs)&&typeof reverse==='boolean');
  const line=airportExpress(site),s=reverse?-1:1;
  const walk=(path)=>reverse?path.slice().reverse():path;
  const p=travel(reverse?gate.gate:site.gatePoint,startMs,reverse?site.deckM:site.terminalM);
  const x=reverse?line.distanceM:0,y=reverse?0:line.distanceM;
  const platform=u=>line.point(u,-s*(radius-width/2-.8)),car=u=>line.point(u,-s*radius);
  p.walk(reverse?'hall':'concourse',walk(reverse?gate.walk:site.concourse),reverse);
  p.lift(reverse?line.endM:line.startM);
  p.walk('platform',[p.point(),platform(x)]);
  const readyMs=p.time(),departure=nextExpress(line,readyMs,reverse);
  const {departMs,arriveMs,index,vehicleId}=departure;
  const waitMs=departMs-boardMs-readyMs;
  p.add('wait-express',p.point(),waitMs);
  p.add('board-express',car(x),boardMs);
  p.add('express',car(y),line.rideMs,reverse?line.startM:line.endM,{index});
  p.add('leave-express',platform(y),boardMs);
  p.walk('platform',[p.point(),reverse?site.shaft:site.dock.point]);
  p.lift(reverse?site.terminalM:site.deckM);
  p.walk(reverse?'concourse':'hall',walk(reverse?site.concourse:gate.walk),!reverse);
  const endMs=p.time(),walkM=routeMetres(gate.walk)+routeMetres(site.concourse)+2*radius;
  return {siteId:site.id,service,reverse,gate:gate.code,startMs,endMs,steps:p.steps,
    walkM,durationMs:endMs-startMs,line,waitMs,departMs,arriveMs,index,vehicleId};
}

export function transferAt(plan,nowMs){
  check(Number.isFinite(nowMs)&&nowMs>=plan.startMs);
  const part=plan.steps.find(q=>q.endMs>nowMs)??plan.steps.at(-1);
  const {phase,a,b,durationMs,fromM,toM}=part;
  const {line,endMs,vehicleId}=plan;
  let point,heading,elevationM,speedMps;
  const t=Math.min(durationMs,nowMs-part.startMs),done=nowMs>=endMs;
  if(phase==='express'){
    const car=expressAt(line,part.index,nowMs);
    point=car.point;heading=car.heading;elevationM=car.elevationM;speedMps=car.speedMps;
  }else{
    const f=t/durationMs;
    point=a.map((n,k)=>n+(b[k]-n)*f);
    heading=yaw(a,b);elevationM=fromM;
    speedMps=airGap(a,b)*1000/durationMs;
    if(phase==='lift'){
      const rise=speedAt(part.profile,(t-2000)/1000);
      elevationM+=Math.sign(toM-fromM)*rise.distance;
      speedMps=rise.speed;
    }
  }
  return {point,elevationM,heading,speedMps:done?0:speedMps,phase,done,
    vehicleId,phaseLeftMs:durationMs-t,remainingMs:Math.max(0,endMs-nowMs)};
}

// Safe for guide panels and public replies. Avoid serialising the complete
// vehicle roster, interpolators or future internal route state.
export function transferInfo(plan){
  const {siteId,service,gate,reverse,startMs,endMs,index,vehicleId,durationMs,waitMs,departMs,
    arriveMs,walkM,line}=plan;
  return {siteId,service,gate,reverse,startMs,endMs,durationMs,waitMs,departMs,arriveMs,index,vehicleId,
    lineId:line.id,name:line.name,distanceM:Math.round(line.railM),walkM:Math.ceil(walkM)};
}
