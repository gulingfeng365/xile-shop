import test from 'node:test';
import assert from 'node:assert/strict';
import {roadVehicleContact as contact,stationaryRoadOverlap as overlap} from '../site/city2d-traffic.js';
const box=(x,y,a=0,halfLength=115,halfWidth=25,level='surface')=>
 ({x,y,c:Math.cos(a),s:Math.sin(a),halfLength,halfWidth,level});
const foot=(x,y)=>({...box(x,y,0,8.25,8.25),kind:'pedestrian'});
const at=t=>box(8*t,0,.03*t);
test('a turning bus corner touches a pedestrian between two clear endpoints',()=>{
 const p=foot(123.5,-33);
 assert.ok(!overlap(at(0),p)&&!overlap(at(1),p));
 assert.ok(overlap(at(.05),p));
 assert.equal(contact([p],at(0),at(1)),p);
 assert.equal(contact([p],at(1),at(0)),p)
});
test('the final heading must not be applied retroactively at the start of a turn',()=>{
 const p=foot(103,36.5);
 for(let i=0;i<=1000;i++)assert.equal(overlap(at(i/1000),p),false);
 assert.equal(contact([p],at(0),at(1)),null);
 assert.equal(contact([p],at(1),at(0)),null)
});
test('straight sweeps, ramp separation, retreat from overlap and parked vehicles',()=>{
 const p=foot(140,0);
 assert.equal(contact([p],at(0),box(400,0)),p);
 assert.equal(contact([{...p,level:'underpass'}],at(0),box(400,0,.06)),null);
 assert.equal(contact([{...p,selfParked:true}],at(0),box(400,0,.06),{ignoreSelfParked:true}),null);
 assert.equal(contact([p],box(20,0),at(0)),null)
});
test('rotated and mirrored turns retain contacts without inventing blockers',()=>{
 for(const sign of [-1,1])for(let i=0;i<32;i++){
  const a=i*Math.PI/16,c=Math.cos(a),s=Math.sin(a);
  const pose=(x,y,yaw,l,w)=>box(7948000+x*c-sign*y*s,8330000+x*s+sign*y*c,a+sign*yaw,l,w);
  const from=pose(0,0,0),to=pose(8,0,.03);
  const hit=pose(123.5,-33,0,8.25,8.25),clear=pose(103,36.5,0,8.25,8.25);
  assert.equal(contact([clear,hit],from,to),hit);
  assert.equal(contact([clear],from,to),null)
 }
});
test('pure pivot and headings straddling the angle wrap',()=>{
 const from=box(0,0,-Math.PI/4),to=box(0,0,Math.PI/4),near=foot(107,0);
 assert.ok(!overlap(from,near)&&!overlap(to,near));
 assert.equal(contact([near],from,to),near);
 assert.equal(contact([foot(0,95)],box(0,0,Math.PI-.03),box(0,0,-Math.PI+.03)),null)
});
test('deterministic swept contacts include every sampled overlap on a previously clear road',()=>{
 let seed=734;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 let checked=0;
 for(let i=0;i<1200;i++){
  const l=20+random()*118,w=12+random()*16,dx=70*random()-35,dy=40*random()-20,turn=(random()-.5)*.7;
  const pose=t=>box(dx*t,dy*t,turn*t,l,w);
  const p=box(l+60*random()-30,(random()-.5)*140,random()*Math.PI,8+random()*10,8+random()*10);
  if(overlap(pose(0),p))continue;
  for(let k=1;k<=128;k++){
   if(!overlap(pose(k/128),p))continue;
   assert.equal(contact([p],pose(0),pose(1)),p,'case '+i);checked++;break
  }
 }
 assert.ok(checked>80)
});
