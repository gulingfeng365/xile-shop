import assert from 'node:assert/strict';
import test from 'node:test';
import {rail,corridor,section} from '../site/city2d-corridors.js';
import {streetTop} from '../site/city2d-grid.js';
import {arterialEdgeLane} from './city2d-arterial-edge-lane.mjs';
import {arterialEdgeStep} from './city2d-arterial-edge-step.mjs';
assert.equal(process.env.CITY_NATIONAL,'1','Run with CITY_NATIONAL=1.');
const j=11596,tile=i=>({x:i*840,y:streetTop(j),avenue:corridor(i,j)});
const west=tile(9397),straight=tile(9398),east=tile(9468);
assert.deepEqual([west.avenue.edge,straight.avenue.edge,east.avenue.edge],[-1,0,1]);
function nominal(q,x,d,residual=0){
 const y=u=>{const {mid,mix}=section(q.avenue,u);return q.y+mid+d*(36+(rail.outer-36)*mix)};
 return {x:q.x+x,y:y(x)+residual,angle:(d===1?0:Math.PI)+Math.atan((y(x+2)-y(x-2))/4),
  route:'a'+j+'/17/1/'+d,axis:0,d,lane:1,offset:rail.outer}
}
function pair(q,d){
 // Deliberately not the two replay stamps or positions from the old diameter case.
 const n=q===east?[475,620]:[220,365];
 return (d>0?n:[...n].reverse()).map((x,i)=>nominal(q,x,d,i===0?-.375:.5))
}
function sampledLength(path,f){
 let sum=0,prev=path(0);
 for(let i=1;i<=512;i++){
  const next=path(i*f/512);
  sum+=Math.hypot(next.x-prev.x,next.y-prev.y);prev=next;
 }
 return sum
}
test('legacy endpoint chord budget oversteps at the real west taper; bounded replacement never does',()=>{
 const [a,b]=pair(west,1),at=arterialEdgeLane(west,a,b);
 // Geometry-only control: the legacy ratio uses two endpoints, not the arc.
 const budget=52,chord=Math.hypot(b.x-a.x,b.y-a.y);
 assert.ok(sampledLength(at,budget/chord)>budget+.1);
 const got=arterialEdgeStep(west,a,b,budget);
 assert.ok(got.fraction>0&&got.fraction<budget/chord);
 assert.ok(sampledLength(at,got.fraction)<=got.upperDistance+1e-7);
 assert.ok(got.upperDistance<=budget);
});
test('both authored ends, both directions, four budget sizes; arc and existing fraction cap',()=>{
 for(const q of [west,east])for(const d of [-1,1])for(const budget of [1,13,52,330]){
  const [a,b]=pair(q,d),at=arterialEdgeLane(q,a,b);
  const got=arterialEdgeStep(q,a,b,budget,.73);
  assert.ok(got&&got.fraction>0&&got.fraction<=.73);
  assert.ok((got.pose.x-a.x)*d>0);
  assert.deepEqual(got.pose,at(got.fraction));
  assert.ok(sampledLength(at,got.fraction)<=got.upperDistance+1e-7);
  assert.ok(got.upperDistance<=budget);
  if(budget===330)assert.equal(got.fraction,.73);
 }
});
test('paused or yaw-stopped is exact, no motion requested and surveyed straight fall back',()=>{
 const [a,b]=pair(west,-1);
 const stationary={x:a.x,y:a.y,angle:a.angle};
 assert.deepEqual(arterialEdgeStep(west,a,b,0),{fraction:0,pose:stationary,upperDistance:0});
 assert.deepEqual(arterialEdgeStep(west,a,b,52,0),{fraction:0,pose:stationary,upperDistance:0});
 assert.equal(arterialEdgeStep(west,a,a,52),null);
 assert.equal(arterialEdgeStep(straight,nominal(straight,580,-1),nominal(straight,430,-1),52),null);
 assert.equal(arterialEdgeStep(west,a,b,-1),null);
});
