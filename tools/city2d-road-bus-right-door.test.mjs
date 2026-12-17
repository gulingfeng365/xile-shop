import assert from 'node:assert/strict';
import test from 'node:test';
import {rightStreetBusAccess,streetBusAccess} from '../site/city2d-vehicles.js';

test('road buses and coaches open only the certified right aperture on each travel heading',()=>{
 for(const mode of ['公交','大巴'])for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2,Math.PI*.13]){
  const c=Math.cos(angle),s=Math.sin(angle);
  const actual=side=>({bus:true,stopped:true,atStop:'双向道路',x:500,y:400,angle,
   doorX:500+20*c-side*30*s,doorY:400+20*s+side*30*c,
   footX:500+20*c-side*39*s,footY:400+20*s+side*39*c});
  assert.equal(rightStreetBusAccess(actual(1),mode)?.side,1);
  assert.equal(streetBusAccess(actual(-1),mode)?.side,-1);
  assert.equal(rightStreetBusAccess({...actual(-1),passengerSide:'left'},mode),null);
  assert.equal(rightStreetBusAccess({...actual(1),footX:actual(-1).footX,footY:actual(-1).footY},mode),null);
  assert.equal(rightStreetBusAccess({...actual(1),stopped:false},mode),null);
 }
});
test('road bus aperture rules do not silently become railway or taxi permissions',()=>{
 const v={bus:true,stopped:true,atStop:'东向',x:500,y:400,angle:0,doorX:520,doorY:430};
 for(const mode of ['有轨电车','地铁','出租车','渡轮','unknown'])assert.equal(rightStreetBusAccess(v,mode),null);
});
