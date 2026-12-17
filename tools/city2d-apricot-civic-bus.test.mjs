import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {streetStops} from '../site/city2d-geometry.js';
import {compilePhysicalBus,compileApricotBus,apricotBusAt,apricotBusNextArrival} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {clockedCivicFeeder,civicFeederAt,civicFeederNextArrival,civicFeederRegistry} from '../site/city2d-apricot-civic-bus.js';
const makeWorld=()=>{const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});return w};
test('approved common period has no shared-curb or body conflict and retains continuous physical ride time',()=>{
 const w=makeWorld(),short=compileApricotBus(w),long=compilePhysicalBus(w,civicFeeder);
 const merged=clockedCivicFeeder(short,long,civicFeederPhasePolicy);
 assert.ok(merged);
 assert.ok(Math.abs(merged.period-421285.34788163553)<.02);
 assert.ok(Math.abs(merged.hold-77923.21494599967)<.02);
 const g=civicFeederAt(0,merged);assert.equal(g.atStop,null);assert.equal(g.stopped,true);
 assert.equal(civicFeederAt(10000,merged).stopped,false);
 const from=civicFeederAt(merged.hold+100,merged);assert.equal(from.atStop,'喜乐市政厅');
 const to=civicFeederAt(from.arrivalPhase+10,merged);assert.equal(to.atStop,'杏花北苑');
 const after=civicFeederAt(merged.period+100,merged);assert.equal(after.atStop,null);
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
 assert.equal(hallPose(50).atStop,null);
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
