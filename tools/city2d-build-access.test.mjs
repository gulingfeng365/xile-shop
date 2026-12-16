import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,rect,walk} from '../site/city2d-build-model.js';
import {matchStops,homeStops} from '../site/city2d-build-access.js';
test('every template item has a distinct reachable point',()=>{
 for(const unit of ['home:1:101','home:1:102']){
  const plan=generate(unit),spots=homeStops(plan);
  assert.equal(spots.size,7);
  assert.equal(new Set([...spots.values()].map(String)).size,7);
  for(const [x,y] of spots.values())assert.ok(walk(plan,x,y))
 }
});
test('do not interact through walls, across cutouts or on a portal',()=>{
 const item={x:100,y:100,r:0,kind:'chair',id:'a'};
 const points=[[110,140],[80,110],[110,80],[140,110]];
 const obstacles=[rect(item),[100,121,20,8]];
 const match=matchStops([item],points,obstacles,[[80,110]],([x,y])=>y>=100);
 assert.deepEqual(match.get('a'),[140,110])
});
test('free a contested position for the chair with no other options',()=>{
 const items=[{x:100,y:100,r:0,kind:'chair',id:'a'},{x:140,y:100,r:0,kind:'chair',id:'b'}];
 const spots=matchStops(items,[[130,110],[80,110]],items.map(rect),[]);
 assert.deepEqual(spots.get('b'),[130,110]);
 assert.deepEqual(spots.get('a'),[80,110])
});
