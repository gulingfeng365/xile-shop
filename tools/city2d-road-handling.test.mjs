import test from 'node:test';
import assert from 'node:assert/strict';
import {streetInput,steerStreet,streetMotion} from '../site/city2d-steering.js';
import {fleet} from '../site/city2d-fleet.js';
import {roadMotion} from '../site/city2d-highway.js';
const rates=[8,15,25,30,60,120];
const input=(...codes)=>streetInput(new Set(codes),0,0);
const pose=(a,v=220,reverse=false)=>steerStreet(a,.1,0,v,6,reverse,0,0);
test('W follows the chassis and opposing wheel commands cancel',()=>{
 const w=streetInput(new Set(['KeyW']),0,-1);
 assert.equal(w.target,null);
 assert.equal(w.strength,1);
 assert.equal(pose(input('KeyA','KeyD')).heading,0);
 assert.ok(pose(input('KeyW','KeyD')).heading>0);
 assert.ok(pose(input('KeyW','KeyA')).heading<0);
 assert.equal(pose(input('KeyD'),0).heading,0);
 assert.equal(input('KeyD').strength,0)
});
test('reverse yaw and speed-sensitive steering',()=>{
 for(const key of ['KeyD','KeyA']){
  const a=input(key);
  assert.equal(pose(a).heading,-pose(a,220,true).heading);
  assert.ok(Math.abs(pose(a,150).heading)>Math.abs(pose(a,660).heading)*2)
 }
});
test('sustained turn has the same integral at every frame rate',()=>{
 const a=input('KeyW','KeyD');
 const ref=steerStreet(a,.5,0,430,6,false,0,0);
 for(const fps of rates){
  let r={heading:0,yawRate:0,wheelTurn:0};
  for(let k=0;k<fps;k++)r=steerStreet(a,.5/fps,r.heading,430,6,false,r.yawRate,r.wheelTurn);
  for(const field of Object.keys(ref))assert.ok(Math.abs(ref[field]-r[field])<1e-6)
 }
});
test('arrows and touch take shortest turn across seam without overshooting',()=>{
 const a=streetInput(new Set(),-1,-.02);
 for(const fps of rates){
  let heading=Math.PI-.15,yaw=0;
  for(let k=0;k<fps*2;k++){
   const p=steerStreet(a,1/fps,heading,200,6,false,yaw,0);
   assert.ok(Math.cos(p.heading-a.target)>=Math.cos(heading-a.target)-1e-8);
   heading=p.heading;yaw=p.yawRate
  }
  assert.ok(Math.abs(heading-a.target)<.001)
 }
});
test('partial stick travel lowers acceleration and cruise with no snap when released',()=>{
 for(const [,limit,accel] of fleet){
  const light=streetInput(new Set(),.25,0),full=input('KeyW');
  const apply=(v,t,i)=>streetMotion(v,t,i,false,limit,accel,0);
  assert.ok(apply(0,.2,light).speed<apply(0,.2,full).speed);
  assert.ok(apply(0,30,light).speed<limit*.2);
  assert.ok(apply(limit,.05,light).speed>=limit-8);
  assert.deepEqual(apply(0,1,full),roadMotion(0,1,true,false,limit,accel))
 }
});
test('a tight touch corner bleeds speed before reaching the requested heading',()=>{
 const a=streetInput(new Set(),0,-1);
 const move=heading=>streetMotion(480,.1,a,false,660,410,heading);
 assert.ok(move(0).speed<480);
 assert.ok(move(a.target).speed>480)
});
test('S, Space and touch brake override throttle, no instant stop',()=>{
 for(const [key,pedal] of [['KeyS',false],['Space',false],['KeyW',true]]){
  const command=input('KeyW',key);
  for(const fps of rates){
   let v=610,d=0;
   for(let i=0;i<fps*3;i++){
    const m=streetMotion(v,1/fps,command,pedal,660,410,0);
    if(i===0)assert.ok(m.speed>0&&m.speed<v);
    d+=m.distance;v=m.speed
   }
   assert.ok(Math.abs(d-610**2/680)<1e-5);
   assert.equal(v,0)
  }
 }
});
