import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {apricotBus,apricotBusAt,compilePhysicalBus,silverRightBus,silverRightRunAt} from '../site/city2d-physical-bus.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {pedestrianVehicleBlocked,roadVehicleFootprint,streetBusStandingPoint,visibleStreetBusBoarding} from '../site/city2d-traffic.js';

test('a walking passenger can reach both real Apricot 6 and University right doors, not merely be placed at a marker',()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const fixtures=[
  [apricotBus,apricotBusAt,0,'杏花信用社',[7898820,8364445]],
  [apricotBus,apricotBusAt,1,'杏花托儿所',[7895460,8367325]],
  [silverRightBus,silverRightRunAt,1,'桂香里',[7844220,8347161]]
 ];
 const routes=new Map();
 for(const [spec,sample,i,entrance,expected] of fixtures){
  if(!routes.has(spec))routes.set(spec,compilePhysicalBus(world,spec));
  const route=routes.get(spec);assert.ok(route);
  const t=i?9000+route.legs[0].travel+1:1,bus=sample(t,route),door=streetBusAccess(bus);
  assert.equal(bus.atStop,route.stations[i].name);assert.equal(door.side,1);
  assert.equal(Math.hypot(door.curbX-door.thresholdX,door.curbY-door.thresholdY),spec===silverRightBus?13:5);
  const own={...roadVehicleFootprint(bus),kind:'bus',level:'surface',route:bus.route};
  const p=streetBusStandingPoint(bus);
  assert.deepEqual([p.x,p.y],expected);
  const start=Object.values(world.at(p.x,p.y).stops).find(q=>q[2]===entrance);
  assert.ok(start&&walkable(...start.slice(0,2)));
  const outside=(x,y)=>{
   const dx=x-own.x,dy=y-own.y;
   return Math.abs(dx*own.c+dy*own.s)>own.halfLength+7||Math.abs(dy*own.c-dx*own.s)>own.halfWidth+7;
  };
  const routeToStop=walkingConnectionDistance({x:start[0],y:start[1]},p,{width:world.w,walkable:(x,y)=>walkable(x,y)&&outside(x,y)});
  assert.ok(Number.isFinite(routeToStop)&&routeToStop>4,entrance+' physical approach');
  assert.equal(pedestrianRoadPlace(world.at(p.x,p.y),p.x,p.y),null);
  assert.equal(pedestrianVehicleBlocked([own],p.x,p.y,door.curbX,door.curbY),spec!==silverRightBus,'only the five-unit curb marker is blocked');
  assert.equal(visibleStreetBusBoarding(bus,bus,p.x,p.y,{walkable,bodies:[own]}),true,'right aperture reachable');
  const fault={...own,kind:'car',route:'unrelated',x:door.thresholdX,y:door.thresholdY,halfWidth:3,halfLength:3};
  assert.equal(visibleStreetBusBoarding(bus,bus,p.x,p.y,{walkable,bodies:[own,fault]}),false);
  assert.equal(visibleStreetBusBoarding(bus,bus,p.x,2*bus.y-p.y,{walkable,bodies:[own]}),false);
  assert.equal(visibleStreetBusBoarding(bus,{...bus,vehicleId:'different'},p.x,p.y,{walkable,bodies:[own]}),false);
 }
 const east=silverRightRunAt(1,routes.get(silverRightBus));const d=streetBusAccess(east);
 assert.deepEqual(streetBusStandingPoint(east),{x:d.curbX,y:d.curbY},'the already safe eastbound berth is unchanged');
 const ui=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(ui,/silverRightPlatform\(name\)\{[\s\S]{0,500}streetBusStandingPoint\(bus\)/);
 assert.match(ui,/apricotSixPlatform\(name\)\{[\s\S]{0,500}streetBusStandingPoint\(bus\)/);
 assert.match(ui,/boardedAlightPoint\(\{ride:silverRide,proof:.*includes\(silverRide.key\)\?standing:proof,destinationCurb:standing/);
});
