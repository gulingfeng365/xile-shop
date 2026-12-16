import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national,pixelsPerKm} from '../site/city2d-grid.js';
import {capitals} from '../site/city2d-cities.js';
import {seats} from '../site/city2d-nation-data.js';
import {project,streetPoint} from '../site/city2d-nation.js';
import {approach,motorway,drive,routeEdges} from '../site/city2d-highway.js';
const test=national?run:run.skip;
test('all 3906 directed city pairs connect, samples agree in street and aerial frames',()=>{
 for(const {city:a,i,j} of capitals)for(const {city:b} of capitals){
  if(a===b)continue;
  const edges=routeEdges(a,b);
  assert.equal(edges[0].from,a);assert.equal(edges.at(-1).to,b);
  if(b!==(a+7)%63)continue;
  const q=motorway(i*840+300,j*720+200,b);
  assert.ok(q.length>0);
  for(let d=0;d<=q.length;d+=pixelsPerKm){
   const {x,y}=q.point(d),[u,v]=streetPoint(...project(x,y));
   assert.ok(Math.hypot(u-x,v-y)<1e-6)
  }
  const {x,y}=q.point(q.length),[u,v]=streetPoint(...seats[b].center);
  assert.ok(Math.hypot(u-x,v-y)<3);
  q.cruise=true;
  while(q.at<q.length)drive(q,1,false,0,false,false,660,410);
  assert.equal(q.at,q.length)
 }
});
test('exits require driving along the route, can be cancelled, and pull over before stopping',()=>{
 const {i,j}=capitals[0],q=motorway(i*840+300,j*720+200,17);
 q.speed=660;q.at=2000;
 approach(q,'exit');assert.equal(q.stopAt,pixelsPerKm);
 drive(q,.05,false,0,true,false,660,410);
 assert.equal(q.stopAt,undefined);
 for(const mode of ['shoulder','exit']){
  approach(q,mode);
  let ticks=0;
  while(q.at<q.stopAt&&ticks++<3000)drive(q,.05,false,0,false,false,660,410);
  assert.ok(ticks>20&&ticks<3000);assert.equal(q.at,q.stopAt);
  assert.equal(q.speed,0);assert.ok(q.side>234)
 }
});
test('lane hazard, disabled law, emergency stop and reboarding are distinct',async()=>{
 const {create,act}=await import('../development/society/model.mjs');
 const {i,j}=capitals[0],x=i*840+300,y=j*720+200;
 const q=motorway(x,y,17);
 const spot={room:'street',vehicle:1,...q.point(4500)};
 const a={type:'highway',op:'lane',x,y,to:17,at:4500,speed:660};
 const s=create(0),before=s.treasury;
 assert.throws(()=>act(s,'a',a,null,{...spot,x:x+80000}));
 assert.equal(act(s,'a',a,null,spot),-30);assert.equal(s.treasury,before+30);
 assert.equal(s.people.a.health,69);
 const board={type:'highway',op:'board'};
 assert.throws(()=>act(s,'a',board,null,spot));
 act(s,'a',board,null,{...spot,vehicle:0});
 assert.throws(()=>act(s,'a',board,null,{...spot,vehicle:0}));
 s.statutes={motorwayStop:{enabled:false}};
 assert.equal(act(s,'b',a,null,spot),0);assert.equal(s.people.b.health,69);
 assert.equal(act(s,'c',{...a,op:'shoulder',speed:0},null,spot),0);
 assert.equal(s.people.c.health,100);
 assert.equal(s.treasury,before+30)
});
