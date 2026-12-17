import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedBusResumePhase,stampApricotBoarding,apricotBoardingState,ownsBusRemainder,requestBusRemainderCancel} from '../site/city2d-bus-continuation.js';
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

test('requesting cancellation preserves the previously accepted local bus until its actual destination',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const route=compileApricotBus(w),phase=2500,vehicle=apricotBusAt(phase,route);
 const lease=stampApricotBoarding({phase,route,from:vehicle.atStop,to:vehicle.nextStop,observed:vehicle});
 const scope='a'.repeat(64),trip={state:'ride',scope,index:0};
 const ride={autoTrip:trip,scope,lease,to:lease.to};
 assert.ok(ownsBusRemainder(trip,ride));
 assert.equal(requestBusRemainderCancel({...trip},ride,scope),false);
 assert.equal(requestBusRemainderCancel(trip,ride,'b'.repeat(64)),false);
 assert.equal(requestBusRemainderCancel(trip,ride,scope,true),false);
 assert.equal(requestBusRemainderCancel(trip,ride,null),false);
 assert.equal(requestBusRemainderCancel(trip,ride,scope),true);
 assert.equal(requestBusRemainderCancel(trip,ride,scope),false);
 assert.deepEqual(trip,{state:'ride',scope,index:0});
 assert.equal(ride.lease,lease);
 assert.equal(apricotBoardingState(lease,route,lease.arrivalPhase-1).state,'riding');
 assert.deepEqual(apricotBoardingState(lease,route,lease.arrivalPhase),{state:'arrived',stop:ride.to,curb:lease.curb});
 assert.equal(ownsBusRemainder(trip,{scope,lease}),false,'manual rider has nothing to cancel');
});
