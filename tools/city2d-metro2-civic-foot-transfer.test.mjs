import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {stops} from '../site/city2d-transit.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {compilePhysicalBus,compileApricotBus} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederAt,clockedCivicFeeder,civicFeederStandingPoint,civicMetro2FootTransfer} from '../site/city2d-apricot-civic-bus.js';
import {civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {roadVehicleFootprint,pedestrianVehicleBlocked,visibleStreetBusBoarding} from '../site/city2d-traffic.js';
import {nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
const hall=stops.get('喜乐市政厅'),tile=world.at(hall.i*width,originY(hall.j));
const [x,y]=tile.stops['metro-'+tile.key],gate={x,y};
const service=clockedCivicFeeder(compileApricotBus(world),compilePhysicalBus(world,civicFeeder),civicFeederPhasePolicy);
const bus=civicFeederAt(service.hold+500,service),stand=civicFeederStandingPoint(service,hall.name);
const walkable=(x,y)=>!blocker('street',x,y,world,true);

test('the same official A door lands on the north forecourt, and Civic Feeder marks the actual safe right-door stance',()=>{
 assert.deepEqual(gate,{x:7894120,y:8350046});
 assert.equal(pedestrianRoadPlace(tile,x,y+22),'road','old A point was on the main carriageway');
 assert.equal(pedestrianRoadPlace(tile,x,y),null);
 assert.ok(walkable(x,y));
 assert.equal(bus.atStop,hall.name);assert.equal(bus.stopped,true);
 assert.deepEqual(stand,{x:7893780,y:8350045});
 assert.equal(pedestrianRoadPlace(tile,stand.x,stand.y),null);
 const hull={...roadVehicleFootprint(bus),kind:'bus',route:bus.route};
 assert.equal(pedestrianVehicleBlocked([hull],stand.x,stand.y,bus.footX,bus.footY),true,'old curb intruded on stopped bus');
 assert.ok(visibleStreetBusBoarding(bus,bus,stand.x,stand.y,{walkable,bodies:[hull]}));
 for(const q of service.route.stations){
  const p=civicFeederStandingPoint(service,q.name);
  assert.ok(p&&walkable(p.x,p.y));
 }
});
test('the verified north marked crossing runs gate to real curb and retains the next waypoint under occupation',()=>{
 const p=civicMetro2FootTransfer(world,service,gate,stand);
 assert.ok(p);
 assert.deepEqual(p.points[0],[gate.x,gate.y]);assert.deepEqual(p.points.at(-1),[stand.x,stand.y]);
 assert.ok(p.distance>345&&p.distance<420);
 assert.equal(civicMetro2FootTransfer(world,null,gate,stand),null);
 assert.equal(civicMetro2FootTransfer(world,service,{...gate,y:gate.y+22},stand),null);
 assert.equal(civicMetro2FootTransfer(world,service,gate,{x:bus.footX,y:bus.footY}),null);
 const second=p.points[1],edge=(blocked)=>(a,b,u,v)=>!blocked||v!==second[1];
 const tests=(blocked)=>({edgePassable:edge(blocked),passable:walkable,preserveWaypoints:true,
  detour:()=>{throw new Error('not allowed to bypass the certified crossing')}});
 assert.equal(nextProvenWalkingChunk(p,p.points[0],tests(true)),null);
 const next=nextProvenWalkingChunk(p,p.points[0],tests(false));
 assert.deepEqual(next[0],second);assert.deepEqual(next.at(-1),p.points.at(-1));
 const altered={...world,at:(x,y)=>{
  const t=world.at(x,y);
  return t===tile&&x>=tile.x+400&&x<=tile.x+440?{...t,boxes:[...t.boxes,[395,345,48,12]]}:t
 }};
 assert.equal(civicMetro2FootTransfer(altered,service,gate,stand),null,'new physical obstruction invalidates the survey');
});
