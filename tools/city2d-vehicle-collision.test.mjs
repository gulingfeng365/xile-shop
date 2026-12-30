import assert from 'node:assert/strict';
import test from 'node:test';
import {flows,responseTraffic,roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {models,transitSize} from '../site/city2d-vehicles.js';

const hit=(v,x,y,u,w)=>pedestrianVehicleBlocked([roadVehicleFootprint(v)],x,y,u,w);
test('city bus ground hull stops swept walking even with both endpoints outside',()=>{
 const bus={x:380,y:270,bus:true,angle:Math.PI},box=roadVehicleFootprint(bus);
 assert.deepEqual([box.halfLength,box.halfWidth],transitSize['公交'].slice(0,2).map(n=>n/2));
 assert.equal(hit(bus,380,230,380,310),true);
 assert.equal(hit(bus,380,239,380,250),true);
 assert.equal(hit(bus,380,229,533,229),false);
 assert.equal(hit(bus,513,230,513,310),false);
});
test('same model dimensions and orientation as the painted car',()=>{
 const car={x:100,y:100,shape:'sedan',angle:Math.PI/2},box=roadVehicleFootprint(car);
 assert.deepEqual([box.halfLength,box.halfWidth],models.sedan.slice(0,2));
 assert.equal(hit(car,70,137,132,137),true);
 assert.equal(hit(car,70,158,132,158),false);
 assert.equal(roadVehicleFootprint({x:NaN,y:2}),null);
});
test('walk out of an old positional overlap but never farther into or along the car',()=>{
 const bus={x:380,y:270,bus:true};
 assert.equal(hit(bus,380,250,380,247),false);
 assert.equal(hit(bus,380,250,380,253),true);
 assert.equal(hit(bus,380,250,495,250),true);
 assert.equal(hit(bus,380,250,380,310),true);
 assert.equal(hit(bus,380,270,380,254),false);
});
test('traffic response changes the blocker to the rendered queue position',()=>{
 // The old (0,0) fabricated tile has no ordinary car at its clock
 // phase. This retained native road is verified in the full signed YX
 // foot-headway fixture; phase 0 produces the actual westbound fleet.
 const world=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
 const tile=world.at(streetX(9339),streetY(11593));
 const vehicle=flows(tile,0,null,null,world).find(v=>v.route==='h11593/9339/-1');
 assert.ok(vehicle);
 const d=Math.sign(Math.cos(vehicle.angle));
 const [queued]=responseTraffic([vehicle],[],[{l:vehicle.x-25,r:vehicle.x+25,t:vehicle.y-15,b:vehicle.y+15}]);
 assert.equal(queued.brake,true);
 assert.ok((queued.x-vehicle.x)*d< -70);
 assert.equal(hit(queued,queued.x,vehicle.y-60,queued.x,vehicle.y+60),true);
 assert.equal(hit(queued,vehicle.x,vehicle.y-60,vehicle.x,vehicle.y+60),false);
});

test('route buses and their registered equivalents use the same full-size body, including a coach stop',()=>{
 for(const [mode,shape,metres] of [['公交','v-city',[10,2.5,3]],['大巴','v-coach',[11,2.5,3.5]]]){
  const [l,w,,h]=models[shape];
  assert.deepEqual(transitSize[mode],metres.map(m=>m*24));
  assert.deepEqual([2*l,2*w,h],transitSize[mode]);
  const v={x:0,y:0,angle:0};
  for(const bus of [{...v,bus:true,mode},{...v,bus:true,shape}]){
   assert.deepEqual(roadVehicleFootprint(bus),roadVehicleFootprint({...v,shape}));
   assert.equal(hit(bus,l-1,-50,l-1,50),true);
   assert.equal(hit(bus,l+10,-50,l+10,50),false);
   const [held]=responseTraffic([bus],[],[{l:0,r:50,t:26,b:40}]);
   assert.ok(held.brake&&held.x+l<=-14);
  }
 }
});
test('heavy freight and service vehicles no longer share an SUV-width collision hull',()=>{
 for(const shape of ['v-container','v-crane','v-timber']){
  const v={shape,x:0,y:0,angle:0};
  const box=roadVehicleFootprint(v);
  assert.ok(box.halfWidth>models.suv[1]&&box.halfWidth*2<72);
  assert.deepEqual([box.halfLength,box.halfWidth],models[shape].slice(0,2));
  assert.ok(hit(v,0,45,0,31));
  assert.equal(hit({...v,shape:'suv'},0,45,0,31),false);
 }
});
