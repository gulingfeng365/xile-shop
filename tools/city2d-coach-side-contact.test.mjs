import { test } from 'node:test';
import assert from 'node:assert/strict';
import {roadVehicleContact,roadVehicleFootprint} from '../site/city2d-traffic.js';

function scene(angle,side=1) {
 const c=Math.cos(angle),s=Math.sin(angle);
 const body=(x,y,details)=>roadVehicleFootprint({x:4100+x*c-y*s,y:3700+x*s+y*c,angle,...details});
 const bus=body(0,0,{bus:true,mode:'大巴'});
 const car=(x,y)=>body(x,y*side,{shape:'compact'});
 return {bus,car,hit:(x,y)=>roadVehicleContact([bus],car(120,46),car(x,y))};
}

for(const angle of [0,Math.PI/2,.61])for(const side of [1,-1]){
 test('one-unit coach side overlap cannot exit through its opposite face: '+angle+'/'+side,()=>{
  const {bus,hit}=scene(angle,side);
  assert.equal(hit(160,-55),bus);
  assert.equal(hit(160,-46.5),bus); // still inside the far face by half a unit
 });
 test('driver can move out of the contacted face while inching toward the coach midpoint: '+angle+'/'+side,()=>{
  const {hit}=scene(angle,side);
  assert.equal(hit(118,50),null);
 });
}
