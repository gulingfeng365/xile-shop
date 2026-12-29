import assert from 'node:assert/strict';
import {planFootway} from '../../../../site/city2d-rebuild-itinerary.js';
import {replay} from '../itinerary-audit.mjs';
import {precision} from '../station-scan.mjs';
import {policy} from '../station-policy.mjs';

const cap=policy.maxLegM;

// A public timetable and a moving vehicle are not permission to board.
// Sample both door windows and the travel phase at the actual arrival time.
// The synthetic visit drives the pure renderer only. There is no ticket.
export function movement(runtime,leg,atMs){
  const {original,visit:{linkCall,linkVehicle,linkPose,stationEntry},motion:{linkWalk}}=runtime;
  const origin=leg.origin,destination=leg.destination;
  const trip={start:origin.street,enteredMs:atMs};
  const access=stationEntry(leg,trip),ready=atMs+access.durationMs;
  const call=linkCall(leg,ready);
  if(!call)return null;
  const boardedMs=Math.max(ready,call.openMs);
  const boarding=linkVehicle(leg,call,boardedMs,original);
  const opening=linkVehicle(leg,call,call.alightMs,original);
  const moving=linkVehicle(leg,call,Math.floor((call.departMs+call.arriveMs)/2),original);
  if(!boarding?.canBoard||!opening?.canAlight||!moving||boarding.atStop!==leg.from||opening.atStop!==leg.to)return null;
  const board=linkWalk([origin.platform,origin.door]),cross=linkWalk([destination.door,destination.platform]);
  if(boardedMs+board.durationMs>call.departMs||call.alightMs+cross.durationMs>call.clearMs)return null;
  const following=linkCall(leg,call.boardUntilMs+1);
  if(!following||following.runId===call.runId||following.dockMs<=call.dockMs)return null;
  // A vehicle's cycle and a passenger's wait differ on a staggered fleet.
  const intervalMs=leg.period?leg.period/(leg.vehicles?.length??1):following.dockMs-call.dockMs;
  assert(Math.abs(intervalMs-(following.dockMs-call.dockMs))<1+1e-8);
  const exitMs=call.alightMs+cross.durationMs;
  const done=exitMs+destination.access.durationMs;
  Object.assign(trip,{runId:call.runId,boardedMs,alightedMs:call.alightMs,exitMs});
  const result=linkPose(leg,trip,done,original);
  if(result?.stage!=='outside')return null;
  assert.deepEqual(result.point,destination.street);
  return {actualMs:done-atMs,expectedMs:access.durationMs+intervalMs/2+done-call.boardUntilMs,
    entryM:access.distanceM+board.distanceM,exitM:cross.distanceM+destination.access.distanceM,
    intervalMs,boardedMs,vehicleId:call.vehicleId,runId:call.runId,done};
}

export function surfacePath(ctx,runtime,legs,fares,runHost=false){
  const {pin}=ctx;
  const ground=runtime.linkApproachGround(ctx.ground,legs.map(q=>q.origin.street));
  function foot(from,to,reserved){
    if(reserved>=cap)return null;
    const plan=planFootway({pin,ground,from,to,walkLimitM:cap-reserved});
    if(!plan||plan.distanceM+reserved>cap)return null;
    if(runHost)replay(plan,[],ground);
    return plan;
  }
  return (from,to,back=false)=>{
    const leg=legs[back?1:0],{origin,destination}=leg;
    const first=foot(from,{id:origin.siteId,point:origin.street},origin.access.distanceM);
    if(!first)return null;
    const ride=movement(runtime,leg,ctx.metro.clock().motionMs+first.durationMs);
    if(!ride||ride.entryM+first.distanceM>cap)return null;
    const last=foot({id:destination.siteId,point:destination.street},to,ride.exitM);
    if(!last)return null;
    const surface=first.durationMs+last.durationMs;
    const fare=fares.urban([{mode:leg.mode,metres:leg.km*1000,atMs:ride.boardedMs}]).total;
    return {expectedMs:surface+ride.expectedMs,actualMs:surface+ride.actualMs,
      entryM:first.distanceM+ride.entryM,exitM:last.distanceM+ride.exitM,changeM:0,fare,
      rideM:precision(leg.km*1000),intervalMs:ride.intervalMs};
  };
}
