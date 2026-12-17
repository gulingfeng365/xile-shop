import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {roadVehicleFootprint,stationaryRoadOverlap,streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {compilePhysicalBus,compileApricotBus,apricotBusAt,apricotBusNextArrival} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {clockedCivicFeeder,civicFeederAt,civicFeederArrival,civicFeederNextArrival,civicFeederRegistry} from '../site/city2d-apricot-civic-bus.js';
const makeWorld=()=>{const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});return w};
test('approved common period has no shared-curb or body conflict and retains continuous physical ride time',()=>{
 const w=makeWorld(),short=compileApricotBus(w),long=compilePhysicalBus(w,civicFeeder);
 const merged=clockedCivicFeeder(short,long,civicFeederPhasePolicy);
 assert.ok(merged);
 assert.ok(Math.abs(merged.period-421285.34788163553)<.02);
 assert.ok(Math.abs(merged.hold-77923.21494599967)<.02);
 const g=civicFeederAt(0,merged);assert.equal(g.atStop,'喜乐市政厅');assert.equal(g.alightOnly,true);assert.equal(g.stopped,true);
 assert.equal(civicFeederAt(10000,merged).stopped,false);
 const from=civicFeederAt(merged.hold+100,merged);assert.equal(from.atStop,'喜乐市政厅');
 const to=civicFeederAt(from.arrivalPhase+10,merged);assert.equal(to.atStop,'杏花北苑');
 const after=civicFeederAt(merged.period+100,merged);assert.equal(after.atStop,'喜乐市政厅');assert.equal(after.alightOnly,true);
 assert.equal(after.cycle,1);
 let last=null;
 for(let t=0;t<=merged.period+80;t+=80){
  const b=civicFeederAt(t,merged),a=apricotBusAt(t,short);
  assert.equal(stationaryRoadOverlap(roadVehicleFootprint(a),roadVehicleFootprint(b)),false);
  if(last)assert.ok(Math.hypot(b.x-last.x,b.y-last.y)<=15);
  last=b;
 }
 assert.equal(clockedCivicFeeder({...short,cycleMs:short.cycleMs+.1},long,civicFeederPhasePolicy),null);
});
test('changing terrain invalidates the prepared service; no generated actor until actual route validation completes',()=>{
 const w=makeWorld(),s=compileApricotBus(w),r=civicFeederRegistry(civicFeederPhasePolicy);
 assert.equal(r.at(w,0),null);
 for(let k=0;k<2000&&!r.settled(w);k++)r.pump(w,s,3);
 assert.ok(r.at(w,0));assert.equal(r.at({at:()=>null},0),null);
 r.reset();assert.equal(r.at(w,0),null);
});

test('real-time waiting matches the same physical service in both directions, not an arrival-only or closed layover',()=>{
 const w=makeWorld(),short=compileApricotBus(w),long=compilePhysicalBus(w,civicFeeder);
 const clock=clockedCivicFeeder(short,long,civicFeederPhasePolicy);
 const verifyWindow=(next,pose,stop,phase)=>{
  const opens=next(phase,stop);
  assert.ok(Number.isFinite(opens)&&opens>=phase);
  assert.equal(pose(opens+.01).atStop,stop);
  assert.ok(Number.isFinite(pose(opens+.01).doorX));
  if(opens>phase)assert.notEqual(pose(opens-.01).atStop,stop);
  assert.equal(next(opens+100,stop),opens+100);
  return opens;
 };
 const six=(t,s)=>apricotBusNextArrival(t,short,s),sixPose=t=>apricotBusAt(t,short);
 const hall=(t,s)=>civicFeederNextArrival(t,clock,s),hallPose=t=>civicFeederAt(t,clock);
 for(const s of short.stations)verifyWindow(six,sixPose,s.name,17000);
 const cityHall=long.stations[0].name,apricot=long.stations[1].name;
 assert.equal(hallPose(50).stopped,true);
 assert.equal(hallPose(50).atStop,cityHall);assert.equal(hallPose(50).alightOnly,true);
 assert.equal(hall(50,cityHall),clock.hold);
 assert.equal(hall(10000,cityHall),clock.hold);
 assert.equal(Math.ceil((hall(10000,cityHall)-10000)/1000),68);
 verifyWindow(hall,hallPose,cityHall,50);
 verifyWindow(hall,hallPose,apricot,10000);
 assert.ok(Math.abs(verifyWindow(hall,hallPose,cityHall,clock.period+100)-clock.period-clock.hold)<.01);
 assert.equal(hall(100,'规划中站点'),null);
 assert.equal(hall(NaN,cityHall),null);
 assert.equal(six(-1,short.stations[0].name),null);
 assert.equal(civicFeederNextArrival(100,null,cityHall),null);
});

test('both directions land beside the same physical vehicle’s original right door; City Hall arrival alone never boards',()=>{
 const w=makeWorld(),short=compileApricotBus(w),long=compilePhysicalBus(w,civicFeeder);
 const clock=clockedCivicFeeder(short,long,civicFeederPhasePolicy),walkable=(x,y)=>!blocker('street',x,y,w,true);
 for(const [i,station] of long.stations.entries()){
  const boardedPhase=civicFeederNextArrival(12000,clock,station.name)+100;
  const b=civicFeederAt(boardedPhase,clock);
  assert.equal(b.atStop,station.name);assert.equal(b.alightOnly,undefined);
  const ride={key:b.route,from:b.atStop,to:b.nextStop,arrivalPhase:b.arrivalPhase,serviceRevision:b.groundRevision,boardedPhase,civicGeometry:clock};
  const at=civicFeederAt(b.arrivalPhase+100,clock),door=streetBusAccess(at);
  assert.equal(at.atStop,b.nextStop);assert.equal(at.vehicleId,b.vehicleId);assert.equal(door.side,1);
  assert.equal(!!at.alightOnly,i===1);
  const expected=streetBusStandingPoint(at,door);
  assert.equal(walkable(expected.x,expected.y),true);
  assert.equal(visibleStreetBusBoarding(at,at,expected.x,expected.y,{walkable}),i===0);
  assert.equal(civicFeederArrival(ride,clock,b.arrivalPhase-1),null);
  assert.deepEqual(civicFeederArrival(ride,clock,b.arrivalPhase),expected);
  assert.deepEqual(civicFeederArrival(ride,clock,b.arrivalPhase+clock.period+500),expected);
  assert.equal(civicFeederArrival({...ride,boardedPhase:b.arrivalPhase+100},clock,b.arrivalPhase+clock.period),null);
  assert.equal(civicFeederArrival({...ride,to:b.atStop},clock,b.arrivalPhase),null);
  assert.equal(civicFeederArrival(ride,{...clock},b.arrivalPhase),null);
 }
});
