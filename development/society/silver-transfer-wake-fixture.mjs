// Isolated mixed transit wake guard. A clock cannot write an alighting receipt.
// Until there is an actual server producer/consumer path, not production transit.
import {readPublicClock} from '../../site/city2d-world-calendar.js';
import {busSeatScope,confirmedBusResumePhase} from '../../site/city2d-bus-continuation.js';
import {silverRightArrival,silverRightRunAt} from '../../site/city2d-physical-bus.js';

export function silverTransferDoorAfterWake(ride,route,obs,readAcceptedDoor){
 const clock=readPublicClock(obs?.clock);
 if(!clock||clock.paused||obs.hidden||obs.paused!==false||
    busSeatScope(ride?.scope,obs.scope,obs.rejected)!=='same')return null;
 const phase=confirmedBusResumePhase({before:ride.lastPhase,wallBefore:ride.wallAt,
  sample:obs.clock,wallAfter:obs.wallAt});
 if(phase===null)return null;
 const boarded=silverRightRunAt(ride.boardedPhase,route,ride.key);
 const originalDoor=silverRightRunAt(ride.arrivalPhase,route,ride.key);
 const active=silverRightRunAt(phase,route,ride.key);
 const standing=silverRightArrival(ride,route,phase);
 const painted=obs.frame;
 if(!standing||!boarded||!originalDoor?.stopped||!active?.stopped||!painted||
    boarded.vehicleId!==ride.vehicleId||boarded.cycle!==ride.boardingCycle||
    originalDoor.nextStop!==ride.from||originalDoor.atStop!==ride.to||
    originalDoor.vehicleId!==boarded.vehicleId||active.vehicleId!==boarded.vehicleId||
    active.atStop!==ride.to||active.cycle!==originalDoor.cycle||active.nextStop!==ride.from||
    painted.phase!==phase||painted.vehicleId!==active.vehicleId||painted.cycle!==active.cycle||
    painted.atStop!==active.atStop||painted.nextStop!==active.nextStop||painted.stopped!==true||
    painted.doorX!==active.doorX||painted.doorY!==active.doorY)return null;
 // The fixture reader can withhold authorization; do not mint it from phase or pose.
 const key={scope:ride.scope,route:ride.key,vehicleId:boarded.vehicleId,boardingCycle:boarded.cycle,
  arrivalCycle:originalDoor.cycle,from:ride.from,to:ride.to,phase};
 const receipt=typeof readAcceptedDoor==='function'?readAcceptedDoor(key):null;
 if(!receipt||receipt.state!=='confirmed-alight'||Object.keys(key).some(k=>key[k]!==receipt[k]))return null;
 return {name:ride.to,x:standing.x,y:standing.y,route:ride.key};
}
