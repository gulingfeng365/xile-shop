import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {silverRightBus,silverRightRunAt} from '../../site/city2d-physical-bus.js';

// Internal read-only contract for one certified circuit. Both inputs must
// come from in-process providers: raw WORLD_CLOCK and a physical survey
// compiled against the reviewed world. This module is not an HTTP handler.
// A scheduled dwell is not evidence of an open door or a player's presence.
export function readSilverBusTimetable(wireClock,compiled,{dual=false}={}){
 if(compiled?.key!==silverRightBus.key||!Number.isFinite(compiled.cycleMs)||compiled.cycleMs<=0||
    compiled.stations?.length!==2||!compiled.stations.every((s,i)=>s.name===silverRightBus.stops[i].name)||
    compiled.legs?.length!==2||!compiled.legs.every(leg=>Number.isFinite(leg.travel)&&leg.travel>0))return null;
 let clock;
 try{clock=admittedWorldClock(wireClock,{dual})}catch{return null}
 const motionMs=clock.protocol===dualPhaseV1?clock.motionMs:clock.worldMs/50;
 const run=silverRightRunAt(motionMs,compiled);
 const target=compiled.stations.findIndex(s=>s.name===run?.nextStop);
 if(target<0||!Number.isSafeInteger(run?.cycle)||run.cycle<0||!Number.isFinite(run.arrivalPhase)||
    run.arrivalPhase<=motionMs||typeof run.vehicleId!=='string'||!run.vehicleId||
    typeof run.groundRevision!=='string'||!run.groundRevision||
    run.stopped&&run.atStop!==compiled.stations[1-target].name)return null;
 // Deliberately omit coordinates, door state, account IDs and any receipt.
 return {
  source:'silver-reviewed-timetable-v1',route:run.route,vehicleId:run.vehicleId,
  routeRevision:run.groundRevision,cycle:run.cycle,from:compiled.stations[1-target].name,to:run.nextStop,
  worldMs:clock.worldMs,motionMs,clockRevision:clock.revision,paused:clock.paused,
  scheduledDwell:run.stopped===true,nextArrivalMotionMs:run.arrivalPhase
 };
}
