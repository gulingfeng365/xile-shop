import test from 'node:test';
import assert from 'node:assert/strict';
import {FootInput,Prediction,RemoteTracks} from '../src/interpolation.mjs';
const p={alias:'p',x:0,y:0,vx:1,vy:0,room:'street',vehicle:false};
const right={dx:1,dy:0,run:false},left={...right,dx:-1};
const linear=(q,i,ms)=>({x:q.x+ms*i.dx/10,y:q.y+ms*i.dy/10});
test('idle does not poll, start, turn and stop take priority and release clears the held input',()=>{
 const frames=[],f=new FootInput((q,t)=>frames.push({...q,t}));
 f.sample(0,0,false,0);f.sample(1,0,false,1);f.sample(1,0,false,80);f.sample(1,0,false,116);
 f.sample(-1,0,false,119);f.cancel(120);f.cancel(1000);
 assert.deepEqual(frames.map(v=>v.t),[1,116,119,120]);assert.equal(frames.at(-1).dx,0);
 f.reset();f.sample(1,1,true,2000);assert.ok(Math.abs(Math.hypot(frames.at(-1).dx,frames.at(-1).dy)-1)<1e-7);
});
test('rewind to confirmed position, replay pending direction, ignore stale ack, clear on room/discontinuity',()=>{
 const f=new Prediction(linear,{maxPending:2});
 f.confirm(p,0,0);assert.ok(f.input(1,right,0));assert.ok(f.input(2,left,70));
 assert.equal(f.input(3,right,80),false);assert.equal(f.point(100).x,4);
 assert.ok(f.confirm({...p,x:4},1,50));
 assert.equal(f.pending.length,1);assert.equal(f.point(100).x,3);
 assert.equal(f.confirm(p,0,80),false);
 f.confirm({...p,x:500},2,110);assert.equal(f.point(120).x,500);
 f.input(3,right,120);f.confirm({...p,x:450,room:'hall:1'},2,130);
 assert.equal(f.pending.length,0);assert.equal(f.point(150).x,450);
 f.reset();assert.equal(f.point(130),null);
});
test('interpolate, cap extrapolation, stop, change floor, remove, bounded samples',()=>{
 const t=new RemoteTracks({delay:110,ahead:60,depth:3});
 const add=(at,x,patch={})=>t.update({at,type:'delta',remove:[],up:[{...p,x,...patch}]});
 add(0,0);add(100,10);assert.equal(t.point(p,160).x,5);
 assert.equal(t.point(p,500).x,16);
 add(200,20,{vx:0});assert.equal(t.point(p,400).x,20);
 add(300,22);assert.equal(t.tracks.get('p').length,3);
 add(400,800);assert.equal(t.point(p,405).x,800);
 add(300,3);assert.equal(t.point(p,450).x,800);
 t.update({type:'full',up:[p],remove:[],at:500});assert.equal(t.point(p,501).x,0);
 t.update({type:'delta',up:[],remove:['p'],at:510});assert.equal(t.tracks.size,0);
});

test('a fresh key after verified idle predicts one quantum immediately without projecting a suspension',()=>{
 const model=new Prediction(linear);
 const quiet={...p,vx:0};
 model.confirm(quiet,0,0);
 assert.equal(model.point(8000).x,0);
 assert.ok(model.input(1,right,8000));
 assert.equal(model.point(8010).x,1);
 assert.equal(model.point(8100).x,10);
 assert.equal(model.at,0);assert.equal(model.pose.x,0);
 assert.equal(model.point(8600).x,0);
 assert.ok(model.confirm({...p,x:2},1,8020));
 assert.ok(model.input(2,left,10000));
 assert.equal(model.point(10020).x,2,'stale moving base cannot advance');
 assert.ok(model.confirm({...quiet,x:3},2,10020));
 assert.ok(model.input(3,{...right,dx:0},10025));
 assert.ok(model.confirm({...quiet,x:3},3,10025));
 assert.ok(model.input(4,left,40000));
 assert.equal(model.point(40010).x,2);
});
