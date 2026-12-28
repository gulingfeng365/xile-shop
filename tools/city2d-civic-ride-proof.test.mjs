import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {transferSpec,transferTable} from '../site/city2d-apricot-transfer.js';
import {civicFeederAt,civicFeederRideProof} from '../site/city2d-apricot-civic-bus.js';
import {boardedBusShouldAlight,boardedAlightPoint,persistBoardedRide,readBoardedRide,restoreBoardedRide} from '../site/city2d-bus-ride-resume.js';
import {blocker} from '../site/city2d-geometry.js';
const world=expand(region(simulate(0)),0,()=>{});
const route=compilePhysicalBus(world,transferSpec),table=transferTable(route);
assert.ok(table,'real current City Hall physical timetable must verify');
const scope='a'.repeat(64),mem=new Map(),storage={setItem:(k,v)=>mem.set(k,v),getItem:k=>mem.get(k),removeItem:k=>mem.delete(k)};
test('actual civic route both directions retain original timetable, curb and refresh; no proof means no arrival',()=>{
 for(const origin of [0,1]){
  const cycle=5,departure=cycle*table.period-table.offset+table.hold+(origin?9000+route.legs[0].travel:0);
  const boardedPhase=departure+1000,bus=civicFeederAt(boardedPhase,table),from=route.stations[origin],to=route.stations[1-origin];
  assert.equal(bus.atStop,from.name);assert.equal(bus.nextStop,to.name);assert.equal(bus.cycle,cycle);assert(bus.stopped);
  const ride={scope,key:route.key,from:from.name,to:to.name,line:{route:route.key},cycle,boardedPhase,arrivalPhase:bus.arrivalPhase,lastPhase:boardedPhase,wallAt:1000};
  // Old exact helper by itself accepts a time-only trip even without a vehicle.
  assert.equal(boardedBusShouldAlight({ride,phase:ride.arrivalPhase+1,proof:null,bus:null}),true);
  const mid=civicFeederRideProof(ride,table,ride.arrivalPhase-10);assert(mid&&!mid.arrived&&mid.curb===null&&mid.cycle===cycle);
  const arrival=civicFeederRideProof(ride,table,ride.arrivalPhase+1);
  assert(arrival?.arrived);assert.equal(arrival.cycle,cycle);assert.equal(arrival.curb.x,to.footX);assert.equal(arrival.curb.y,to.footY);
  assert(!blocker('street',arrival.curb.x,arrival.curb.y,world,true));
  const p=boardedAlightPoint({ride,proof:arrival.curb,destinationCurb:{x:0,y:0},bus:null});assert.deepEqual(p,arrival.curb);
  // A later current vehicle of the route is not the original run. Its position
  // is not needed to prove the already elapsed original actual timetable.
  const latePhase=ride.arrivalPhase+table.period+20000;
  assert.equal(civicFeederRideProof(ride,table,latePhase).cycle,cycle);
  assert.deepEqual(civicFeederRideProof(ride,table,latePhase).curb,arrival.curb);
  assert(persistBoardedRide(storage,scope,ride));const restored=restoreBoardedRide(readBoardedRide(storage,scope),scope);
  assert.equal(restored.cycle,cycle);assert.equal(restored.boardedPhase,boardedPhase);
  assert.deepEqual(civicFeederRideProof(restored,table,latePhase),arrival);
  const legacy={...ride};delete legacy.cycle;delete legacy.boardedPhase;
  assert(persistBoardedRide(storage,scope,legacy));const old=restoreBoardedRide(readBoardedRide(storage,scope),scope);
  assert.deepEqual(civicFeederRideProof(old,table,latePhase),arrival);
  for(const changed of [{cycle:cycle+1},{arrivalPhase:ride.arrivalPhase+50},{from:to.name},{to:from.name},{boardedPhase:ride.arrivalPhase},{vehicleId:'different'}])
   assert.equal(civicFeederRideProof({...ride,...changed},table,latePhase),null,JSON.stringify(changed));
  assert.equal(civicFeederRideProof(ride,null,latePhase),null);
  assert.equal(civicFeederRideProof(ride,table,boardedPhase-1),null);
 }
});
