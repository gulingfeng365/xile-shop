import test from 'node:test';
import assert from 'node:assert/strict';
import {screenBearing} from '../site/city2d-waypoint.js';
import {camera,streetBearing} from '../site/city2d-orbit.js';
import {pickupDoorPoint,vehicleDoor} from '../site/city2d-drive-ground.js';

test('north-up, rotated canvas and eye-level directions match the actual world-to-screen basis',()=>{
 const arrow=(x,y,yaw=0)=>screenBearing(x,y,{yaw}).arrow;
 assert.deepEqual([arrow(1,0),arrow(0,1),arrow(-1,0),arrow(0,-1)],['→','↓','←','↑']);
 assert.equal(arrow(1,0,Math.PI/2),'↓');
 assert.equal(arrow(0,-1,Math.PI/2),'→');
 assert.equal(arrow(1,1,Math.PI*2),'↘');
 assert.equal(arrow(1,.5,Math.PI*2),'→'); // perspective-compressed ground
 assert.equal(screenBearing(9,0,{heading:0}).arrow,'↑');
 assert.equal(screenBearing(0,9,{heading:0}).arrow,'→');
 const all=Array.from('→↘↓↙←↖↑↗'), deltas=[[10,0],[10,10],[0,10],[-10,10],[-10,0],[-10,-10],[0,-10],[10,-10]];
 for(let step=0;step<16;step++){
  const yaw=streetBearing(step), c=camera(yaw,200,100,640,480,2,0,0,!step);
  for(let i=0;i<all.length;i++){
   const pos=c.point(c.sx+deltas[i][0],c.sy+deltas[i][1]);
   assert.equal(screenBearing(pos[0]-200,pos[1]-100,{yaw}).arrow,all[i]);
  }
 }
});
test('pickup guides to the nearest real walkable side door; never the vehicle center',()=>{
 const parked={x:100,y:100,heading:0};
 const all={halfWidth:21,walkable:()=>true,clear:()=>true};
 const north=pickupDoorPoint(parked,100,0,all);
 assert.deepEqual(north,{x:100,y:65,side:-1});
 assert.deepEqual(vehicleDoor(parked,north.x,north.y,all),parked);
 const south=pickupDoorPoint(parked,100,0,{...all,walkable:(x,y)=>y>=100});
 assert.deepEqual(south,{x:100,y:135,side:1});
 assert.equal(pickupDoorPoint(parked,100,0,{...all,clear:()=>false}),null);
});
test('a rotated vehicle uses its real heading and avoids a broad collision hull',()=>{
 const parked={x:100,y:100,heading:-Math.PI/2};
 const info={halfWidth:41,walkable:()=>true,clear:()=>true};
 const door=pickupDoorPoint(parked,220,100,info);
 assert.equal(door.x,150);
 assert.equal(door.side,1);
 assert.ok(vehicleDoor(parked,door.x,door.y,info));
 assert.equal(vehicleDoor(parked,220,100,info),null);
});
