// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-silver-metro-door-handoff.mjs
import assert from 'node:assert/strict';
import {simulate,region} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {installSilverMetro2Entrance} from '../site/city2d-corridors.js';
import {compilePhysicalBus,silverRightBus,silverRightRunAt,silverRightPedestrianApproach} from '../site/city2d-physical-bus.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {createSilverMetroDoorHandoff,silverMetroWalkingProof} from '../development/society/world63-silver-metro-door-handoff.mjs';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const a=compilePhysicalBus(world,silverRightBus);
const [station,origin]=a.stations;
assert.equal(station.name,'银杏路');assert.equal(origin.name,'大学路');
const phase=9000+a.legs[0].travel+1,bus=silverRightRunAt(phase,a,silverRightBus.key);
assert.equal(bus.atStop,origin.name);assert.equal(bus.nextStop,station.name);
const landing={x:station.footX,y:station.footY};
const p=installSilverMetro2Entrance(world,{name:station.name},walkable);
const gate={x:p[0],y:p[1],tile:world.at(p[0],p[1]),id:'metro-0',checkpoint:'service'};
const walk=(x,y)=>walkingConnectionDistance(x,y,{width:world.w,walkable});
const r1={scope:'a'.repeat(64),seatSessionBinding:'b'.repeat(64),cid:'synthetic-role',generation:1,worldId:'world63',
 worldEpoch:'isolated-only',topologyVersion:'isolated-topology',tripId:'sandbox-trip',cycle:bus.cycle,route:silverRightBus.key,
 from:origin.name,to:station.name,nextMode:'地铁',nextDestination:'喜乐市政厅',stage:'awaiting-confirmed-bus-alight'};
// Test fixture represents a previously committed isolated exit projection; the test
// doesn't mint real seats or run boarding, movement, purchases, or any database.
const f1={...r1,context:'committed-native-bus-exit',revision:7,receipt:{id:'isolated-exit',kind:'vehicle-exit-committed',
 seatClosed:true,route:bus.route,vehicleId:bus.vehicleId,from:origin.name,to:station.name,boardingCycle:bus.cycle,
 serviceRevision:bus.groundRevision,landing},foot:{...landing,mode:'street-foot',frameRevision:7,exitReceiptId:'isolated-exit'}};
let reads=0,current=r1,frame=null,g=gate,surveyed=null,blockers=false;
const port={readCurrentIntent:()=>current,readCommittedContinuation:async ()=>{reads++;return frame},
 stopFoot:name=>name===station.name?landing:null,registeredMetroGate:name=>name===station.name?g:null,
 walkable:(x,y)=>!blockers&&walkable(x,y),world,readSurveyedWalk:()=>surveyed};
assert.deepEqual(await createSilverMetroDoorHandoff(port).check(),{status:'disabled'});assert.equal(reads,0);
const c=createSilverMetroDoorHandoff({...port,enabled:true});
assert.deepEqual(await c.check(),{status:'pending'});
frame={...f1,context:'client-visible-timetable'};assert.deepEqual(await c.check(),{status:'unverified-exit'});
frame={...f1,receipt:{...f1.receipt,seatClosed:false}};assert.deepEqual(await c.check(),{status:'unverified-exit'});
frame={...f1,receipt:{...f1.receipt,boardingCycle:bus.cycle+1}};assert.deepEqual(await c.check(),{status:'unverified-exit'});
frame={...f1,foot:{...f1.foot,x:f1.foot.x+2}};assert.deepEqual(await c.check(),{status:'unverified-exit'});
frame={...f1,seatSessionBinding:'c'.repeat(64)};assert.deepEqual(await c.check(),{status:'unverified-exit'});
frame=f1;g={...gate,x:gate.x+1};assert.deepEqual(await c.check(),{status:'door-unverified'});
g=gate;assert.deepEqual(await c.check(),{status:'crossing-unverified'});
const start=[landing.x,landing.y],end=[gate.x,gate.y];
const edge=(x,y,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/3));
 return Array.from({length:n+1},(_,i)=>walkable(x+(u-x)*i/n,y+(v-y)*i/n)).every(Boolean)
};
const oldWalk=findFootPath(start,end,{width:world.w,cell:10,maxNodes:3800,passable:walkable,edgePassable:edge});
assert.ok(oldWalk.length);assert.ok(walk(landing,gate)<750);
surveyed=[start,...oldWalk,end];
assert.ok(surveyed.slice(1).every((p,i)=>edge(...surveyed[i],...p)));
assert.equal(silverMetroWalkingProof(landing,gate,surveyed,{world,walkable}),null,
 'ordinary legal ground route still spends too long in unmarked lanes');
assert.deepEqual(await c.check(),{status:'crossing-unverified'}); // no movement or consumption
const existing=silverRightPedestrianApproach(world).points.slice(2).reverse();
const corner={x:existing.at(-1)[0],y:existing.at(-1)[1]};
const prefix=silverMetroWalkingProof(landing,corner,existing,{world,walkable});
assert.ok(prefix&&prefix.distance===424);
surveyed=existing;assert.deepEqual(await c.check(),{status:'crossing-unverified'}); // not the metro door
const here={x:7843701,y:8347164}; // outdoor same-side control, not original bus curb
assert.equal(silverMetroWalkingProof(here,gate,[[here.x,here.y],end],{world,walkable})?.distance,56);
assert.equal(silverMetroWalkingProof(landing,gate,[[here.x,here.y],end],{world,walkable}),null);
let release;
const host=createSilverMetroDoorHandoff({...port,enabled:true,readCommittedContinuation:()=>new Promise(resolve=>{release=resolve})});
const deferred=host.check(); current={...r1,seatSessionBinding:'d'.repeat(64)};release(f1);
assert.deepEqual(await deferred,{status:'changed'});
console.log(JSON.stringify({ginkgoRightCurb:landing,registeredGate:[gate.x,gate.y],ordinaryRoadDistance:walk(landing,gate),surveyedFootwayPrefix:424,status:'crossing-unverified',writes:0,publicEndpoints:0}));
