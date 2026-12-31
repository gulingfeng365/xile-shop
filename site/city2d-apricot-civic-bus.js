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


// Existing local passenger only: reconstruct the one original timetable
// run from its saved exact arrival and currently verified physical table.
// This does not issue a seat, fee, new trip, or formal transport proof.
export function civicFeederRideProof(ride,compiled,phase){
 if(ride?.key!==civicFeeder.key||compiled?.route?.key!==civicFeeder.key||
    !Number.isFinite(phase)||!Number.isFinite(ride.arrivalPhase)||ride.vehicleId!=null||ride.line?.throughVehicle!=null)return null;
 const {route,period,hold,offset}=compiled,stops=route.stations;
 if(!Array.isArray(stops)||stops.length!==2||!Array.isArray(route.legs)||route.legs.length!==2||
    ![period,hold,offset,route.cycleMs,route.legs[0].travel].every(Number.isFinite)||
    period<=0||hold<0||Math.abs(hold+route.cycleMs-period)>.005)return null;
 const origin=stops.findIndex(p=>p.name===ride.from),target=stops[1-origin];
 if(origin<0||!target||target.name!==ride.to||ride.from===ride.to)return null;
 const arrival=ride.arrivalPhase,first=stopMs+route.legs[0].travel;
 const divisor=(arrival+offset-(origin?period:hold+first))/period;
 const cycle=Math.round(divisor);
 if(!Number.isSafeInteger(cycle)||cycle<0||Math.abs(divisor-cycle)*period>.005||
    ride.cycle!=null&&ride.cycle!==cycle)return null;
 const departure=cycle*period-offset+hold+(origin?first:0);
 const expected=origin?(cycle+1)*period-offset:cycle*period-offset+hold+first;
 if(Math.abs(expected-arrival)>.005||phase<departure)return null;
 // An old accepted local ride lacked an explicit boarding phase. The exact
 // saved arrival selects its original run; sample that run's lawful door
 // window without manufacturing a new actual boarding time.
 const knownBoard=ride.boardedPhase!=null;
 const board=knownBoard?ride.boardedPhase:departure+1;
 if(!Number.isFinite(board)||board<departure||board>=departure+stopMs||phase<board)return null;
 const boarded=civicFeederAt(board,compiled);
 if(!boarded||boarded.route!==ride.key||boarded.cycle!==cycle||!boarded.stopped||
    boarded.atStop!==ride.from||boarded.nextStop!==ride.to||
    Math.abs(boarded.arrivalPhase-arrival)>.005)return null;
 if(phase<expected)return {cycle,arrived:false,curb:null};
 const sample=civicFeederAt(expected+Math.min(1,phase-expected),compiled);
 const arrived=sample?.stopped&&(origin
  ?sample.cycle===cycle+1&&(sample.atStop===ride.to||sample.passengerLayover?.name===ride.to)
  :sample.cycle===cycle&&sample.atStop===ride.to);
 if(!arrived||![target.footX,target.footY].every(Number.isFinite)||
    sample.footX!==target.footX||sample.footY!==target.footY)return null;
 return {cycle,arrived:true,curb:{x:target.footX,y:target.footY}};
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
