import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {compilePhysicalBus,compileApricotBus,apricotBusAt} from '../site/city2d-physical-bus.js';
import {certifiedCityBusSpecs} from '../site/city2d-city-bus-certified.js';
import {civicFeeder} from '../site/city2d-apricot-civic-geometry.js';
import {sharedBusBeat,sharedBusTimetable} from '../site/city2d-bus-shared-timetable.js';
import {sharedBusVariant,bindCertifiedBusSchedule,makeBusSchedule,scheduledBusAt,validateBusSchedules} from '../site/city2d-bus-schedule.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const apricot=compileApricotBus(w);
const paths=[apricot,...[...certifiedCityBusSpecs,civicFeeder].filter((s,i,a)=>a.findIndex(q=>q.key===s.key)===i).map(sharedBusVariant).map(spec=>compilePhysicalBus(w,spec))];
let active=[];
test('exact 17 real route geometries, 136 conservative complete pairs, no touching bus noses or berths',()=>{
 assert.equal(Object.keys(sharedBusTimetable).length,17);
 assert.equal(paths.length,17);
 assert.ok(paths.every(Boolean));
 assert.equal(new Set(paths.map(q=>q.key)).size,17);
 assert.equal(transitSize['公交'][0],240);assert.equal(transitSize['公交'][1],60);
 active=paths.map(bindCertifiedBusSchedule);assert.ok(active.every(Boolean));
 let comparisons=0;
 for(const [i,a] of active.entries())for(const b of active.slice(i+1)){
  const proof=validateBusSchedules(a,b);
  assert.ok(proof.ok,JSON.stringify([a.route.name,b.route.name,proof]));
  comparisons++;
 }
 assert.equal(comparisons,136);
});
test('published 6 route untouched; a long-feeder phase pushing both buses onto the same berth fails',()=>{
 const [short]=active;
 assert.equal(short.period,apricot.cycleMs);
 assert.equal(short.period,sharedBusBeat);
 assert.equal(short.extra,0);assert.equal(short.offset,0);
 for(const phase of [0,5000,9000,70000,8682345476,229987654321]){
  const expected=apricotBusAt(phase,apricot),seen=scheduledBusAt(phase,short);
  assert.equal(seen.atStop,expected.atStop);assert.equal(seen.cycle,expected.cycle);
  assert.ok(Math.hypot(seen.x-expected.x,seen.y-expected.y)<.001);
 }
 const feeder=active.find(q=>q.route.name==='杏花北苑社区接驳');
 assert.equal(feeder.multiple,3);assert.equal(feeder.offset,0);
 assert.equal(scheduledBusAt(1,feeder).atStop,null); // City Hall layover has closed doors.
 assert.equal(scheduledBusAt(1,feeder).occupiedStop,'喜乐市政厅');
 assert.equal(scheduledBusAt(feeder.extra+.1,feeder).atStop,'喜乐市政厅');
 const phase=feeder.extra+9000+feeder.route.legs[0].travel+100;
 const conflicting=makeBusSchedule(feeder.route,sharedBusBeat,{layoverAt:0,offset:feeder.period-phase});
 assert.equal(validateBusSchedules(short,conflicting).reason,'shared-berth');
 const shifted={...feeder.route,legs:feeder.route.legs.map(l=>({...l,poses:l.poses.map(p=>({...p,x:p.x+24}))}))};
 assert.equal(bindCertifiedBusSchedule(shifted),null);
});
