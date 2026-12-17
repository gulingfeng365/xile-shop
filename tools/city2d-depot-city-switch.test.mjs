import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {region,simulate,column} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {towns} from '../site/city2d-jobs.js';
import {fleet,fleetPlate} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {blocker} from '../site/city2d-geometry.js';
import {clearDriveHull,pickupDoorPoint,vehicleDoor} from '../site/city2d-drive-ground.js';
import {chooseRegisteredDepotBay,freightPickupCounter} from '../site/city2d-depot-bays.js';
import {activeDepotTitle,activeCounterTitle,ownerVehiclePlate,registeredParkedLocations} from '../site/city2d-depot-title.js';

const now=1802479753000,scope='1'.repeat(64),model=fleet.findIndex(v=>v[4]==='compact');
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const range=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const marker=range('function projectRegisteredParking(', 'function markRegisteredPickup(')+range('function guideParkedCar(', 'function setCar(');
const world=region(simulate(0));expand(world,0,()=>{});
const hull=models[fleet[model][4]];
const guard={halfWidth:hull[1],walkable:(x,y)=>!blocker('street',x,y,world,true),
 clear:(x,y,angle)=>clearDriveHull(world,hull,x,y,angle)};

test('switching the viewed or physical city neither re-registers a rental nor changes its depot destination',()=>{
 const registered=freightPickupCounter(world,'district-0-8');
 const remote=freightPickupCounter(world,'district-1-8');
 assert.ok(registered&&remote);
 const snapshot={now,me:{caravan:{city:registered.city,model,purchased:now-100,plate:fleetPlate(registered.city,19),rentedUntil:now+86400000}}};
 const keys=Object.keys(snapshot.me.caravan);
 let viewedCity=registered.city;
 const inspectCounter=()=>activeCounterTitle(viewedCity===registered.city?registered:remote,snapshot,()=>true);
 const title=activeDepotTitle(snapshot,()=>true),expected=chooseRegisteredDepotBay(world,title);
 assert.equal(inspectCounter()?.key,title.key);
 assert.ok(expected.ok&&expected.pickup.door);
 const ctx={title,world,garage:{selected:model},models,cars:fleet,column,cityNames:towns,
  registeredParked:null,drivingRegistered:null,parkedLocations:registeredParkedLocations(),
  indoor:()=>false,pickupDoorPoint,pickupGuard:()=>guard,chooseRegisteredDepotBay,
  society:{visualReturnScope:()=>scope},tell:note=>{ctx.notice=note;},
  setWaypoint:p=>{ctx.waypoint=p;},
  localRegisteredPlate:key=>ownerVehiclePlate(ctx.registeredParked,scope,title,key)};
 const visit=(counter)=>{
  [ctx.x,ctx.y]=counter.point;
  runInNewContext(marker+'\nvar located=projectRegisteredParking(title); if(!guideParkedCar(located.spot,title.model,title.key))throw Error("no door");',ctx);
  assert.deepEqual([ctx.x,ctx.y],counter.point,'examining the pickup does not relocate the actor');
  return ctx.waypoint;
 };
 const local=visit(registered);
 viewedCity=remote.city;
 assert.equal(inspectCounter(),null,'not retrievable from the wrong city counter');
 const after=visit(remote);
 assert.equal(after.depotKey,local.depotKey);
 assert.equal(ctx.registeredParked.city,registered.city);
 assert.deepEqual(ctx.registeredParked.spot,expected.pickup);
 assert.ok(after.name.startsWith(towns[registered.city]+' · '));
 assert.ok(after.name.endsWith(' · '+snapshot.me.caravan.plate));
 assert.ok(vehicleDoor(expected.pickup,after.x,after.y,guard),'selected approach is on the registered vehicle’s verified exterior');
 assert.ok(Math.hypot(after.x-remote.point[0],after.y-remote.point[1])>5000);
 assert.deepEqual(Object.keys(snapshot.me.caravan),keys);
});
