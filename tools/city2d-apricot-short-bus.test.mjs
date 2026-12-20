import {streetBusStandingPoint,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {vehiclePersonOverlap} from '../site/city2d-vehicle-impact.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotShortSpecs,apricotShortBus} from '../site/city2d-apricot-short-bus.js';
import {sharedBusBeat as beat,sharedBusTimetable} from '../site/city2d-bus-shared-timetable.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const x=7898820,y=8364449;
test('actual Apricot physical service registry exposes seven routes, 14 directed trips and no duplicate live buses',()=>{
 const reg=apricotShortBus();
 assert.equal(reg.owns('apricot-north-bus:06'),false);
 assert.equal(reg.owns('city-physical-bus:apricot-civic-feeder'),false);
 assert.equal(reg.services(world).length,0);
 assert.equal(reg.pump(world,{x:1,y:1}),false);
 for(let k=0;k<2500&&reg.services(world).length<14;k++)reg.pump(world,{x,y,budgetMs:500,maxSteps:32});
 const lines=reg.services(world);
 assert.equal(lines.length,14);
 assert.equal(new Set(lines.map(p=>p.line.route)).size,7);
 for(const spec of apricotShortSpecs){
  const slot=sharedBusTimetable[spec.key],{offset}=slot;
  const current=reg.at(world,beat*6+offset+20,spec.key);
  assert.equal(current.route,spec.key);
  assert.equal(current.atStop,'杏花北苑');
  assert.equal(current.stopped,true);
  assert.equal(current.footX,x);
  assert.equal(current.footY,y);
  const {arrivalPhase}=current,dest=spec.stops[1].name;
  assert.equal(reg.arrived(world,arrivalPhase-50,{key:spec.key,to:dest,arrivalPhase,serviceRevision:current.groundRevision}),null);
  const expected=reg.arrived(world,arrivalPhase,{key:spec.key,to:dest,arrivalPhase,serviceRevision:current.groundRevision});
  assert.ok(expected);
  assert.deepEqual(reg.arrived(world,arrivalPhase+3*beat,{key:spec.key,to:dest,arrivalPhase,serviceRevision:current.groundRevision}),expected);
  const unloading=reg.at(world,arrivalPhase+10,spec.key);
  assert.equal(unloading.atStop,dest);assert.equal(unloading.alightOnly,true);
  assert.deepEqual(expected,streetBusStandingPoint(unloading));
  assert.deepEqual(reg.finderPlatform(world,dest),expected);
  const hub=reg.arrived(world,offset+beat*7,{key:spec.key,to:current.atStop,arrivalPhase:offset+beat*7,serviceRevision:0});
  assert.deepEqual(hub,streetBusStandingPoint(current));
  for(const [bus,p] of [[unloading,expected],[current,hub]]){
   assert.equal(vehiclePersonOverlap(roadVehicleFootprint(bus),p,8),false,spec.name);
   assert.notEqual(pedestrianRoadPlace(world.at(p.x,p.y),p.x,p.y),'road',spec.name);
  }
  const during=reg.at(world,arrivalPhase+4000,spec.key);
  assert.equal(during.atStop,null);
  const eta=reg.nextArrival(world,arrivalPhase+4000,spec.key,dest);
  assert.ok(eta>arrivalPhase+4000);
  const boarding=reg.at(world,eta+10,spec.key);
  assert.equal(boarding.atStop,dest);assert.notEqual(boarding.alightOnly,true);
 }
 world.busGroundRevision=()=>999;
 assert.equal(reg.services(world).length,0);
 assert.equal(reg.at(world,1,apricotShortSpecs[0].key),null);
 assert.equal(reg.arrived(world,10000,{key:apricotShortSpecs[0].key,to:'杏花北苑',arrivalPhase:100,serviceRevision:0}),null);
});
