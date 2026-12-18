import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {federalAvenueBus as spec} from '../site/city2d-federal-bus.js';
import {regionalCityBuses,regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
import {planVerifiedPublicTrip,walkingConnectionDistance,longWalkingConnection} from '../site/city2d-traffic-clock.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {resolveSurveyedBusCurb} from '../site/city2d-physical-bus.js';

test('a mapped approach 12100 units outside the Federal line still saves walking to West station, only after physical validation',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const from={x:7876340,y:8343720};
 const destination={name:'喜乐西站',x:7893290,y:8346600};
 assert.equal(spec.bounds.west-from.x,12100);
 const {primary}=regionalSeparatedRelease(regionalFirstRelease([spec,...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs]));
 const bus=regionalCityBuses({specs:primary});
 const read=accessUnits=>bus.planningServices(world,{from,to:destination,accessUnits});
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const plan=services=>{
  let remaining=260000,roadside=200000;
  return planVerifiedPublicTrip({from,destination,services,modes:new Set(['公交']),maxBoardings:3,
   floorPoint:n=>bus.platform(world,n),verifiedLongAccess:true,
   verifiedWalking:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable}),
   verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway:(x,y)=>{
    const kind=pedestrianRoadPlace(world.at(x,y),x,y);return kind==='road'?1:kind==='zebra'?.18:0;
   },spend:kind=>kind==='roadside'?roadside-->0:remaining-->0})
  });
 };
 assert.equal(walkable(from.x,from.y),true);
 assert.deepEqual(resolveSurveyedBusCurb(world,spec.stops[1],world.at(spec.stops[1].i*width,originY(spec.stops[1].j))).entrance,
  [destination.x,destination.y]);
 const allWalk=plan(read(12000));assert.equal(allWalk.kind,'walk');
 assert.deepEqual(read(48000),[]);assert.equal(bus.planningPending(world),true);
 for(let i=0;i<1800&&bus.planningPending(world);i++)bus.pumpPlanning(world);
 const available=read(48000);
 assert.equal(available.filter(l=>l.line.route===spec.key).length,2);
 assert.deepEqual(read(12000),[]);
 const routed=plan(read(48000));
 assert.equal(routed.kind,'bus');assert.equal(routed.from,'总统府站');assert.equal(routed.to,'喜乐西站公交站');
 assert.equal(routed.line.route,spec.key);
 const final=walkingConnectionDistance(bus.platform(world,routed.to),destination,{width:world.w,walkable});
 assert.ok(Number.isFinite(final)&&routed.accessProof.distance+final+4800<allWalk.walkingProof.distance);
 assert.deepEqual(bus.planningServices(world,{from,to:{x:from.x+48,y:from.y},accessUnits:48000}),[]);
 const invalid={...spec,stops:[{...spec.stops[0],busCurb:{...spec.stops[0].busCurb,entrance:'bad-entrance'}},spec.stops[1]]};
 const closed=regionalCityBuses({specs:[invalid]});
 closed.planningServices(world,{from,to:destination,accessUnits:48000});
 for(let i=0;i<1800&&closed.planningPending(world);i++)closed.pumpPlanning(world);
 assert.deepEqual(closed.planningServices(world,{from,to:destination,accessUnits:48000}),[]);
});
