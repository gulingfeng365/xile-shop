import {civicFeeder} from './city2d-apricot-civic-geometry.js';
import {compiledPhysicalBusAt,nextPhysicalBusWindow,physicalBusWork} from './city2d-physical-bus.js';
import {streetBusAccess} from './city2d-vehicles.js';
import {pedestrianVehicleBlocked,streetBusStandingPoint} from './city2d-traffic.js';
export {civicFeeder};
const stopMs=9000;

// Integer repetitions of the existing short schedule, no drift when rounds
// repeat. Extra time is spent parked at the non-shared city hall stop.
export function clockedCivicFeeder(short,long,policy){
 if(!short||!long||short.key===long.key||long.key!==civicFeeder.key||!policy)return null;
 if(Math.abs(short.cycleMs-policy.shortMs)>.01||Math.abs(long.cycleMs-policy.baseCivicMs)>.01||
  !Number.isFinite(policy.offset)||policy.offset<0||!Number.isSafeInteger(policy.multiple)||policy.multiple<1)return null;
 const period=short.cycleMs*policy.multiple,hold=period-long.cycleMs;
 if(hold<0||policy.offset>=period)return null;
 return {period,hold,offset:policy.offset,route:long};
}
export function civicFeederAt(phase,compiled){
 if(!compiled||!Number.isFinite(phase)||phase<0)return null;
 const {period,hold,offset,route}=compiled;
 const shifted=phase+offset,cycle=Math.floor(shifted/period),q=shifted-cycle*period;
 const pose=compiledPhysicalBusAt(Math.max(0,q-hold),route);
 if(!pose)return null;
 pose.cycle=cycle;pose.vehicleId=route.key;
 if(q<hold){
  // At the first cycle's start there is no arriving ride. Later, the
  // original vehicle unloads, then closes for the layover. Never a departure.
  const unloading=cycle>0&&q<stopMs;
  pose.stopped=q<stopMs;
  if(unloading){pose.alightOnly=true;pose.alightStop=pose.atStop}
  else{pose.doorX=undefined;pose.doorY=undefined}
  pose.atStop=null;
 }
 const opens=cycle*period-offset+hold;
 pose.arrivalPhase=pose.nextStop===route.stations[1].name?
  opens+stopMs+route.legs[0].travel: (cycle+1)*period-offset;
 return pose;
}

// This is a same-page ride stamp, not a durable seat receipt or fare.
export function stampCivicFeederRide(phase,compiled,from,to,seen){
 const p=civicFeederAt(phase,compiled);
 if(!p||!seen||p.atStop!==from||p.nextStop!==to||p.alightOnly||seen.alightOnly||
    seen.route!==p.route||seen.vehicleId!==p.vehicleId||seen.cycle!==p.cycle||
    seen.atStop!==from||seen.nextStop!==to||
    !streetBusAccess(p)||!streetBusAccess(seen)||p.doorX!==seen.doorX||p.doorY!==seen.doorY)return null;
 const returnToHall=to===compiled.route.stations[0].name;
 return {survey:compiled,route:p.route,vehicle:p.vehicleId,from,to,cycle:p.cycle+(returnToHall?1:0),
  returnToHall,arrives:p.arrivalPhase,closes:p.arrivalPhase+(returnToHall?Math.min(stopMs,compiled.hold):stopMs)};
}

export function civicFeederAlighting(stamp,compiled,phase,bus,rendered,{walkable,bodies=[]}={}){
 if(!stamp||stamp.survey!==compiled||!Number.isFinite(phase)||phase<stamp.arrives||phase>=stamp.closes||
    typeof walkable!=='function'||!Array.isArray(bodies))return null;
 const matches=v=>v?.route===stamp.route&&v.vehicleId===stamp.vehicle&&v.cycle===stamp.cycle&&v.stopped&&
  v.nextStop===stamp.from&&(stamp.returnToHall?v.alightOnly&&v.alightStop===stamp.to:!v.alightOnly&&v.atStop===stamp.to);
 if(!matches(bus)||!matches(rendered))return null;
 const door=streetBusAccess(bus),shown=streetBusAccess(rendered);
 if(door?.side!==1||shown?.side!==1||
    Math.hypot(door.thresholdX-shown.thresholdX,door.thresholdY-shown.thresholdY)>.01||
    Math.hypot(door.curbX-shown.curbX,door.curbY-shown.curbY)>.01)return null;
 const p=streetBusStandingPoint(bus,door),{thresholdX:x,thresholdY:y}=door;
 const n=Math.max(1,Math.ceil(Math.hypot(p.x-x,p.y-y)/2));
 for(let k=0;k<=n;k++)if(!walkable(x+(p.x-x)*k/n,y+(p.y-y)*k/n))return null;
 const others=bodies.filter(q=>q&&q.level!=='underpass'&&(q.kind!=='bus'||q.route!==bus.route||
  Math.hypot(q.x-bus.x,q.y-bus.y)>.01));
 return pedestrianVehicleBlocked(others,x,y,p.x,p.y)?null:p;
}

// At City Hall, unloading or the closed layover do not count as the
// next boarding opportunity. Use the same hold as the rendered bus.
export function civicFeederNextArrival(phase,compiled,name){
 if(!compiled)return null;
 const {period,hold,offset,route}=compiled;
 const stop=route.stations.findIndex(p=>p.name===name);
 if(stop<0)return null;
 return nextPhysicalBusWindow(phase,period,hold-offset+(stop?stopMs+route.legs[0].travel:0),stopMs);
}

// Lease only a few ms of the renderer schedule per pump. Until its exact
// current map passes geometry, no vehicle or line is declared available.
export function civicFeederRegistry(policy){
 let worldRef,work,compiled,finish=false;
 return {
  reset(){worldRef=null;work=null;compiled=null;finish=false},
  pump(world,short,ms=4){
   if(worldRef!==world){this.reset();worldRef=world}
   if(finish||!world||!short||!policy)return;
   work??=physicalBusWork(world,civicFeeder);
   const until=performance.now()+ms;
   do{
    const part=work.next();
    if(part.done){finish=true;compiled=clockedCivicFeeder(short,part.value,policy);work=null;return}
   }while(performance.now()<until);
  },
  settled(world){return worldRef===world&&finish},
  compiled(world){return worldRef===world?compiled:null},
  at(world,t){return civicFeederAt(t,this.compiled(world))},
  nextArrival(world,t,name){return civicFeederNextArrival(t,this.compiled(world),name)}
 }
}
