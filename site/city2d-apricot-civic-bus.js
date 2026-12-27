import {civicFeeder} from './city2d-apricot-civic-geometry.js';
import {compiledPhysicalBusAt,nextPhysicalBusWindow,physicalBusWork} from './city2d-physical-bus.js';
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
 pose.cycle=cycle;
 pose.departureOnly=hold>0&&pose.atStop===route.stations[0].name;
 if(q<hold)pose.passengerLayover={...route.stations[0],elapsed:q};
 if(q<hold){
  // Unload on arrival, then close for the layover. Neither is a departure.
  pose.stopped=q<stopMs;pose.atStop=null;pose.doorX=undefined;pose.doorY=undefined;
 }
 const opens=cycle*period-offset+hold;
 pose.arrivalPhase=pose.nextStop===route.stations[1].name?
  opens+stopMs+route.legs[0].travel: (cycle+1)*period-offset;
 return pose;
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
