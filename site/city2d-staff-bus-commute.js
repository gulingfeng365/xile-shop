import {readPublicClock} from './city2d-world-calendar.js';
import {identity,locate,delayAt,routinePhase} from './city2d-routine.js';
import {streetBusStandingPoint} from './city2d-traffic.js';
import {blocker} from './city2d-geometry.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
import {walkingConnectionDistance} from './city2d-traffic-clock.js';

const valid=p=>[p?.x,p?.y].every(Number.isFinite);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const stationPoint=(bus,stop)=>{
 if(!bus?.bus||!bus.stopped||bus.atStop!==stop)return null;
 return streetBusStandingPoint(bus);
};

// Registry provides existing operating legs and the same vehicle timeline
// used on the map. This projects an itinerary, never creates a passenger.
export function chooseWorkerCommute({world,registry,from,work,atMotion,untilMotion,walkingPace,walk,maxAccess=1700}){
 if(!valid(from)||!valid(work)||!Number.isFinite(atMotion)||atMotion<0||
    !Number.isFinite(untilMotion)||untilMotion<=atMotion||!(walkingPace>0)||
    typeof walk!=='function')return {kind:'unavailable'};
 const base=walk(from,work),direct=Number.isFinite(base)&&base>=gap(from,work)-1e-6?base:null;
 const fallback=direct===null?{kind:'unavailable'}:{kind:'walk',walkDistance:direct};
 let best=null,attempts=0;
 const legs=registry?.services(world)??[];
 for(const leg of legs){
  const route=leg.line?.route;
  if(leg.line?.mode!=='公交'||!route||leg.from===leg.to)continue;
  const rough=registry.nextArrival(world,atMotion,route,leg.from);
  if(!Number.isFinite(rough)||rough<atMotion||rough>=untilMotion)continue;
  const first=registry.at(world,rough+.01,route),entry=stationPoint(first,leg.from);
  if(!valid(entry)||first.alightOnly||first.nextStop!==leg.to||first.route!==route||
     gap(from,entry)>maxAccess||!Number.isFinite(first.arrivalPhase))continue;
  const dest=registry.at(world,first.arrivalPhase+.01,route),exit=stationPoint(dest,leg.to);
  if(!valid(exit)||dest.route!==route||dest.vehicleId!==first.vehicleId||gap(exit,work)>maxAccess||
     (direct!==null&&gap(from,entry)+gap(exit,work)>=direct))continue;
  if(attempts++>=12)break;
  const access=walk(from,entry),egress=walk(exit,work);
  if(![access,egress].every(n=>Number.isFinite(n)&&n>=0&&n<=maxAccess)||
     access<gap(from,entry)-1e-6||egress<gap(exit,work)-1e-6)continue;
  const ready=atMotion+access/walkingPace,open=registry.nextArrival(world,ready,route,leg.from);
  if(!Number.isFinite(open)||open<ready||open>=untilMotion)continue;
  const bus=registry.at(world,open+.01,route),a=stationPoint(bus,leg.from);
  if(!valid(a)||gap(a,entry)>.01||bus.alightOnly||bus.nextStop!==leg.to||bus.route!==route||
     !bus.vehicleId||!Number.isFinite(bus.arrivalPhase)||bus.arrivalPhase<=open)continue;
  const arrived=registry.at(world,bus.arrivalPhase+.01,route),b=stationPoint(arrived,leg.to);
  if(!valid(b)||gap(b,exit)>.01||arrived.route!==route||arrived.vehicleId!==bus.vehicleId)continue;
  const eta=bus.arrivalPhase+egress/walkingPace;
  if(eta>untilMotion||direct!==null&&eta>=atMotion+direct/walkingPace||best&&eta>=best.eta)continue;
  best={kind:'bus-option',route,from:leg.from,to:leg.to,vehicle:bus.vehicleId,cycle:bus.cycle,
   departureDoorMotion:open,alightingMotion:bus.arrivalPhase,eta,walkDistance:access+egress};
 }
 return best??fallback;
}

// For existing staff only: no synthetic worker, employer, home, or job.
// Not a public endpoint: resident/company records remain in the simulation.
export function staffCommuteRead({world,staffId,companies,changes={},clock,registry}={}){
 const c=readPublicClock(clock);
 if(!world||!c?.epoch||c.paused)return {kind:'unavailable'};
 const p=identity(staffId);
 if(!Number.isSafeInteger(p?.index))return {kind:'unavailable'};
 const firm=companies?.[p.firm],employee=firm?.crew?.[p.slot];
 if(!firm?.open||firm.sealed||employee?.id!==p.id||employee.index!==p.index||employee.detained||employee.resting)
  return {kind:'unavailable'};
 const note=changes[p.id],scheduled=routinePhase(p,c.worldMs,delayAt(note,c.worldMs));
 if(scheduled.index!==0||note?.until>c.worldMs)return {kind:'not-commuting'};
 const q=locate(world,p,c.worldMs,companies,changes,true);
 if(q?.room!=='street'||!q.commuting||!q.speech?.workplace||!q.speech?.actuallyWalking||
    !Array.isArray(q.door)||!world.venues?.has(q.entrance?.split(':')[0]))return {kind:'not-commuting'};
 const from={x:q.x,y:q.y},work={x:q.door[0],y:q.door[1]};
 const walkable=(x,y)=>!blocker('street',x,y,world,true)&&pedestrianRoadPlace(world.at(x,y),x,y)!=='road';
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
 const plan=chooseWorkerCommute({world,registry,from,work,atMotion:c.phase,
  untilMotion:c.phase+scheduled.remainingMs/c.rate,walkingPace:32*c.rate/1000,walk});
 return {...plan,workplace:q.destination};
}
