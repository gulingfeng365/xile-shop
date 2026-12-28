import test from 'node:test';
import assert from 'node:assert/strict';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {legalRegisteredPark,registeredParkingMotion,vehicleParkingAction} from './world63-vehicle-parking.mjs';

const map=expand(region(simulate(0)),0,()=>{});
const pose={x:50343+coreX,y:3246+coreY,angle:0};
const check=(ok,message)=>{if(!ok)throw Error(message)};
function scenario(world=map){
 const parkingContext={epochId:'isolated',epochAt:1,topologyHash:'a'.repeat(64)};
 const car={model:1,city:0,plate:fleetPlate(0,1),purchased:1,condition:100,insuredUntil:100000,
  vehicleInstanceId:crypto.randomUUID(),vehicleParking:{status:'driving',pose,at:1,revision:7}};
 const owner={cid:'fixture-owner',generation:1,caravan:car};
 const sample=seen=>({...pose,parkingContext,room:'street',vehicle:true,driving:true,seen,serverNow:seen,
  style:'compact',worldMs:100});
 const first=registeredParkingMotion(car,owner,null,sample(100),world);
 const motion=registeredParkingMotion(car,owner,first,sample(450),world);
 const act=(op,request,spot)=>vehicleParkingAction({now:100,people:{owner},firms:{}},'owner',owner,
  {op,request,plate:car.plate,purchased:1},spot,[],check,world);
 return {car,park:()=>act('park','stop',{...sample(450),registeredMotion:motion}),
  pickup:([x,y])=>act('preparePickup','again',{room:'street',x,y,seen:500,serverNow:500,parkingContext})};
}

test('the road-side door cannot hide the legal sidewalk exit on a real marked street bay',()=>{
 const {car,park,pickup}=scenario();
 const title=car.vehicleInstanceId;
 const bay=legalRegisteredPark(map,car,pose);
 assert.equal(bay.kind,'marked-street');
 const side=y=>pedestrianRoadPlace(map.at(pose.x,y),pose.x,y);
 assert.equal(side(pose.y-35),'road');
 assert.notEqual(side(pose.y+35),'road');
 park();
 const {vehicleParking:q}=car;
 assert.equal(q.key,bay.key);assert.equal(q.revision,8);
 assert.deepEqual(q.pose,pose);
 assert.deepEqual(q.footHead.position,[pose.x,pose.y+35]);
 assert.equal(car.vehicleInstanceId,title);
 pickup(q.footHead.position);
 assert.equal(car.vehicleParking.pickup.proof.receiptId,'stop');
 assert.equal(car.vehicleParking.pickup.proof.source,'server-owned-parking-foot');
});

test('a blocked pedestrian shoulder leaves the car in place without an exit receipt',()=>{
 const closed={...map,at(x,y){
  const t=map.at(x,y);
  return x===pose.x&&y>=pose.y+34&&y<=pose.y+52?{...t,network:{...t.network,tunnel:true}}:t;
 }};
 const {car,park}=scenario(closed);
 const before=structuredClone(car);
 assert.throws(park,/合法步行侧门/);
 assert.deepEqual(car,before);
});
