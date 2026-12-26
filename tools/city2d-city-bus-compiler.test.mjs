import {catalogFixture} from '../tests/xl32-catalog.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {lines,stops} from '../site/city2d-transit.js';
import {compileCityBus,compileCityBusQueue,generatedCityBusAt} from '../site/city2d-city-bus-compiler.js';
import {certifiedCityBusSpecs} from '../site/city2d-city-bus-certified.js';
import {cityBusRegistry} from '../site/city2d-city-bus-registry.js';
const makeWorld=()=>{const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});return w};
const find=name=>{const line=lines.find(l=>l.name===name)??catalogFixture(name);return {line,stations:line.stations??line.path.map(n=>stops.get(n))}};
test('fifteen certified new specs do not duplicate approved 杏花 6; long 杏花 feeder fails closed',()=>{
 const w=makeWorld();
 assert.equal(certifiedCityBusSpecs.length,15);
 assert.ok(certifiedCityBusSpecs.every(q=>q.name!=='杏花北苑 6 路'));
 assert.equal(new Set(certifiedCityBusSpecs.map(s=>s.key)).size,15);
 const f=compileCityBus(w,find('杏花北苑社区接驳'));
 assert.equal(f.status,'unsupported-span');assert.equal(generatedCityBusAt(0,f),null);
 const selected=compileCityBusQueue(w,['杏花北苑 1 路','清河北苑 8 路'].map(find),{lineLimit:2,attemptLimit:6});
 assert.ok(selected.every(r=>r.status==='compiled'&&r.route.legs.length===2));
 for(const r of selected){
  const here=generatedCityBusAt(0,r),there=generatedCityBusAt(9000+r.route.legs[0].travel,r);
  assert.equal(here.atStop,r.route.stations[0].name);assert.equal(there.atStop,r.route.stations[1].name);
  assert.equal(here.route,there.route);
 }
});
test('registry renders/transports nothing until current world geometry was revalidated; invalidation hides prior service',()=>{
 const world=makeWorld(),spec=certifiedCityBusSpecs[0],reg=cityBusRegistry({specs:[spec]});
 const stop=spec.stops[0],near={x:stop.i*840,y:(spec.bounds.south+spec.bounds.north)/2};
 assert.deepEqual(reg.services(world),[]);
 assert.equal(reg.at(world,0,spec.key),null);
 assert.equal(reg.pump(world,near),true);
 assert.equal(reg.pump(world,near),false);
 assert.equal(reg.services(world).length,2);
 assert.equal(reg.at(world,0,spec.key).route,spec.key);
 const changed={at:()=>null};
 assert.deepEqual(reg.services(changed),[]);
 assert.equal(reg.pump(changed,near),true);
 assert.deepEqual(reg.services(changed),[]);
 assert.equal(reg.at(changed,10000,spec.key),null);
});
