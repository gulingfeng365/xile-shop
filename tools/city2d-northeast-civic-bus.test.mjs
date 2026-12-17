import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {schools} from '../site/city2d-schools.js';
import {compilePhysicalBus,compiledPhysicalBusAt,compileApricotBus,apricotBusAt} from '../site/city2d-physical-bus.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';

test('three Northeast/East municipal-campus routes are real curb-to-curb circuits',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 assert.deepEqual(northeastCivicBusSpecs.map(spec=>spec.stops[0].city),[20,24,36]);
 assert.equal(new Set(northeastCivicBusSpecs.map(spec=>spec.key)).size,3);
 assert.equal(new Set(northeastCivicBusSpecs.flatMap(spec=>spec.stops.map(a=>a.name))).size,6);
 const existing=compileApricotBus(w);
 assert.equal(apricotBusAt(0,existing)?.atStop,'杏花北苑');
 for(const spec of northeastCivicBusSpecs){
  const [a,b]=spec.stops,office=address(a.city,0),school=schools.find(s=>s.id===spec.source.school);
  assert.equal(office.id,spec.source.office);assert.deepEqual([a.i,a.j],[office.i,office.j]);
  assert.equal(school.city,b.city);assert.deepEqual([b.i,b.j],[school.i,school.j]);
  const route=compilePhysicalBus(w,spec);
  assert.ok(route,spec.name+' missing physical route');
  for(const [i,leg] of route.legs.entries()){
   assert.ok(leg.length>0&&leg.travel>0&&leg.poses.length<=5000);
   const [prior,after]=[leg.poses[0],leg.poses.at(-1)];
   assert.deepEqual([prior.x,prior.y],[route.stations[i].x,route.stations[i].y]);
   assert.deepEqual([after.x,after.y],[route.stations[1-i].x,route.stations[1-i].y]);
   for(const [k,p] of leg.poses.entries()){
    assert.ok(p.x>=spec.bounds.west&&p.x<=spec.bounds.east&&p.y>=spec.bounds.north&&p.y<=spec.bounds.south);
    if(k){const q=leg.poses[k-1];assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<=14)}
   }
  }
  for(const t of [0,9000+route.legs[0].travel+1,route.cycleMs+1]){
   const vehicle=compiledPhysicalBusAt(t,route);
   assert.equal(vehicle.route,spec.key);
   assert.ok(vehicle.stopped&&vehicle.atStop&&!blocker('street',vehicle.footX,vehicle.footY,w,true));
  }
  const onRoute=compiledPhysicalBusAt(10000,route);
  assert.equal(onRoute.stopped,false);assert.equal(onRoute.doorX,undefined);
 }
});
