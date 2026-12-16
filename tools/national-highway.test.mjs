import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national,pixelsPerKm} from '../site/city2d-grid.js';
import {capitals} from '../site/city2d-cities.js';
import {seats} from '../site/city2d-nation-data.js';
import {project,streetPoint} from '../site/city2d-nation.js';
import {motorway,drive,routeEdges} from '../site/city2d-highway.js';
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
