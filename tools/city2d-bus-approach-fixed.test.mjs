import assert from 'node:assert/strict';
import {test} from 'node:test';
import {coreX,coreY} from '../site/city2d-grid.js';
import {coreStops,streetStops} from '../site/city2d-geometry.js';
import {resolveFixedBusApproachDestination} from '../site/city2d-bus-approach-fixed.js';

const bind=(options={})=>({readTile:(x,y)=>{
 assert.deepEqual([x,y],[coreX,coreY]);return {stops:{...streetStops}};
},walkable:()=>true,allowExterior:()=>true,...options});
test('bank and school rebind by exact door ID after fresh core tile lookup, independent of search and visible neighborhood',()=>{
 for(const [plotId,buildingId,name] of [['bank',61002,'原耽银行'],['school',61001,'银杏中学']]){
  const id='door:'+plotId;
  const first=resolveFixedBusApproachDestination(id,bind({allowExterior:identity=>{
   assert.deepEqual(identity,{plotId,buildingId});return true;
  }}));
  const cold=resolveFixedBusApproachDestination(id,bind());
  assert.deepEqual(first,cold);
  assert.deepEqual(cold,{id,name,point:[coreX+coreStops[plotId][0],coreY+coreStops[plotId][1]]});
  assert.notEqual(first.point,cold.point);
 }
});
test('hand-entered name, same-prefix generated door, map mark, home and runtime stop never call geometry',()=>{
 for(const id of ['原耽银行','door:bank-copy','door:plot-ginkgo-124','map-ground','map-marker','area:9403:11617','home:registered','bus:银杏路','__proto__']){
  assert.equal(resolveFixedBusApproachDestination(id,bind({readTile:()=>{throw Error('not a pilot ID')}})),null);
 }
});
test('no current exterior permission, no walkable or matching fixed frontage means no destination',()=>{
 const [x,y]=streetStops.bank;
 for(const options of [
  {allowExterior:()=>false},{allowExterior:undefined},{walkable:()=>false},
  {readTile:()=>null},{readTile:()=>({stops:{}})},
  {readTile:()=>({stops:Object.create({bank:streetStops.bank})})},
  {readTile:()=>({stops:{bank:[x+1,y,'原耽银行']}})},
  {readTile:()=>({stops:{bank:[x,NaN,'原耽银行']}})}
 ])assert.equal(resolveFixedBusApproachDestination('door:bank',bind(options)),null);
});
