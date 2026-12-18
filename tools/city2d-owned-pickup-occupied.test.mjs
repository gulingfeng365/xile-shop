import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {fleet} from '../site/city2d-fleet.js';
import {models} from '../site/city2d-vehicles.js';
import {blocker} from '../site/city2d-geometry.js';
import {clearDriveHull,pickupDoorPoint,vehicleDoor} from '../site/city2d-drive-ground.js';
import * as traffic from '../site/city2d-traffic.js';
import {findFootPath} from '../site/city2d-journey-guide.js';

test('owned pickup guidance avoids a blocked door footpoint without relaxing vehicle entry',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const index=fleet.findIndex(row=>row[4]==='sedan'),model=models.sedan;
 const {pickup}=chooseRegisteredDepotBay(world,{city:2,model:index});
 assert.equal(pickup.key,'depot:2:freight-apron');
 const {x,y,heading}=pickup;
 assert.equal(heading,0);
 const guard={halfWidth:model[1],walkable:(u,v)=>!blocker('street',u,v,world,true),
  clear:(u,v,a)=>clearDriveHull(world,model,u,v,a)};
 const body=(u,v)=>({x:u,y:v,c:1,s:0,halfLength:model[0],halfWidth:model[1]});
 const trafficCar=body(x,y-40),ownCar=body(x,y);
 assert.ok(guard.clear(trafficCar.x,trafficCar.y,heading));
 assert.equal(traffic.stationaryRoadOverlap(trafficCar,ownCar),false);
 const bodies=[ownCar,trafficCar],from=[x+80,y-35];
 // Independent reference matches the same seven-unit route-planner hull
 // even when this test is run against the original source.
 const occupied=(u,v)=>(traffic.pedestrianPointOccupied??((bodies,u,v)=>bodies.some(b=>
  Math.abs(u-b.x)<=b.halfLength+7&&Math.abs(v-b.y)<=b.halfWidth+7)))(bodies,u,v);
 const original=pickupDoorPoint(pickup,...from,guard);
 assert.equal(original.side,-1);
 assert.ok(vehicleDoor(pickup,original.x,original.y,guard));
 assert.ok(occupied(original.x,original.y));
 const point=pickupDoorPoint(pickup,...from,{...guard,available:(u,v)=>!occupied(u,v)});
 assert.equal(point?.side,1);
 assert.equal(occupied(point.x,point.y),false);
 assert.deepEqual(vehicleDoor(pickup,point.x,point.y,guard),{x,y,heading});
 assert.equal(vehicleDoor(pickup,...from,guard),null);
 assert.equal(pickupDoorPoint(pickup,...from,{...guard,available:()=>false}),null);
 const edge=(a,b,u,v)=>{
  if(traffic.pedestrianVehicleBlocked(bodies,a,b,u,v))return false;
  const steps=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
  for(let i=0;i<=steps;i++)if(!guard.walkable(a+(u-a)*i/steps,b+(v-b)*i/steps))return false;
  return true
 };
 const path=findFootPath(from,[point.x,point.y],{width:world.w,cell:2,maxNodes:7800,
  passable:(u,v)=>guard.walkable(u,v)&&!occupied(u,v),edgePassable:edge});
 assert.ok(path.length);
 const route=[from,...path,[point.x,point.y]];
 assert.ok(route.every(([u,v],i)=>!i||edge(...route[i-1],u,v)));
});
