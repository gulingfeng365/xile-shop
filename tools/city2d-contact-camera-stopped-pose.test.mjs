import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {corridorFlow}=await import('../site/city2d-boulevard.js');
const {roadVehicleFootprint,roadVehicleContact}=await import('../site/city2d-traffic.js');
const {createDrivingLook,drivingLookTarget}=await import('../site/city2d-projection.js');
const {camera}=await import('../site/city2d-orbit.js');
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(9398*840+400,originY(11596)+240);
assert.equal(tile.key,241552482);
const ahead=corridorFlow(tile,9300).find(r=>r.route==='a11596/2/0/-1');
assert.equal(ahead?.shape,'v-silver');
const obstacle=roadVehicleFootprint(ahead),x=ahead.x+91,y=ahead.y,heading=ahead.angle;
const car=roadVehicleFootprint({...ahead,shape:'v-med',x,y});
test('real same-lane footprint blocks the next 4u without translating the parked viewpoint',()=>{
 assert.equal(roadVehicleContact([obstacle],car,car),null);
 assert.equal(roadVehicleContact([obstacle],car,{...car,x:x-4}),obstacle);
 assert.deepEqual([car.x,car.y,heading],[7894777.158136,8349188,Math.PI]);
});
test('the real render camera alone eases from moving to stopped and restart',()=>{
 const w=320,h=490,scale=Math.min(2.15,Math.max(w/840,h/560,.93));
 const clamp=(n,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,n));
 const driver=createDrivingLook(),trace=[];
 function at(t,speed){
  const [dx,dy]=driver.sample(t,{active:true,heading,speed,scale});
  const ox=clamp(w/2-(x+dx)*scale,w-world.w*scale,0),oy=clamp(h/2-(y+dy)*scale,h-world.h*scale,0);
  return camera(0,x,y,w,h,scale,ox,oy,true);
 }
 for(let t=0;t<=2400;t+=16)trace.push(at(t,660));
 const [raw]=drivingLookTarget(heading,660);assert.ok(Math.abs(raw*scale)>92);
 for(const t of [2416,2432,2448,2464,2480,2976,2992])trace.push(at(t,0));
 for(const t of [3008,3024,3040])trace.push(at(t,70));
 const dx=trace.slice(151).map((q,i)=>Math.abs(q.sx-trace[i+150].sx));
 assert.ok(Math.abs(dx[0]-8.32)<.001);
 assert.ok(dx[5]>11.5&&dx[5]<11.6);
 assert.ok(dx.every(o=>o<=12));
 assert.ok(trace.every(q=>Math.abs(q.sy-h/2)<.001&&q.a===0));
 assert.deepEqual([car.x,car.y,heading],[x,y,Math.PI]);
});
