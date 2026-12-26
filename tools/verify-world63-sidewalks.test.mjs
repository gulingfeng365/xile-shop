import test from 'node:test';
import assert from 'node:assert/strict';
import {localFootwaySpan,roadCenter,roadTreeClear,streetSurface} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';
import {coreX,coreY,localLane} from '../site/city2d-grid.js';

const base={x:0,y:0,dy:0,key:17};
const inBand=(at,span)=>span&&at>=span[0]&&at<=span[1];
const recording=()=>{
 const fills=[],state={},fn=()=>{};
 const context=new Proxy(state,{get(o,p){
  if(p==='fillRect'||p==='roundRect')return (x,y,w,h)=>fills.push({x,y,w,h,color:o.fillStyle});
  return o[p]??fn
 }});
 return {context,fills}
};
const foot=q=>q.color==='#ebd9b1'||q.color==='#c4ad83';

test('city pavement spans both sides of ordinary roads and tracks the real bend',()=>{
 const t={...base,dy:160,place:{bend:37,city:0}};
 const left=localFootwaySpan(t,'vertical',260,-1), right=localFootwaySpan(t,'vertical',260,1);
 assert.equal(left[1]-left[0],36);
 assert.equal(left[1],roadCenter(t,260)-localLane-3);
 assert.equal(right[0],roadCenter(t,260)+localLane+3);
 for(const a of [0,12,55,800,836,840])for(const d of [-1,1]){
  const span=localFootwaySpan(t,'horizontal',a,d);
  assert.ok(span);
  assert.equal(span[1]-span[0],36)
 }
 assert.equal(localFootwaySpan(t,'vertical',440,-1),null);
 assert.equal(localFootwaySpan(t,'horizontal',roadCenter(t,440),-1),null);
 const {context,fills}=recording();streetSurface(context,t);
 assert.ok(fills.filter(foot).some(q=>q.h===4&&q.w===36&&q.x===left[0]&&q.y===260));
 assert.ok(fills.filter(foot).some(q=>q.w===4&&q.h===36&&q.x===600&&q.y===localFootwaySpan(t,'horizontal',600,1)[0]));
});

test('crosswalk ends are connected by ordinary walkable ground; the route bypasses parking',()=>{
 const c={...base,x:coreX,y:coreY,key:0};
 const world={w:coreX+1600,top:0,h:coreY+1600,at:()=>c};
 assert.ok(inBand(162,localFootwaySpan(base,'horizontal',650,-1)));
 assert.ok(!inBand(280-86,localFootwaySpan(base,'horizontal',650,-1)));
 for(const [u,v] of [[313,163],[313,191],[313,207],[313,280],[313,344],[350,344],[350,356],[350,397],
                      [490,174],[490,206],[490,350],[490,385],[405,174],[435,174]]){
  assert.equal(blocker('street',coreX+u,coreY+v,world,true),undefined,JSON.stringify([u,v]));
 }
 assert.equal(roadTreeClear(base,90,191),false)
});

test('no extra city paving claims lakes, harbours, tram corridors or country approaches',()=>{
 for(const a of [{lake:true},{harbor:true},{rural:true},{avenue:{tram:true}}]){
  const t={...base,...a};
  for(const axis of ['horizontal','vertical'])for(const side of [-1,1])
   assert.equal(localFootwaySpan(t,axis,60,side),null)
 }
 assert.equal(localFootwaySpan({...base,dy:160,place:{canal:true}},'vertical',58,-1),null);
 assert.equal(localFootwaySpan({...base,dy:160,place:{city:1}},'vertical',705,-1),null);
 const {context,fills}=recording();streetSurface(context,{...base,rural:true});
 assert.equal(fills.some(foot),false);
 assert.equal(fills.some(q=>q.color==='#ceb98b'),true);
});

test('optional water and open-track envelopes suppress the new street paint',()=>{
 const {context,fills}=recording();
 const t={...base,water:[299,166,22,25],footwayRail:[(u,v)=>u<100||u>137||v>201]};
 streetSurface(context,t);
 const all=fills.filter(q=>foot(q)&&q.y<200);
 assert.ok(all.some(q=>q.x===48));
 assert.equal(all.some(q=>q.x===120),false);
 assert.equal(all.some(q=>q.x===300),false);
});
