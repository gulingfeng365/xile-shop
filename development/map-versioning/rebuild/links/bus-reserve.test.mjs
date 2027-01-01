import test from 'node:test';
import assert from 'node:assert/strict';
import {sweptReserve} from './bus-reserve.mjs';
import {transitSize} from '../../../../site/city2d-vehicles.js';

const owner={id:'fixture',left:0,top:0,right:500,bottom:500};
const route=x=>({key:owner.id,city:0,calls:[{rows:[[0,x,250,0,0],[1234,x,250,Math.PI/2,0]]}]});
test('reserve includes intermediate angles, even if both axis-aligned samples fit',()=>{
  const [l,w]=transitSize['公交'];
  const at=sweptReserve(route(l/2),owner);
  assert.ok(at.marginM<0);
  assert.ok(at.radiusM>=Math.hypot(l,w)/48);
  assert.ok(sweptReserve(route(250),owner).marginM>0);
});
test('a missing owner or nonfinite movement cannot count as an audited reserve',()=>{
  assert.throws(()=>sweptReserve(route(250),{...owner,id:'another'}));
  assert.throws(()=>sweptReserve(route(NaN),owner));
  assert.throws(()=>sweptReserve({key:owner.id,calls:[]},owner));
});
