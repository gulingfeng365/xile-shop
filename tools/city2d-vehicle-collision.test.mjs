import assert from 'node:assert/strict';
import test from 'node:test';
import {flows,responseTraffic,roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {models,transitSize} from '../site/city2d-vehicles.js';

const hit=(v,x,y,u,w)=>pedestrianVehicleBlocked([roadVehicleFootprint(v)],x,y,u,w);
test('city bus ground hull stops swept walking even with both endpoints outside',()=>{
 const bus={x:380,y:270,bus:true,angle:Math.PI},box=roadVehicleFootprint(bus);
 assert.deepEqual([box.halfLength,box.halfWidth],transitSize['公交'].slice(0,2).map(n=>n/2));
 assert.equal(hit(bus,380,230,380,310),true);
 assert.equal(hit(bus,380,239,380,250),true);
 assert.equal(hit(bus,380,239,533,239),false);
 assert.equal(hit(bus,493,230,493,310),false);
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
 const [vehicle]=flows({x:0,y:0,dy:160,lake:false},3750).filter(v=>v.axis===0);
 assert.ok(vehicle);
 const d=Math.sign(Math.cos(vehicle.angle));
 const [queued]=responseTraffic([vehicle],[],[{l:vehicle.x-25,r:vehicle.x+25,t:vehicle.y-15,b:vehicle.y+15}]);
 assert.equal(queued.brake,true);
 assert.ok((queued.x-vehicle.x)*d< -70);
 assert.equal(hit(queued,queued.x,vehicle.y-60,queued.x,vehicle.y+60),true);
 assert.equal(hit(queued,vehicle.x,vehicle.y-60,vehicle.x,vehicle.y+60),false);
});
