import test from 'node:test';
import assert from 'node:assert/strict';
import {impactNormal,knockbackPerson} from '../site/city2d-vehicle-impact.js';
const body={x:0,y:0,c:1,s:0,halfLength:30,halfWidth:12};
const person={x:0,y:12};
test('knockback cannot cross a narrow wall even when the endpoint is clear',()=>{
 const p=knockbackPerson(body,person,{speed:400,walkable:(x,y)=>y<17||y>19});
 assert.ok(p.y>=16&&p.y<17);
 assert.equal(p.x,0);
});
test('blocked push never reverses through a car or forces an unchecked eight-unit move',()=>{
 for(const walkable of [()=>false,(x,y)=>y<=person.y]){
  const p=knockbackPerson(body,person,{speed:200,walkable});
  assert.equal(p.x,person.x);
  assert.equal(p.y,person.y);
 }
});
test('vertical vehicle normals retain zero cosine and push radially outward',()=>{
 for(const s of [-1,1]){
  const v={...body,c:0,s};
  for(const dir of [-1,1]){
   const side=impactNormal(v,{x:dir*12,y:0});
   assert.equal(side.x,dir);
   assert.ok(side.y===0);
   const end=impactNormal(v,{x:0,y:dir*30});
   assert.equal(end.y,dir);
   assert.ok(end.x===0);
  }
 }
});
test('unobstructed pushes preserve the original length for every heading',()=>{
 for(let i=0;i<360;i++){
  const a=i*Math.PI/180,c=Math.cos(a),s=Math.sin(a),v={...body,c,s};
  const point={x:-s*12,y:c*12};
  const p=knockbackPerson(v,point,{speed:200});
  assert.ok(Math.abs(Math.hypot(p.x-point.x,p.y-point.y)-26)<1e-8);
 }
});
