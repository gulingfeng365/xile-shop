import test from 'node:test';
import assert from 'node:assert/strict';
import {stickGeometry,stickFromDelta} from '../site/city2d-map-hud.js';

test('不同半径摇杆从死区零速连续过渡，满幅保持方向，小于死区的隐藏摇杆不能移动',()=>{
 for(const size of [72,96,106,168]){
  const g=stickGeometry(size);
  const vector=d=>stickFromDelta(d*.6,d*.8,g);
  const speed=d=>Math.hypot(vector(d).x,vector(d).y);
  assert.equal(speed(g.deadzone-.01),0);
  assert.ok(speed(g.deadzone+.01)<.001);
  assert.ok(Math.abs(speed((g.maxTravel+g.deadzone)/2)-.5)<1e-8);
  for(const d of [g.maxTravel,2*g.maxTravel]){
   const point=vector(d);
   assert.ok(Math.abs(point.x-.6)<1e-8&&Math.abs(point.y-.8)<1e-8);
   assert.ok(Math.abs(Math.hypot(point.knobX,point.knobY)-g.visualTravel)<1e-8)
  }
 }
 assert.equal(stickFromDelta(30,0,stickGeometry(0)).x,0);
});

