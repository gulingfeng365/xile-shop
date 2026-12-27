import test from 'node:test';
import assert from 'node:assert/strict';
import {silverBusAt,silverBusStops} from '../site/city2d-traffic-clock.js';
import {
 rideClockPhase,boardedBusShouldAlight,boardedAlightPoint,persistBoardedRide,
 readBoardedRide,restoreBoardedRide,clearBoardedRide
} from '../site/city2d-bus-ride-resume.js';

const stops=[{x:100,y:200,doorY:200},{x:940,y:200,doorY:200}];
const scope='a'.repeat(64);

function memory(){
 const rows=new Map();
 return {getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
}

function rideAt(phase){
 const bus=silverBusAt(phase,stops);
 return {
  ride:{key:bus.route,from:silverBusStops[0],to:silverBusStops[1],arrivalPhase:bus.arrivalPhase,
   lastPhase:phase,wallAt:1_000,scope,line:{label:'银杏路公交',route:bus.route}},
  bus
 };
}

test('hiding a boarded bus for 10-20s keeps the rider forward on the same vehicle, not back at the boarding stop',()=>{
 const boarded=2000;
 const start=rideAt(boarded);
 assert.equal(start.bus.atStop,silverBusStops[0]);
 for(const hiddenMs of [10000,15000,20000]){
  const phase=rideClockPhase({
   lastPhase:boarded,trafficPhase:boarded+hiddenMs,wallBefore:1_000,wallAfter:1_000+hiddenMs
  });
  const bus=silverBusAt(phase,stops);
  assert.ok(phase>boarded,JSON.stringify({hiddenMs,phase}));
  assert.ok(Math.hypot(bus.x-start.bus.x,bus.y-start.bus.y)>40,JSON.stringify({hiddenMs,bus}));
  assert.notEqual(bus.x,start.bus.x);
  assert.equal(boardedBusShouldAlight({ride:start.ride,phase,bus}),false);
  const resumed=rideClockPhase({
   lastPhase:phase,trafficPhase:phase,confirmedPhase:phase,wallBefore:1_000+hiddenMs,wallAfter:1_000+hiddenMs+200
  });
  assert.equal(resumed,phase);
  assert.ok(silverBusAt(resumed,stops).x>start.bus.x);
 }
});

test('returning after the planned alight stop gets off at the destination, never the boarding stop',()=>{
 const boarded=2000;
 const start=rideAt(boarded);
 const phase=rideClockPhase({
  lastPhase:boarded,trafficPhase:start.ride.arrivalPhase+500,confirmedPhase:start.ride.arrivalPhase+500,
  wallBefore:1_000,wallAfter:1_000+(start.ride.arrivalPhase-boarded)+500
 });
 const bus=silverBusAt(phase,stops);
 const destination={x:stops[1].x,y:stops[1].y};
 assert.equal(boardedBusShouldAlight({ride:start.ride,phase,bus}),true);
 const curb=boardedAlightPoint({ride:start.ride,destinationCurb:destination,bus});
 assert.deepEqual(curb,destination);
 assert.notDeepEqual(curb,{x:stops[0].x,y:stops[0].y});
 assert.ok(phase>=start.ride.arrivalPhase);
});

test('a resumed ride never rewinds behind the last boarded phase, and a same-tab reload restores the seat',()=>{
 const storage=memory();
 const start=rideAt(8000);
 assert.equal(persistBoardedRide(storage,scope,start.ride),true);
 const saved=readBoardedRide(storage,scope);
 const restored=restoreBoardedRide(saved,scope);
 assert.equal(restored.to,silverBusStops[1]);
 assert.equal(rideClockPhase({lastPhase:8000,trafficPhase:2500,confirmedPhase:2500,wallBefore:1000,wallAfter:2000}),8000);
 clearBoardedRide(storage,scope);
 assert.equal(readBoardedRide(storage,scope),null);
});

test('legacy ride without a verified arrival cannot alight for another route, moving bus or mismatched original run',()=>{
 const legacy={key:'legacy-route',from:'甲',to:'乙',vehicleId:'existing-run',cycle:17};
 const expected={route:legacy.key,atStop:legacy.to,stopped:true,vehicleId:legacy.vehicleId,cycle:legacy.cycle};
 for(const wrong of [
  {...expected,route:'other-route'},
  {...expected,stopped:false},
  {...expected,vehicleId:'other-run'},
  {...expected,cycle:18},
  {...expected,vehicleId:null},
  {...expected,cycle:null}
 ])assert.equal(boardedBusShouldAlight({ride:legacy,phase:1200,bus:wrong}),false);
 assert.equal(boardedBusShouldAlight({ride:legacy,phase:1200,bus:expected}),true);
});
test('old unnumbered rides still accept a verified same-route stopped bus, or the existing authoritative arrival rules',()=>{
 const legacy={key:'legacy-route',from:'甲',to:'乙'};
 const bus={route:legacy.key,atStop:legacy.to,stopped:true};
 assert.equal(boardedBusShouldAlight({ride:legacy,phase:1200,bus}),true);
 assert.equal(boardedBusShouldAlight({ride:legacy,phase:1200,bus:{...bus,stopped:false}}),false);
 assert.equal(boardedBusShouldAlight({ride:legacy,phase:1200,proof:{x:10,y:20}}),true);
 assert.equal(boardedBusShouldAlight({ride:{...legacy,arrivalPhase:1300},phase:1200,proof:{x:10,y:20}}),false);
 assert.equal(boardedBusShouldAlight({ride:{...legacy,arrivalPhase:1300},phase:1300,bus:null}),true);
});
