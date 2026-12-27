import {placeBlock} from '../site/city2d-grid.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {stations} from '../site/city2d-corridors.js';
import {layouts} from '../site/city2d-jobs.js';
import {villages} from '../site/city2d-atlas.js';
import {blocker} from '../site/city2d-geometry.js';
import {passers,visitor} from '../site/city2d-footfall.js';
import {locate,delayAt,second} from '../site/city2d-routine.js';
const map=expand(region(simulate(0)),0,()=>{});
const at=(i,j)=>map.at(width*i,originY(j));
function visitors(t,now,notes={}){
 const list=[];
 passers(t,now,notes,delayAt,list);return list
}
test('Three business centers and every tram station have larger crowds than villages and night shifts',()=>{
 const peak=72*second,late=18*3600000;
 const small=Math.max(...villages.map(({i,j})=>visitors(at(i,j),peak).length));
 for(const [i,j] of [...layouts.flat(),...stations.map(({i,j})=>[i,j])]){
  const tile=at(i,j),crowd=visitors(tile,peak);
  assert.ok(crowd.length>=20&&crowd.length>small,[i,j,crowd.length,small].join());
  assert.ok(visitors(tile,late).length<=crowd.length/2);
  assert.equal(new Set(crowd.map(p=>p.id)).size,crowd.length);
  for(const q of crowd)assert.deepEqual(locate(map,visitor(q.id),peak,[]),q)
 }
});
test('Visitor paths stay off buildings and out of road lanes, with continuous turns',()=>{
 let n=0,min=Infinity;
 for(const [i,j] of [[0,0],...layouts.flat(),...stations.map(({i,j})=>[i,j])]){
  const tile=at(i,j);
  let prior;
  for(let t=72;t<96;t+=.25){
   const crowd=visitors(tile,t*second);
   for(const [k,p] of crowd.entries()){
    const u=p.x-tile.x,v=p.y-tile.y;
    assert.ok(!blocker(p.room,p.x,p.y,map,true),[p.id,u,v].join());
    assert.ok(Math.abs(v-(tile.avenue?399:tile.dy+280))>(tile.avenue?180:45),[p.id,u,v].join());
    if(prior)assert.ok(Math.hypot(p.x-prior[k].x,p.y-prior[k].y)<12,p.id);
    for(let z=0;z<k;z++)min=Math.min(min,Math.hypot(p.x-crowd[z].x,p.y-crowd[z].y));
    n++
   }
   prior=crowd
  }
 }
 console.log('Position samples',n,'minimum spacing',min.toFixed(1));
 assert.ok(min>10)
});
test('A conversation freezes a visitor for everyone and catches up without permanent rows',()=>{
 const t=at(...placeBlock(0,64,3)),now=72*second,p=visitors(t,now)[3];
 const notes={[p.id]:{delay:6*second,until:now+6*second,end:now+30*second,label:'驻足聊天'}};
 const paused=visitors(t,now+4*second,notes).find(a=>a.id===p.id);
 assert.equal(paused.activity,'驻足聊天');
 assert.equal(paused.x,p.x);
 assert.equal(paused.y,p.y);
 assert.equal(paused.step,0);
 assert.deepEqual(visitors(t,now+31*second,notes),visitors(t,now+31*second));
});

test('Same-strip visitors walk an errand, dwell and return once without overlapping over a full day',()=>{
 const cities=[layouts[1][0],layouts[2][0]];
 const tiles=[...cities,...stations.slice(1,3).map(({i,j})=>[i,j])].map(([i,j])=>at(i,j));
 let running=0,min=Infinity;
 for(const tile of tiles){
  const active=new Set(),phases=new Map();
  let pause;
  for(let t=0;t<1728;t+=.25){
   const time=t*second;
   // At a real walking frame, inject the normal social pause maximum.
   // Arrival reservations must not let another guest run into that guest.
   let crowd=visitors(tile,time,pause??{});
   if(!pause&&crowd.some(p=>p.remaining>0&&p.step)){
    const p=crowd.find(p=>p.remaining>0&&p.step);
    pause={[p.id]:{delay:45*second,until:time+45*second,end:time+225*second,label:'驻足聊天'}};
    crowd=visitors(tile,time,pause);
   }
   for(let i=0;i<crowd.length;i++){
    const p=crowd[i],prior=phases.get(p.id)??[];
    if(prior.at(-1)!==p.destination)prior.push(p.destination);
    phases.set(p.id,prior);
    if(p.step) {running++;active.add(p.id);}
    assert.ok(!blocker('street',p.x,p.y,map,true),p.id);
    for(let j=0;j<i;j++)min=Math.min(min,Math.hypot(p.x-crowd[j].x,p.y-crowd[j].y));
   }
  }
  assert.ok(active.size>10,'street crowd really moves, not a static overlay');
  assert.ok([...phases.values()].some(p=>p.length===3&&p[0]===p[2]&&p[0]!==p[1]),'completed a round trip');
  assert.ok([...phases.values()].every(p=>p.length<=3),'at most one normal round trip a day');
 }
 console.log('Full-day walking frames',running,'minimum spacing',min.toFixed(2));
 assert.ok(min>10);
});
