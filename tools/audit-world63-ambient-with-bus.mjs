import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {onRoad} from '../site/city2d-streets.js';
import {stops} from '../site/city2d-transit.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {apricotBus,compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {civicFeeder} from '../site/city2d-apricot-civic-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {qingheSpecs} from '../site/city2d-interlined-bus.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {flows} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {kmh} from '../site/city2d-grid.js';
import {silverBusAt,silverBusStops,createTrafficClock} from '../site/city2d-traffic-clock.js';

const init=regionalFirstRelease([...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs],stops);
const wave=regionalSeparatedRelease(init,stops);
const make=()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});return w;
};
// Compare the live visual ordering: ordinary traffic adapts to the current
// scheduled bus as an obstacle, then the scheduled bus pose is appended
// unchanged. No player token, database, schedule writes or guessed test traffic.
if(process.env.CITY_BUS_DYNAMIC==='1'){
 const {compiledPhysicalBusAt}=await import('../site/city2d-physical-bus.js');
 const {createRoadClearance,roadVehicleFootprint,stationaryRoadOverlap}=await import('../site/city2d-traffic.js');
 const geometry=make(),rows=[];
 for(const spec of wave.primary.slice(init.primary.length)){
  const route=compilePhysicalBus(geometry,spec);if(!route)continue;
  const clearance=createRoadClearance(),motion=createAmbientMotion();
  let movingFrames=0,overlapFrames=0,afterFrames=0,ordinary=0,decorative=0,ambientBefore=0,ambientAfter=0,first=null;
  const sample=(_,x)=>compiledPhysicalBusAt(x,route);
  for(let t=0;t<route.cycleMs;t+=50){
   const bus=compiledPhysicalBusAt(t,route),b=roadVehicleFootprint(bus);
   const nearby=Array.from({length:9},(_,k)=>geometry.at(bus.x+((k%3)-1)*width,bus.y+(Math.floor(k/3)-1)*720)).filter(Boolean);
   const actors=Array.from(new Map(nearby.flatMap(tile=>flows(tile,t)).map(v=>[v.route,v])).values());
   const filtered=clearance(actors,[b],t,roadVehicleFootprint);
   const improved=motion(filtered,t,{world:geometry,footprint:roadVehicleFootprint,solid:[b],isVisible:v=>Math.hypot(v.x-bus.x,v.y-bus.y)<950});
   const pairs=xs=>{
    let n=0;
    for(let i=0;i<xs.length;i++)for(let j=i+1;j<xs.length;j++)
     if(stationaryRoadOverlap(roadVehicleFootprint(xs[i]),roadVehicleFootprint(xs[j])))n++;
    return n;
   };
   ambientBefore+=pairs(filtered);ambientAfter+=pairs(improved);
   if(bus.stopped)continue;
   movingFrames++;
   if(improved.some(v=>stationaryRoadOverlap(b,roadVehicleFootprint(v))))afterFrames++;
   const clipped=filtered.filter(v=>stationaryRoadOverlap(b,roadVehicleFootprint(v)));
   if(!clipped.length)continue;
   overlapFrames++;
   for(const v of clipped){if(v.bus)decorative++;else ordinary++}
   first??={phase:t,scheduledPose:[Math.round(bus.x),Math.round(bus.y)],actor:clipped[0].route,decorativeBus:clipped[0].bus};
  }
  rows.push({line:spec.name,movingFrames,overlapFrames,afterFrames,ordinary,decorative,ambientBefore,ambientAfter,first});
 }
 console.log(JSON.stringify({group:'dynamic-eight-regional-actual-geometry',rows}));
}
