import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blockCoords} from '../../site/city2d-grid.js';
import {followLane} from '../../site/city2d-streets.js';
import {models} from '../../site/city2d-vehicles.js';
import {clearDriveHull,driveSurface,sweptDriveGround} from '../../site/city2d-drive-ground.js';
import {laneStepWithinDistance,streetMotion} from '../../site/city2d-steering.js';
const F=JSON.parse(readFileSync(new URL('./r838-lane-distance-case.json',import.meta.url),'utf8'));
const world=expand(region(simulate(0)),0,()=>{});
const tileFor=key=>{const {i,j}=blockCoords(key);const tile=world.at(i*width,originY(j));assert.equal(tile.key,key);return tile};
const limit=(tile,u,v,dx,dy)=>laneStepWithinDistance(dx,dy,(a,b)=>followLane(tile,u,v,a,b));
const clear=(tile,u,v,dx,dy,heading)=>sweptDriveGround({x:tile.x+u,y:tile.y+v,heading},{x:tile.x+u+dx,y:tile.y+v+dy,heading},(x,y,a)=>clearDriveHull(world,models.sedan,x,y,a));
test('real R838 vertical four-lane taper: old step travelled 12.44 percent farther, new spends the same real distance budget and same lane trajectory',()=>{
 const tile=tileFor(241448276);
 assert.ok(tile.fourLane&&tile.streetSection);
 for(const u of [339.4857298347911,500.5142701652089]){
  const v=614,angle=Math.PI/2;
  assert.equal(driveSurface(tile,tile.x+u,tile.y+v),'paved');
  const old=followLane(tile,u,v,0,4);
  assert.ok(Math.hypot(...old)>4.49);
  assert.ok(clear(tile,u,v,...old,angle));
  let count=0;
  const n=laneStepWithinDistance(0,4,(a,b)=>{count++;return followLane(tile,u,v,a,b)});
  assert.ok(Math.hypot(...n)>3.998&&Math.hypot(...n)<=4.000000001);
  assert.ok(clear(tile,u,v,...n,angle));
  assert.ok(count<=6);
  const same=followLane(tile,u,v,0,n[1]);
  assert.ok(Math.hypot(n[0]-same[0],n[1]-same[1])<1e-8,'resample lane, do not blindly normalize old chord');
  console.log(JSON.stringify({key:tile.key,side:u<420?'west':'east',old:Math.hypot(...old),new:Math.hypot(...n),sameLane:true,sweptClear:true,samples:count}));
 }
});
test('native existing integrator distance remains bounded over repeated actual taper steps; original straight east/west and north/south unchanged',()=>{
 const tile=tileFor(241448276),u0=339.4857298347911,v0=614;
 let u=u0,v=v0,remaining=0,travelled=0,count=0,speed=240;
 for(let frame=0;frame<5;frame++){
  const motion=streetMotion(speed,.02,{strength:1,brake:false,target:null},false,650,160,Math.PI/2);
  speed=motion.speed;remaining+=motion.distance;
  for(let left=motion.distance;left>0;left-=4){
   const len=Math.min(left,4),s=limit(tile,u,v,0,len);
   assert.ok(Math.hypot(...s)<=len+1e-9);
   if(!clear(tile,u,v,...s,Math.PI/2))break;
   u+=s[0];v+=s[1];travelled+=Math.hypot(...s);count++;
  }
 }
 assert.ok(count>=5);assert.ok(travelled<=remaining+1e-7);
 for(const [u,v,dx,dy]of [[420,440,4,0],[420,440,-4,0],[420,440,0,4],[420,440,0,-4]]){
  let calls=0;const n=laneStepWithinDistance(dx,dy,(a,b)=>{calls++;return followLane(tile,u,v,a,b)});
  assert.equal(Math.hypot(...n),4);assert.equal(calls,1)
 }
 assert.deepEqual(laneStepWithinDistance(3,0,()=>[NaN,NaN]),[3,0]);
 console.log(JSON.stringify({steps:count,budget:remaining,actualArc:travelled,allStraightAxes4:true}));
});
test('actual candidate city slot uses lane budget only on paved owner steering; sidewalk/green/water paths and fixture old lane logic untouched',()=>{
 const run=new Function('world63OwnerPlay','driveSurface','road','x','y','stepX','stepY','followLane','laneStepWithinDistance',
 F.newCitySlot+'\nreturn [dx,dy];');
 const road={x:0,y:0};let calls=0;
 const sampler=(_r,u,v,a,b)=>{calls++;return [a,b+2]};
 for(const surface of ['sidewalk','green',null]){
  calls=0;assert.deepEqual(run(true,()=>surface,road,30,40,4,0,sampler,laneStepWithinDistance),[4,0]);assert.equal(calls,0);
 }
 calls=0;assert.deepEqual(run(false,()=>null,road,30,40,4,0,sampler,laneStepWithinDistance),[4,2]);assert.equal(calls,1);
});

