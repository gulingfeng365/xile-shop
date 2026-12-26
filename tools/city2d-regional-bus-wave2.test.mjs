import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {stops} from '../site/city2d-transit.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {regionalFirstRelease,regionalSeparatedRelease,regionalCityBuses} from '../site/city2d-regional-bus.js';
import {compilePhysicalBus,compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const initial=regionalFirstRelease([...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs],stops);
const result=regionalSeparatedRelease(initial,stops);
const wave=result.primary.slice(initial.primary.length);
test('wave adds only nine separated pending routes, preserving the original 62 and including 松溪',()=>{
 assert.deepEqual(result.primary.slice(0,62),initial.primary);
 assert.equal(wave.length,9);
 assert.deepEqual(result.pending,[]);
 assert.ok(wave.some(s=>s.name==='松溪湖畔 5 路'));
 for(const s of wave)for(const p of s.stops){
   const old=stops.get(p.name);assert.deepEqual([old.i,old.j],[p.i,p.j])
 }
});
test('all nine routes physically reach original curbs and both stops',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 for(const spec of wave){
  const route=compilePhysicalBus(world,spec);assert.ok(route,spec.name);
  assert.ok(route.stations.every(p=>Math.hypot(p.footX-p.doorX,p.footY-p.doorY)<44),spec.name);
  assert.equal(compiledPhysicalBusAt(0,route).atStop,spec.stops[0].name,spec.name);
  assert.equal(compiledPhysicalBusAt(route.legs[0].travel+9001,route).atStop,spec.stops[1].name,spec.name);
  assert.deepEqual(compiledPhysicalBusAt(route.cycleMs+1,route).atStop,spec.stops[0].name,spec.name)
 }
});
test('viewer cache migrates to the selected physical area, not city',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const promoted=wave[0],before=initial.primary.find(s=>s.stops[0].city===promoted.stops[0].city);
 const center=q=>[(q.bounds.west+q.bounds.east)/2,(q.bounds.north+q.bounds.south)/2];
 const chosen=[];
 const adapter=regionalCityBuses({specs:[before,promoted],make:({specs:[s]})=>{
  chosen.push(s.key);
  return {state:()=>'operating',services:()=>[{from:s.stops[0].name,to:s.stops[1].name}]}
 }});
 assert.equal(adapter.state(world,...center(before)),'operating');
 assert.equal(adapter.state(world,...center(promoted)),'operating');
 assert.deepEqual(chosen,[before.key,promoted.key]);
 assert.deepEqual(adapter.services(world),[{from:promoted.stops[0].name,to:promoted.stops[1].name}]);
});
