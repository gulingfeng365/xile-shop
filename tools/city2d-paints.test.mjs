import test from 'node:test';
import assert from 'node:assert/strict';
import {colors,paintNames,fleet,stockPaint,paintFor,streetCar} from '../site/city2d-fleet.js';
import {corridorFlow} from '../site/city2d-boulevard.js';
import {avenues} from '../site/city2d-corridors.js';

test('Paint IDs are stable across the original garage, extended models and traffic',()=>{
 assert.equal(colors.length,paintNames.length);
 assert.equal(new Set(colors).size,24);
 assert.equal(fleet.length,136);
 assert.equal(fleet[125][4],'v-flower');
 assert.deepEqual(fleet.slice(126).map(q=>q[4]),['v-fieldclinic','v-signal','v-shelter','v-fieldbus','v-armoredsuv','v-tacticalapc','v-armoredtruck','v-pt91twardy','v-leopard2pl','v-pl01']);
 const paints={};
 for(const [i,[,,,,style]] of fleet.entries()){
  assert.ok(colors[stockPaint(i)]);
  assert.equal(paintFor({paints},i),stockPaint(i));
  paints[style]=(i+3)%24
 }
 for(let i=0;i<fleet.length;i++)assert.equal(paintFor({paints},i),(i+3)%24);
 const samples=Array.from({length:2000},(_,i)=>streetCar(i-1000));
 assert.equal(new Set(samples.map(v=>v.color)).size,24);
 assert.equal(new Set(samples.map(v=>v.shape)).size,54)
});
test('Body and color remain continuous as vehicles enter a neighboring block',()=>{
 const hues=new Set();
 for(const road of avenues)for(let n=3;n<68;n++){
  const flow=(n,t)=>corridorFlow({x:n*840,y:0,avenue:{...road,n}},t);
  const next=[...flow(n+1,5001),...flow(n-1,5001)];
  for(const v of flow(n,4999)){
   const car=next.find(q=>Math.abs(q.x-v.x)<1&&q.y===v.y);
   assert.ok(car);
   assert.equal(v.shape,car.shape);assert.equal(v.color,car.color);hues.add(v.color)
  }
 }
 assert.equal(hues.size,24)
});
