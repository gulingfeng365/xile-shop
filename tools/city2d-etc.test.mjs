import {motorway,expressLinks,verifiedRoadMouth,drive,roadAccount,passGate,roadMotion,paintRoad} from '../site/city2d-highway.js';
import {region,simulate,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';
import {avenues} from '../site/city2d-corridors.js';
import {fleet} from '../site/city2d-fleet.js';
import {seats} from '../site/city2d-nation-data.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const national={skip:process.env.CITY_NATIONAL!=='1'};
test('access to express roads',national,()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const canEnter=p=>driveSurface(w.at(p.x,p.y),p.x,p.y)==='paved'&&clearDriveHull(w,models.sedan,p.x,p.y,p.heading);
 const links=expressLinks();assert.equal(links.length,22);
 for(const l of links)for(const [a,b] of [[l.from,l.to],[l.to,l.from]]){
  const q=motorway(...seats[a].center.map(x=>x*24000),b,{surveyOnly:true,expressId:l.id});
  assert.equal(q.gates.length,1);
  const m=verifiedRoadMouth(q,{x:0,y:0,heading:0},()=>true,{canEnter});
  assert.ok(m.target,l.id)
  assert.equal(verifiedRoadMouth(q,m.target,()=>true,{canEnter}).state,'ready');
  assert.ok(m.at<q.gates[0].at);
 }
 const urban=avenues.filter(a=>!a.tram);assert.equal(urban.length,63);
 for(const r of urban)for(const n of [0,71]){
  const x=(r.left+n)*840+420,y=originY(r.j)+404;
  assert.ok(w.at(x,y).avenue&&canEnter({x,y,heading:0}),r.road)
 }
});
test('real seconds, exact acceleration, cruise and brake across frame rates',national,()=>{
 for(const [,top,a] of fleet){
  const runs=[25,30,60,120].map(fps=>{
   let v=0,d=0;
   for(let i=0;i<fps*18;i++){
    const m=roadMotion(v,1/fps,i<fps*12,i>=fps*12,top,a);
    d+=m.distance;v=m.speed
   }
   assert.equal(v,0);
   return d
  });
  assert.ok(Math.max(...runs)-Math.min(...runs)<.001)
 }
 assert.ok(Math.abs(roadMotion(660,3600/99,true,false,660,410).distance-24000)<1e-7)
});
test('manual and ETC stops, low credit, duplicate and reverse',national,()=>{
 const mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
 for(const etc of [true,false])for(const fps of [25,60,120]){
  const q=motorway(...seats[0].center.map(x=>x*24000),17,{surveyOnly:true});
  const a=roadAccount(storage,String(etc)+fps);
  a.enable(etc);
  q.etc=etc;q.issue=a.issue;
  const g=q.gates[0],tick=reverse=>drive(q,1/fps,true,0,false,reverse,660,410);
  for(let i=0;i<fps*16&&!q.waitingGate&&!g.paid;i++)tick(false);
  assert.equal(q.at,g.at);
  if(etc)assert.ok(g.paid&&q.speed>0&&q.speed<=134);
  else{
   assert.equal(q.speed,0);assert.equal(q.waitingGate,g);
   assert.ok(passGate(q,g,'人工'))
  }
  assert.ok(!passGate(q,g,'人工'));
  q.speed=0;tick(true);assert.ok(q.at<g.at);
  for(let i=0;i<fps;i++)tick(false);
  assert.ok(q.at>g.at);assert.equal(a.read().balance,98);assert.equal(a.read().log.length,1);
  assert.ok(!a.issue({...g,fee:102},'人工'));
  assert.equal(a.read().balance,98)
 }
});
test('each direction has a visible gate, manual stop and automatic passage',national,()=>{
 for(const l of expressLinks())for(const [a,b] of [[l.from,l.to],[l.to,l.from]]){
  const q=motorway(...seats[a].center.map(x=>x*24000),b,{surveyOnly:true,expressId:l.id});
  const labels=[];
  const ctx=new Proxy({orbit:0,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),fillText:t=>labels.push(t)},{get:(t,k)=>t[k]??(()=>{})});
  const g=q.gates[0];q.at=g.at-150;
  paintRoad(ctx,q,900,640,1,0,1000,{style:'sedan',color:'#888888'},()=>({}));
  assert.ok(labels.some(s=>s.includes('收费站')));
  q.issue=()=>true;
  for(let j=0;j<160;j++)drive(q,.04,true,0,false,false,660,410);
  assert.equal(q.at,g.at);assert.ok(q.waitingGate);assert.equal(q.speed,0);
  q.at=g.at-150;q.etc=true;
  for(let j=0;j<160;j++)drive(q,.04,true,0,false,false,660,410);
  assert.ok(q.at>g.at&&g.paid)
 }
});

import {readFileSync} from 'node:fs';
test('practice uses real roads and a fresh isolated balance',national,()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const run=Function('motorway','seats','driveRoad','passGate','roadAccount',src.slice(src.indexOf('function tollExercise('),src.indexOf('function openTollPractice('))+';return tollExercise')(motorway,seats,drive,passGate,roadAccount);
 for(const l of expressLinks())for(const etc of [true,false]){
  const r=run(l,etc);
  assert.equal(r.account.read().balance,100);
  for(let i=0;i<500;i++)r.step(.025);
  if(!etc)assert.ok(r.pay());
  assert.ok(r.gate.paid);
  assert.equal(r.account.read().balance,98);
  assert.equal(r.pay(),false);
 }
});

test('failed ETC waits for explicit manual payment or a new approach',national,()=>{
 for(const fps of [25,60,120])for(const retry of [false,true]){
  const q=motorway(...seats[0].center.map(x=>x*24000),17,{surveyOnly:true});
  const g=q.gates[0],calls=[];
  q.at=g.at-1;q.speed=100;q.etc=true;
  q.issue=(_,method)=>calls.push(method)>1;
  const tick=back=>drive(q,1/fps,true,0,false,back,660,410);
  for(let i=0;i<fps;i++)tick(false);
  assert.deepEqual(calls,['ETC']);
  assert.equal(q.waitingGate,g);assert.equal(q.speed,0);
  drive(q,1/fps,false,0,false,true,660,410);tick(false);
  assert.deepEqual(calls,['ETC']);
  if(retry){
   for(let i=0;i<fps;i++)tick(true);
   assert.ok(q.at<g.at);
   for(let i=0;i<fps*2;i++)tick(false);
  }else assert.ok(passGate(q,g,'人工'));
  tick(false);
  assert.deepEqual(calls,['ETC',retry?'ETC':'人工']);
  assert.ok(g.paid&&!q.waitingGate&&q.at>g.at)
 }
});
