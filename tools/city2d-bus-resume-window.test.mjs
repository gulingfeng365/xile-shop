import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedBusResumePhase,stampApricotBoarding,apricotBoardingState} from '../site/city2d-bus-continuation.js';
import {apricotBusAt} from '../site/city2d-physical-bus.js';
import {compileApricotBus,apricotBus} from '../site/city2d-physical-bus.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
test('actual 杏花 6 timeline: a quick return stays riding, a fresh jumped clock cannot complete it, elapsed itinerary alights at the real curb',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const route=compileApricotBus(w),before=2000,wallBefore=100_000;
 const bus=apricotBusAt(before,route);
 const stamp=stampApricotBoarding({phase:before,route,from:bus.atStop,to:bus.nextStop,observed:bus});
 const check=(phase,wallAfter,paused=false)=>confirmedBusResumePhase({before,wallBefore,wallAfter,
  sample:{worldMs:Math.round(phase*50),paused}});
 assert.ok(stamp.arrivalPhase-before>30_000);
 assert.equal(apricotBoardingState(stamp,route,check(before+3_000,wallBefore+3_050)).state,'riding');
 assert.equal(check(stamp.arrivalPhase+5,wallBefore+3_050),null);
 assert.equal(check(before,wallBefore+3_050,true),before);
 const phase=check(stamp.arrivalPhase+500,wallBefore+stamp.arrivalPhase-before+510);
 const reached=apricotBoardingState(stamp,route,phase);
 assert.equal(reached.state,'arrived');
 assert.deepEqual(reached.curb,{x:route.stations[1].footX,y:route.stations[1].footY});
});

test('both surveyed right doors bind an open-page 杏花6 ride to its actual vehicle and departure',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const route=compileApricotBus(w);
 for(const phase of [2500,9000+route.legs[0].travel+2500]){
  const bus=apricotBusAt(phase,route);
  const tryDoor=observed=>stampApricotBoarding({phase,route,from:bus.atStop,to:bus.nextStop,observed});
  const stamp=tryDoor(bus);
  assert.equal(stamp.vehicleId,bus.vehicleId);
  assert.equal(apricotBoardingState(stamp,route,phase+10000).vehicle.nextStop,stamp.to);
  assert.equal(apricotBoardingState(stamp,route,phase+10000).vehicle.cycle,stamp.cycle);
  const cycleLater=apricotBusAt(phase+route.cycleMs,route);
  assert.equal(cycleLater.vehicleId,bus.vehicleId,'same painted body is not the same departure');
  for(const wrong of [cycleLater,{...bus,vehicleId:'different'},
   {...bus,groundRevision:'old'},{...bus,stopped:false},{...bus,alightOnly:true},
   {...bus,nextStop:bus.atStop},{...bus,doorX:bus.doorX+30}]){
   assert.equal(tryDoor(wrong),null);
  }
  assert.equal(apricotBoardingState(stamp,{...route},phase+10000),null);
  assert.equal(apricotBoardingState({...stamp,vehicleId:'different'},route,phase+10000),null);
  assert.equal(apricotBoardingState({...stamp,cycle:stamp.cycle+1},route,phase+10000),null);
  assert.equal(apricotBoardingState(stamp,route,stamp.arrivalPhase-1).state,'riding');
  assert.deepEqual(apricotBoardingState(stamp,route,phase+route.cycleMs),
   {state:'arrived',stop:stamp.to,curb:stamp.curb},'never attach to the next run');
 }
});
