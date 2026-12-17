import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
import {stops} from '../site/city2d-transit.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {regionalCityBuses,registerRegionalStops,regionalFirstRelease} from '../site/city2d-regional-bus.js';

test('new station descriptors preserve old names and do not imply an active service',()=>{
 const old={name:'老站',i:1,j:1},s=new Map([['老站',old]]);
 assert.equal(registerRegionalStops(s,northeastCivicBusSpecs).length,6);
 assert.deepEqual(registerRegionalStops(s,northeastCivicBusSpecs),[]);
 assert.equal(s.get('老站'),old);
 assert.deepEqual(regionalCityBuses({specs:northeastCivicBusSpecs}).services({}),[]);
});
test('one locally certified physical circuit, shared phase, six total boarding points across three cities',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const registry=regionalCityBuses({specs:northeastCivicBusSpecs,make:options=>interlinedCityBus({...options,now:()=>0})}),boarded=[];
 for(const s of northeastCivicBusSpecs){
  const x=(s.bounds.west+s.bounds.east)/2,y=(s.bounds.north+s.bounds.south)/2;
  assert.equal(registry.state(w,x,y),'validating');
  assert.deepEqual(registry.services(w),[]);
  let steps=0;
  for(let f=0;registry.state(w,x,y)==='validating'&&f<179;f++){
   const current=registry.pump(w,{x,y,maxSteps:128,budgetMs:3});
   assert.ok(current>=0&&current<=128);steps+=current;
  }
  assert.ok(steps>1);assert.equal(registry.state(w,x,y),'operating');
  const legs=registry.services(w);
  assert.equal(legs.length,2);assert.deepEqual(legs.map(x=>x.from),s.stops.map(x=>x.name));
  const bus=registry.at(w,100,s.key),arriving=registry.nextArrival(w,100,s.key,legs[1].from);
  assert.equal(bus.vehicleId,s.key+':vehicle');
  assert.ok(arriving>100);
  assert.equal(registry.at(w,arriving,s.key).atStop,legs[1].from);
  const stopped=registry.at(w,arriving+1,s.key);
  assert.equal(stopped.stopped,true);
  assert.ok(Math.hypot(stopped.footX-stopped.doorX,stopped.footY-stopped.doorY)<44);
  assert.equal(registry.at(w,arriving+9001,s.key).doorX,undefined);
  const ride={key:s.key,to:legs[1].from,arrivalPhase:arriving,serviceRevision:bus.groundRevision};
  assert.equal(registry.arrived(w,arriving-1,ride),null);
  assert.deepEqual(registry.arrived(w,arriving,ride),{x:stopped.footX,y:stopped.footY});
  boarded.push(bus.vehicleId);
 }
 assert.equal(new Set(boarded).size,3);
 assert.equal(registry.state(w,0,0),'out-of-area');assert.deepEqual(registry.services(w),[]);
});

test('Regional release policy validates the first circuit per distinct city; extras are not operating',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const raw=[...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs];
 const {primary,pending}=regionalFirstRelease(raw,stops);
 assert.equal(raw.length,45);assert.equal(primary.length,36);assert.equal(pending.length,9);
 assert.equal(new Set(primary.map(s=>s.stops[0].city)).size,primary.length);
 assert.ok(pending.every(s=>!primary.includes(s)));
 for(let at=0;at<primary.length;at+=9){
  const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
  for(const spec of primary.slice(at,at+9)){
   const route=compilePhysicalBus(world,spec);assert.ok(route,spec.name);
   assert.ok(route.stations.every(p=>Math.hypot(p.footX-p.doorX,p.footY-p.doorY)<44),spec.name);
  }
 }
});

test('off-camera planner certifies physical service once and uses the same real vehicle at the curb',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const s=northeastCivicBusSpecs[0];
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 let constructed=0;
 const registry=regionalCityBuses({specs:northeastCivicBusSpecs,make:cfg=>{
  constructed++;return interlinedCityBus({...cfg,now:()=>0});
 }});
 const from={x:s.bounds.west-1300,y:(s.bounds.north+s.bounds.south)/2},to={x:s.bounds.east,y:s.bounds.south};
 const query={from,to,accessUnits:3600};
 assert.equal(registry.state(w,from.x,from.y),'out-of-area');
 assert.deepEqual(registry.services(w),[]);
 assert.deepEqual(registry.planningServices(w,query),[]);
 assert.equal(registry.planningPending(w),true);
 for(let n=0;n<600&&registry.planningPending(w);n++)registry.pumpPlanning(w);
 const legs=registry.planningServices(w,query);
 assert.equal(legs.length,2);assert.equal(legs[0].line.route,s.key);
 assert.equal(registry.at(w,0,s.key),null,'never render/call a vehicle that is off camera');
 const actual=compilePhysicalBus(w,s),curb=actual.stations[0];
 assert.equal(registry.state(w,curb.footX,curb.footY),'operating');
 assert.equal(constructed,1,'local renderer reuses the certified timetable');
 const t=registry.nextArrival(w,100,s.key,legs[0].from);
 const vehicle=registry.at(w,t,s.key);
 assert.equal(vehicle.vehicleId,s.key+':vehicle');
 assert.equal(vehicle.atStop,legs[0].from);
 assert.ok(vehicle.stopped&&Math.hypot(vehicle.footX-vehicle.doorX,vehicle.footY-vehicle.doorY)<44);
 assert.ok(registry.nearby(w,t,curb.footX,curb.footY).some(v=>v.vehicleId===vehicle.vehicleId));
});
