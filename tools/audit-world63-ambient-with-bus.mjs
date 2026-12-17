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
import {createAmbientMotion,createTransitPriority} from '../site/city2d-ambient-motion.js';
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
  const clearance=createRoadClearance(),motion=createAmbientMotion(),protectedMotion=createAmbientMotion(),forecast=createTransitPriority(),baselineMs=[],priorityMs=[];
  let movingFrames=0,overlapFrames=0,afterFrames=0,ordinary=0,decorative=0,ambientBefore=0,ambientAfter=0,first=null,protectedOverlap=0,oldCount=0,newCount=0,oldNear=0,newNear=0,protectedAmbient=0,oldCross=0,newCross=0,oldOpposed=0,newOpposed=0,oldForward=0,newForward=0;
  const sample=(_,x)=>compiledPhysicalBusAt(x,route);
  for(let t=0;t<route.cycleMs;t+=50){
   const bus=compiledPhysicalBusAt(t,route),b=roadVehicleFootprint(bus);
   const nearby=Array.from({length:9},(_,k)=>geometry.at(bus.x+((k%3)-1)*width,bus.y+(Math.floor(k/3)-1)*720)).filter(Boolean);
   const actors=Array.from(new Map(nearby.flatMap(tile=>flows(tile,t)).map(v=>[v.route,v])).values());
   const filtered=clearance(actors,[b],t,roadVehicleFootprint);
   const opts={world:geometry,footprint:roadVehicleFootprint,solid:[b],isVisible:v=>Math.hypot(v.x-bus.x,v.y-bus.y)<950};
   const started=performance.now(),improved=motion(filtered,t,opts);
   const afterBase=performance.now();
   const priority=forecast([bus],t,{world:geometry,sample,footprint:roadVehicleFootprint});
   const reserved=protectedMotion(filtered,t,{...opts,busPriority:priority});
   const afterPriority=performance.now();
   baselineMs.push(afterBase-started);priorityMs.push(afterPriority-afterBase);
   oldCount+=improved.length;newCount+=reserved.length;
   oldNear+=improved.filter(v=>Math.hypot(v.x-bus.x,v.y-bus.y)<370).length;
   newNear+=reserved.filter(v=>Math.hypot(v.x-bus.x,v.y-bus.y)<370).length;
   const pairs=xs=>{
    let n=0;
    for(let i=0;i<xs.length;i++)for(let j=i+1;j<xs.length;j++)
     if(stationaryRoadOverlap(roadVehicleFootprint(xs[i]),roadVehicleFootprint(xs[j])))n++;
    return n;
   };
   ambientBefore+=pairs(filtered);ambientAfter+=pairs(improved);protectedAmbient+=pairs(reserved);
   if(bus.stopped)continue;
   movingFrames++;
   const classify=xs=>{
    const n={cross:0,opposed:0,forward:0};
    for(const v of xs){
     const q=roadVehicleFootprint(v);
     if(!stationaryRoadOverlap(b,q))continue;
     const dot=q.c*b.c+q.s*b.s;
     if(Math.abs(dot)<.59)n.cross++;
     else if(dot<0)n.opposed++;else n.forward++;
    }
    return n;
   };
   const old=classify(improved),add=classify(reserved);
   oldCross+=old.cross;oldOpposed+=old.opposed;oldForward+=old.forward;
   newCross+=add.cross;newOpposed+=add.opposed;newForward+=add.forward;
   if(add.cross+add.opposed+add.forward)protectedOverlap++;
   if(improved.some(v=>stationaryRoadOverlap(b,roadVehicleFootprint(v))))afterFrames++;
   const clipped=filtered.filter(v=>stationaryRoadOverlap(b,roadVehicleFootprint(v)));
   if(!clipped.length)continue;
   overlapFrames++;
   for(const v of clipped){if(v.bus)decorative++;else ordinary++}
   first??={phase:t,scheduledPose:[Math.round(bus.x),Math.round(bus.y)],actor:clipped[0].route,decorativeBus:clipped[0].bus};
  }
  const p95=xs=>Number(xs.sort((a,b)=>a-b)[Math.floor(xs.length*.95)].toFixed(3));
  rows.push({baselineP95Ms:p95(baselineMs),priorityP95Ms:p95(priorityMs),line:spec.name,movingFrames,overlapFrames,afterFrames,ordinary,decorative,ambientBefore,ambientAfter,first,protectedOverlap,oldCount,newCount,oldNear,newNear,protectedAmbient,oldCross,newCross,oldOpposed,newOpposed,oldForward,newForward});
 }
 console.log(JSON.stringify({group:'dynamic-eight-regional-actual-geometry',rows}));
}
