// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-handu-regional-long-walk.mjs
// R136 source and genuine regional geometry. The role and service clock are test values only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {regionalCityBuses,regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {federalAvenueBus as federal} from '../site/city2d-federal-bus.js';
import {regionalGapCityBusSpecs as gapSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {northeastCivicBusSpecs as northeast} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs as southwest} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs as south} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs as west} from '../site/city2d-city-bus-west.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {currentTripPlanner,walkingConnectionDistance,longWalkingConnection,verifyBusContinuation} from '../site/city2d-traffic-clock.js';
import {visibleStreetBusBoarding,streetBusStandingPoint} from '../site/city2d-traffic.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const scopes=regionalSeparatedRelease(regionalFirstRelease([federal,...northeast,...southwest,...south,...west,...gapSpecs])).primary;
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const px=(p)=>({x:p.i*width+420,y:originY(p.j)+360});
const short=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
const long=()=>{let baseline=260000,roadside=200000;return (a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway:(x,y)=>{
const type=pedestrianRoadPlace(world.at(x,y),x,y);return type==='road'?1:type==='zebra'?.18:0;
},spend:k=>k==='roadside'?roadside-->0:baseline-->0});};
const ds=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

const key='city-physical-bus:ne-civic-campus:36';
const spec=scopes.find(s=>s.key===key);
assert.ok(spec,'primary separated regional release must actually include this circuit');
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const mapLimit=Number(source.match(/const regionalPlanningAccess=(\d+)/)[1]);
assert.equal(mapLimit,12000,'retain this release’s origin shortlist');
const [fromName,toName]=spec.stops.map(s=>s.name);
assert.deepEqual([fromName,toName],['寒渡市市政厅站','寒渡市·松泉旧坊小学站']);
const initial={x:14722158,y:6550205},d={x:14733763.5,y:6565307};
const tile=world.at(d.x,d.y),door=tile.stops['road-759785448'];
assert.equal(tile.key,189946362);
assert.deepEqual(door.slice(0,3),[d.x,d.y,'寒渡市初霜学苑科创中心23号楼']);
const destination={...d,name:door[2]};
const registry=regionalCityBuses({specs:scopes}),query={from:initial,to:destination,accessUnits:mapLimit};
registry.planningServices(world,query);
assert.deepEqual(registry.planningServices(world,query),[],'no geometry certificate means no early public leg');
for(let n=0;n<1800&&registry.planningPending(world);n++)registry.pumpPlanning(world);
const services=registry.planningServices(world,query);
assert(services.some(s=>s.line?.route===key&&s.from===fromName&&s.to===toName));
const first=registry.platform(world,fromName,key),lastStop=registry.platform(world,toName,key);
assert.deepEqual([first.x,first.y,lastStop.x,lastStop.y],[14722122,6550205,14726340,6555245]);
assert.equal(registry.state(world,first.x,first.y),'operating');
const floorPoint=n=>registry.platform(world,n),makes=()=>currentTripPlanner(()=>[initial.x,initial.y],()=>({
 services,floorPoint,verifiedWalking:short,verifiedLongWalking:long(),verifiedLongAccess:true,maxBoardings:3
}));
const direct=makes().sample(destination,new Set()).plan;
assert.equal(direct.kind,'walk');assert.ok(direct.walkingProof?.points.length);
const noBus=makes().sample(destination,new Set(['地铁'])).plan;
assert.equal(noBus.kind,'walk');assert.equal(noBus.legs,undefined);
const plan=makes().sample(destination,new Set(['公交','地铁'])).plan;
assert.equal(plan.kind,'bus');assert.equal(plan.legs.length,1);assert.equal(plan.line.route,key);assert.equal(plan.longEgress,true);
const access=short(initial,first);
assert.equal(access,36);
const at=registry.nextArrival(world,0,key,fromName);
const right=registry.at(world,at+1,key),moving=registry.at(world,at+12000,key);
assert.equal(right.atStop,fromName);assert.equal(right.nextStop,toName);
assert.equal(right.vehicleId,key+':vehicle');assert.equal(moving.vehicleId,right.vehicleId);assert.equal(moving.stopped,false);
const fnStart=source.indexOf('function canEnterSilver('),fnEnd=source.indexOf('function enterSilverBus(',fnStart);
assert(fnStart>=0&&fnEnd>fnStart);
const actualAdmission=Function('p',`
 const {leg,bus,rendered,first,walkable,visibleStreetBusBoarding}=p;
 const renderedBuses=new Map(rendered?[[leg.route,rendered]]:[]),document={hidden:false};
 const silverRide=null,busWait=leg,car=null,cab=null,cycleRide=null,passage=null;
 const society={live:()=>true,boardingIssue:()=>null},paused=()=>false,indoor=()=>false,inDetention=()=>false;
 const transportStops=new Map([[leg.from,{name:leg.from}]]),arrivedAtTransitPlatform=s=>s?.name===leg.from;
 const {x,y}=first,roadBodies=[];
 ${source.slice(fnStart,fnEnd)}
 return canEnterSilver(bus)
`);
const input={leg:{...plan.legs[0],route:key},first,walkable,visibleStreetBusBoarding};
assert.equal(actualAdmission({...input,bus:moving,rendered:moving}),false,'bus away from this actual sign: keep waiting');
assert.equal(actualAdmission({...input,bus:right,rendered:null}),false,'no visible proof: keep waiting');
assert.equal(actualAdmission({...input,bus:right,rendered:{...right,vehicleId:'other-bus-instance'}}),false);
assert.equal(actualAdmission({...input,bus:right,rendered:{...right,nextStop:'different direction'}}),false);
assert.equal(actualAdmission({...input,bus:right,rendered:right}),true);
const boarding={key,from:fromName,to:toName,arrivalPhase:right.arrivalPhase,serviceRevision:right.groundRevision};
assert.equal(registry.arrived(world,right.arrivalPhase-1,boarding),null);
const arrived=registry.at(world,right.arrivalPhase+1,key);
assert.equal(arrived.vehicleId,right.vehicleId);assert.equal(arrived.atStop,toName);
assert.ok(visibleStreetBusBoarding(arrived,arrived,lastStop.x,lastStop.y,{walkable}));
const planted=registry.arrived(world,right.arrivalPhase+1,boarding);
assert.deepEqual(planted,{x:lastStop.x,y:lastStop.y});
const trip={scope:'isolated-Handu-session',legs:plan.legs,index:1,destination,longEgress:true};
const options=()=>({currentScope:trip.scope,floorPoint,walk:short,serves:s=>services.some(l=>l.from===s.from&&l.to===s.to&&l.line.route===s.line.route),
 verifiedLongWalking:long(),maxLongWalk:48000});
assert.equal(verifyBusContinuation(trip,planted,options()).kind,'invalid','selected stop is not itself an alighting proof');
assert.equal(verifyBusContinuation({...trip,actualAlight:{...planted,name:fromName}},planted,options()).kind,'invalid');
const finish=verifyBusContinuation({...trip,actualAlight:{...planted,name:toName}},planted,options());
assert.equal(finish.kind,'last');
const final=finish.point.walkingProof;
assert.ok(final.distance>12000&&final.distance<=48000);
assert.ok(access+final.distance<direct.walkingProof.distance);
assert.deepEqual(final.points.at(-1),[destination.x,destination.y]);
console.log(JSON.stringify({origin:initial,line:key,vehicle:right.vehicleId,board:fromName,alight:toName,
 destination,fullWalkMetres:direct.walkingProof.distance/24,afterBusMetres:final.distance/24,
 totalWalkMetres:(access+final.distance)/24,sameVehicle:true,absentOrWrongFrameDenied:true,officialRide:false}));
