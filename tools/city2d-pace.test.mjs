import {createRoadClearance,roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',kind:'car'});
for(const [route,pace] of [['h12/0/1',210],['a12/0/1/1',504],['v12/0/1',180]]){
 test('unobstructed motion and pedestrian yield '+route,()=>{
  const vertical=route.startsWith('v');
  const world={at:()=>({network:{tunnel:true}})},safe=createRoadClearance(),move=createAmbientMotion();
  const pose=d=>({route,axis:+vertical,angle:vertical?Math.PI/2:0,x:vertical?0:d,y:vertical?d:0,d:1,style:'sedan'});
  const foot={...footprint(pose(pace+230)),halfLength:9,halfWidth:9,kind:'pedestrian',roadPlace:'zebra'};
  function tick(i,solid=[]){
   const now=i*40;
   const [v]=move(safe([pose(pace*now/1000)],solid,now,footprint,null,world),now,{world,footprint,solid});
   assert.ok(v);
   return v
  }
  let v;
  for(let i=0;i<=25;i++)v=tick(i);
  assert.ok(Math.abs(v.x+v.y-pace)<.01,String(v.x+v.y));
  for(let i=26;i<100;i++){
   v=tick(i,[foot]);assert.ok(!stationaryRoadOverlap(footprint(v),foot));
   assert.ok(v.x+v.y<pace+230)
  }
  const stopped=v.x+v.y;
  v=tick(100);assert.ok(v.x+v.y-stopped<1);
  for(let i=101;i<130;i++)v=tick(i);
  assert.ok(v.x+v.y>stopped)
 })
}
