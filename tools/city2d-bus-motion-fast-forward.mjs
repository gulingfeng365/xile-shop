// Offline acceptance trace only. Run from repository root:
// CITY_NATIONAL=1 node tools/city2d-bus-motion-fast-forward.mjs
// Reads map assets and drives the existing geometry gates with synthetic
// render/clock samples. No Worker import, browser, HTTP, user, fare or save.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {compilePhysicalBus,silverRightBus,silverRightRunAt,silverRightArrival,resolveSurveyedBusCurb} from '../site/city2d-physical-bus.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {longWalkingConnection,walkingConnectionDistance,planVerifiedPublicTrip,verifyBusContinuation} from '../site/city2d-traffic-clock.js';

export function syntheticBusClock(){
 let value=0;
 return {now:()=>value,to(next){
  if(!Number.isFinite(next)||next<value)throw RangeError('Synthetic motion clock must move monotonically forward.');
  value=next;
 }};
}

export function runSilverQa(){
 assert.equal(process.env.CITY_NATIONAL,'1','Run with CITY_NATIONAL=1; compact-map geometry is not accepted.');
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
 const route=compilePhysicalBus(world,silverRightBus);
 assert.ok(route,'The actual Silver Right scenario must compile against the map.');
 const clock=syntheticBusClock(),events=[];
 const [origin,alight]=silverRightBus.stops.map(s=>s.name);
 const startSample=silverRightRunAt(1,route),arrival=startSample?.arrivalPhase;
 const dwell=arrival-route.legs[0].travel;
 assert.ok(Number.isFinite(dwell)&&dwell>2&&route.cycleMs>arrival);
 const from=streetBusStandingPoint(startSample),last=streetBusStandingPoint(silverRightRunAt(arrival+.1,route));
 assert.ok(from&&last);
 const stop=federalAvenueBus.stops.find(s=>s.name==='喜乐西站公交站');
 const dest={...resolveSurveyedBusCurb(world,stop,world.at(stop.i*width,originY(stop.j))),name:stop.name};
 assert.ok(dest.id);
 const floorPoint=n=>n===origin?from:n===alight?last:null;
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
 const proof=()=>{let left=260000;return (a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,spend:()=>left-->0})};
 const services=[{from:origin,to:alight,line:{mode:'公交',route:route.key,label:route.name}}];
 const plan=planVerifiedPublicTrip({from,destination:dest,services,floorPoint,modes:new Set(['公交']),verifiedWalking:walk,verifiedLongWalking:proof()});
 assert.equal(plan.kind,'bus');assert.equal(plan.legs.length,1);assert.ok(plan.longEgress);

 let ride=null,atCurb=null;
 const trace=(step,extra)=>events.push({step,motionMs:Math.round(clock.now()*10)/10,...extra});
 const live=()=>silverRightRunAt(clock.now(),route);
 function board(rendered,position=from){
  const bus=live();
  if(ride||atCurb||bus?.route!==route.key||bus.atStop!==origin||bus.nextStop!==alight||
     !visibleStreetBusBoarding(bus,rendered,position.x,position.y,{walkable}))return false;
  ride={silverStop:true,silverGeometry:route,boardedPhase:clock.now(),arrivalPhase:bus.arrivalPhase,
   serviceRevision:bus.groundRevision,from:origin,to:alight,vehicleId:bus.vehicleId,cycle:bus.cycle};
  trace('board-right-door',{vehicle:bus.vehicleId,cycle:bus.cycle,station:bus.atStop});
  return true;
 }
 function doAlight(){
  if(!ride||atCurb)return false;
  const berth=silverRightArrival(ride,route,clock.now());
  if(!berth||!walkable(last.x,last.y))return false;
  // The national map stands the passenger on this very berth's surveyed
  // safe standing point, not the bus center and not the earlier origin.
  assert.ok(Math.hypot(berth.x-last.x,berth.y-last.y)<48);
  atCurb={...last,name:alight};
  trace('alight-confirmed-curb',{station:alight,x:last.x,y:last.y});
  return true;
 }

 trace('wait-on-surveyed-curb',{station:origin});
 clock.to(dwell+.1);
 assert.equal(board(startSample),false);
 assert.equal(doAlight(),false);
 trace('missed-dwell-still-waiting',{expectedStation:origin});

 clock.to(route.cycleMs+1);
 const correct=live(),door=streetBusAccess(correct,'公交');
 assert.ok(door);assert.equal(door.side,1,'Route geometry must expose a right-hand passenger door.');
 assert.equal(board(null),false);
 assert.equal(board({...correct,vehicleId:'OTHER_VEHICLE_IN_SYNTHETIC_TEST'}),false);
 assert.equal(board(startSample),false); // same route and physical actor, stale cycle
 assert.equal(board({...correct,nextStop:origin}),false);
 const left={x:from.x+Math.sin(correct.angle)*160,y:from.y-Math.cos(correct.angle)*160};
 assert.equal(board(correct,left),false);
 trace('reject-other-vehicle-stale-cycle-direction-and-left-side');
 // Copy the production model as a synthetic render witness. The real site
 // has to provide its own actual render witness and authorized map session.
 assert.equal(board({...correct}),true);
 clock.to(ride.arrivalPhase-1);
 const moving=live();
 assert.equal(moving.vehicleId,ride.vehicleId);
 assert.equal(moving.cycle,ride.cycle);
 assert.equal(doAlight(),false);
 trace('follow-same-vehicle-not-yet-arrived',{vehicle:moving.vehicleId,cycle:moving.cycle});
 clock.to(ride.arrivalPhase+.1);
 assert.equal(doAlight(),true);

 const trip={destination:dest,scope:'offline-synthetic',index:1,legs:plan.legs,
  longEgress:true,longEgressBounds:plan.longEgressBounds,actualAlight:atCurb};
 const opts={currentScope:trip.scope,floorPoint,walk,serves:leg=>leg.line.route===route.key};
 assert.equal(verifyBusContinuation(trip,atCurb,{...opts,verifiedLongWalking:()=>null}).kind,'hold');
 trace('missing-proof-holds-original-curb');
 const checked=verifyBusContinuation(trip,atCurb,{...opts,verifiedLongWalking:proof()});
 assert.equal(checked.kind,'last');
 const {points,distance}=checked.point.walkingProof;
 assert.deepEqual(points.at(-1),[dest.x,dest.y]);
 assert.ok(Math.hypot(dest.x-last.x,dest.y-last.y)>48000);
 trace('last-walk-proof-not-a-completed-walk',{destination:dest.name,verifiedMetres:Math.round(distance/24)});
 return {scope:'offline-synthetic-only',streetGeometry:'official-source-map',renderSample:'synthetic',events};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(runSilverQa(),null,2));
}
