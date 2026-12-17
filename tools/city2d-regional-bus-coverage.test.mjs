import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {cityNames} from '../site/city2d-cities.js';
import {lines,stops} from '../site/city2d-transit.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {regionalCityBuses,regionalFirstRelease} from '../site/city2d-regional-bus.js';
import {compilePhysicalBus,compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';

const legacy=[...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs];
test('extend actual bus coverage without replacing previously approved city circuits',()=>{
 const existing=regionalFirstRelease(legacy,stops);
 const newer=regionalFirstRelease([...legacy,...regionalGapCityBusSpecs],stops);
 assert.equal(existing.primary.length,36);
 assert.deepEqual(newer.primary,[...existing.primary,...regionalGapCityBusSpecs]);
 assert.deepEqual(newer.pending,existing.pending);
 const served=new Set([0,...newer.primary.map(s=>s.stops[0].city)]);
 assert.equal(served.size,1+newer.primary.length);
 assert.deepEqual(cityNames.flatMap((_,i)=>served.has(i)?[]:[i]),[]);
 assert.deepEqual(regionalCityBuses({specs:regionalGapCityBusSpecs}).services({}),[]);
});

test('every added circuit reuses two catalogue stops; actual boarding, round trip and doors are valid',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 for(let at=0;at<regionalGapCityBusSpecs.length;at+=8){
  const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
  for(const spec of regionalGapCityBusSpecs.slice(at,at+8)){
   const matched=lines.find(l=>l.city===spec.stops[0].city&&l.mode==='公交'&&l.name===spec.name);
   assert.deepEqual(matched?.path,spec.stops.map(s=>s.name),spec.name);
   for(const s of spec.stops){
    const stop=stops.get(s.name);assert.deepEqual([stop.city,stop.i,stop.j],[s.city,s.i,s.j],spec.name);
   }
   const route=compilePhysicalBus(world,spec);assert.ok(route,spec.name);
   assert.ok(route.stations.every(s=>Math.hypot(s.footX-s.doorX,s.footY-s.doorY)<44),spec.name);
   assert.ok(route.legs.every(l=>l.length>0&&l.poses.length>20&&l.travel>0),spec.name);
   assert.equal(compiledPhysicalBusAt(0,route).atStop,spec.stops[0].name,spec.name);
   assert.equal(compiledPhysicalBusAt(route.legs[0].travel+9001,route).atStop,spec.stops[1].name,spec.name);
   assert.equal(compiledPhysicalBusAt(route.cycleMs+1,route).atStop,spec.stops[0].name,spec.name);
  }
 }
});
