import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {g102NearbyWindow,g102WindowApproaches,g102WindowCamera} from '../site/city2d-g102-cabin.js';
import {blocker} from '../site/city2d-geometry.js';
import {g102WindowFrame} from '../site/city2d-terminal.js';
import {atG102JourneyNeighbor,atG102RestSeat,transitCabinLocation} from '../site/city2d-rail-resume.js';
const a='喜乐西站',b='松泽湖站',line={mode:'高铁',name:'G102'};
const leg={line,from:a,to:b};
test('both G102 directions offer every real window from a reachable footwell',()=>{
 assert.equal(g102WindowApproaches.length,16);
 for(const order of [leg,{...leg,from:b,to:a}]){
  const room=transitCabinLocation('高铁','G102',order.from,order.to)+':1';
  for(const p of g102WindowApproaches){
   assert.equal(g102NearbyWindow(order,p.x,p.y),p);
   for(let x=Math.min(420,p.x);x<=Math.max(420,p.x);x++)
    assert.equal(blocker(room,x,p.y,{},true),undefined,[x,p.y].join());
  }
 }
 for(const [x,y] of [[420,402],[313,267],[466,402],[Infinity,399]]){
  assert.equal(g102NearbyWindow(leg,x,y),null);
 }
 assert.ok(atG102JourneyNeighbor(313,267));assert.ok(atG102RestSeat(466,402));
 assert.equal(g102NearbyWindow({...leg,line:{...line,name:'G103'}},256,94),null);
 assert.equal(g102NearbyWindow({...leg,line:{...line,mode:'普通铁路'}},256,94),null);
});
test('sides are perpendicular to live vehicle direction, opposite across the same world position',()=>{
 for(const axis of [0,.41,Math.PI,1.67*Math.PI,2*Math.PI]){
  const pose={x:1500,y:2500,axis};
  for(const side of [-1,1]){
   const eye=g102WindowCamera(pose,side);
   const ux=eye.x-pose.x,uy=eye.y-pose.y;
   assert.ok(Math.abs(Math.hypot(ux,uy)-480)<1e-7);
   assert.ok(Math.abs(ux*Math.cos(axis)+uy*Math.sin(axis))<1e-7);
   assert.ok(Math.abs(-ux*Math.sin(axis)+uy*Math.cos(axis)-side*480)<1e-7);
   assert.ok(Math.abs(ux*Math.sin(eye.angle)+uy*Math.cos(eye.angle)+480)<1e-7);
  }
 }
 assert.equal(g102WindowCamera({},1),null);
 assert.equal(g102WindowCamera({x:1,y:2,axis:0},0),null);
});
test('mobile and desktop scenery is clipped to a window with a visible cabin frame',()=>{
 for(const [w,h] of [[390,700],[1320,750]]){
  let depth=0,clipped=false,seen=0;
  const c={beginPath(){},roundRect(x,y,wall,height){assert.ok(wall>=0&&height>=0)},fill(){},
   save(){depth++},clip(){clipped=true},restore(){depth--;clipped=false}};
  g102WindowFrame(c,w,h,()=>{assert.equal(depth,1);assert.equal(clipped,true);seen++});
  assert.equal(depth,0);assert.equal(clipped,false);assert.equal(seen,1);
 }
});
test('window uses current real movement phase and has no character or ticket writes',async()=>{
 const main=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 const transit=await readFile(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 const open=main.slice(main.indexOf('leave.window=side=>'),main.indexOf(' leave.view=inside=>'));
 assert.match(open,/walkable\(x,y,true\)/);
 assert.doesNotMatch(open,/\bx\s*=|\by\s*=|position\(|compete\(|railLife\(/);
 assert.match(transit,/windowPose=restore\.windowSide\?\.\(\)\?trainPosition\(route\.alignment,leg\.from,railRatio,1,consist\.pitch\)/);
 assert.match(main,/scenery=trainLandscape\(t,ride,true\)/);
 assert.match(main,/if\(!fromWindow\)followTrain/);
});
