import test from 'node:test';
import assert from 'node:assert/strict';
import {parkTurnStep} from '../site/city2d-ambient-motion.js';
import {coreI,coreJ,national} from '../site/city2d-grid.js';
for(const axis of [0,1])for(const d of [-1,1])test('park turn stays on right, axis '+axis+' direction '+d,()=>{
 const turn={axis,d,x:100,y:200},rx=axis?-d:0,ry=axis?0:d,fx=ry,fy=-rx;
 let car={x:100-fx*120+rx*36,y:200-fy*120+ry*36,angle:Math.atan2(fy,fx),axis};
 for(let k=0;k<80&&car.axis===axis;k++){
  const next=parkTurnStep(turn,car,1/60);
  assert.ok(Math.hypot(next.x-car.x,next.y-car.y)<=2.67);
  assert.ok((next.x-car.x)*Math.cos(car.angle)+(next.y-car.y)*Math.sin(car.angle)>0);
  car=next
 }
 assert.equal(car.axis,1-axis);
 assert.equal(car.d,axis?-d:d);
 assert.ok(Math.abs(car.x-(100+120*rx-36*fx))<1e-6);
 assert.ok(Math.abs(car.y-(200+120*ry-36*fy))<1e-6)
});
test('university stop by park keeps flowing at eight frames per second',{skip:!national},async()=>{
 const {run}=await import('./city2d-road-junction.mjs');
 const r=run(coreI+1,coreJ,8,100,1800000000960,135);
 assert.ok(r.exit>=40&&r.maxWait<30,JSON.stringify(r));
 for(const k of ['red','busRed','insideSpawn','lost','stall'])assert.equal(r[k],0,JSON.stringify(r))
});
