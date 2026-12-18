// Deterministic local route, no network, player storage, or game settlement.
// Run from checkout: CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-taxi-passenger-fixture.mjs
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {parkingBays,pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {catalog} from '../site/city2d-catalog.js';
import {createTaxiPassengerFixture} from '../development/society/taxi-passenger-fixture.mjs';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const p=(x,y)=>({x,y});
const park=(id,kind,tileKey,x,y)=>{
 const tile=world.at(x,y);
 assert.equal(tile.key,tileKey);
 const bay=parkingBays(tile).find(q=>q.dir===1&&tile.x+q.x===x&&tile.y+q.y===y);
 assert.ok(bay,id+' not the real painted eastbound bay');
 return {id,kind,vehicleStop:p(x,y),foot:p(x,y+34)};
};
const pickup=park('silver-west-east-bound-bay','pickup',241469105,7843741,8346766);
const end=park('silver-east-east-bound-bay','destination',241469106,7844581,8346766);
const feet=p(7843811,8346806);
const spawn=p(7843651,8346718);
const route=[pickup.vehicleStop,p(7843771,8346766),p(7843831,8346718),
 p(7844491,8346718),p(7844551,8346766),end.vehicleStop];
function isPaved(a,b) {
 const n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/2);
 for(let i=0;i<=n;i++){
  const f=i/n,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,t=world.at(x,y);
  if(!onRoad(t,x,y)||!clearDriveHull(world,taxiModel.model,x,y,0))return false;
 }
 return true;
}
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const exactPassengerPoint=({vehicleStop:s,foot:f})=>{
 const tile=world.at(s.x,s.y);
 return parkingBays(tile).some(q=>q.dir===1&&tile.x+q.x===s.x&&tile.y+q.y===s.y)&&
  f.x===s.x&&f.y>s.y+20&&walkable(f.x,f.y)&&!pedestrianRoadPlace(world.at(f.x,f.y),f.x,f.y);
};
let ms=0;
const taxiModel=catalog['v-sun'];
assert.equal(taxiModel.name,'晨光出租');
assert.equal(taxiModel.kit,'taxi');
const ops={vehicle:{instanceId:'lab-existing-amber-1',modelId:'v-sun',position:spawn},
 places:new Map([[pickup.id,pickup],[end.id,end]]),
 approach:{pickup:pickup.id,path:[spawn,p(7843711,8346766),pickup.vehicleStop]},
 routes:new Map([[end.id,route]]),clock:()=>ms,
 walk:(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable}),legalPickup:exactPassengerPoint,paved:isPaved,speed:180};
const taxi=createTaxiPassengerFixture(ops);
assert.throws(()=>createTaxiPassengerFixture({...ops,vehicle:{...ops.vehicle,position:p(0,0)}}),/pickup geometry rejected/);
assert.equal(taxi.preview(feet,'unregistered'),null);
const straight=taxi.preview(feet,end.id);
assert.ok(straight.access>0&&straight.access<72);
assert.equal(taxi.snapshot(),null,'destination preview must not book');
let q=taxi.request(feet,end.id);
assert(q&&q.state==='waiting');
assert.equal(q.vehicleId,'lab-existing-amber-1');
assert.equal(taxi.request(feet,end.id),null,'one existing instance cannot be dispatched twice');
assert.equal(taxi.board(pickup.foot,q.frame),false,'not arrived');
assert.equal(taxi.follow(q.frame),null);
ms=250;q=taxi.advance();
assert.equal(q.state,'waiting');assert.notDeepEqual(q.frame.x,spawn.x);
ms=750;q=taxi.advance();
assert.equal(q.state,'ready');assert.equal(q.frame.doors,true);
assert.equal(taxi.board(pickup.foot,{...q.frame,instanceId:'different-same-model'}),false,'same geometry and model, different vehicle');
assert.equal(taxi.board(pickup.foot,{...q.frame,orderId:'previous-assignment'}),false);
assert.equal(taxi.board(feet,q.frame),false,'not at the right-side passenger point');
ms=1800;
assert.equal(taxi.board(pickup.foot,q.frame),false,'frame not fresh; clock itself does not prove vehicle present');
q=taxi.advance();
assert.equal(taxi.board(pickup.foot,{...q.frame,revision:q.frame.revision-1}),false);
assert.equal(taxi.board(pickup.foot,q.frame),true);
q=taxi.advance();
assert.equal(q.state,'boarded','boarding has a separate stationary frame');
assert.equal(q.frame.doors,false);
assert.deepEqual(taxi.follow(q.frame),pickup.vehicleStop);
ms=2050;q=taxi.advance();
assert.equal(q.state,'riding');
assert.ok(Math.hypot(q.frame.x-pickup.vehicleStop.x,q.frame.y-pickup.vehicleStop.y)>40);
assert.equal(q.vehicleId,'lab-existing-amber-1');
assert.deepEqual(taxi.follow(q.frame),p(q.frame.x,q.frame.y),'camera follows this real fixture frame');
assert.equal(taxi.alight(q.frame),null);
while(q.state==='riding'&&ms<20_000){ms+=250;q=taxi.advance();}
assert.equal(q.state,'at-destination');
assert.deepEqual(p(q.frame.x,q.frame.y),end.vehicleStop);
assert.equal(taxi.alight({...q.frame,instanceId:'other'}),null);
assert.deepEqual(taxi.alight(q.frame),end.foot);
assert.equal(taxi.snapshot().state,'finished');
assert.equal(taxi.follow(q.frame),null);
console.log(JSON.stringify({states:['waiting','ready','boarded','riding','at-destination','finished'],
 map:[241469105,241469106],walkAccess:straight.access,wrongVehicleRejected:true,staleFrameRejected:true,
 nonOperational:'synthetic existing car only; no official dispatcher, ride or fees'}));
