import assert from 'node:assert/strict';
import test from 'node:test';
import {rightStreetBusAccess,streetBusAccess,transitVehicle} from '../site/city2d-vehicles.js';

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

test('a closed road bus or coach model does not paint left-side doors',()=>{
 const hasSill=(mode,angle,orbit)=>{
  const fills=[],noop=()=>{};
  const ctx=new Proxy({orbit,fillStyle:null,fill(){fills.push(this.fillStyle)}},
   {get(o,key){return key in o?o[key]:noop}});
  transitVehicle(ctx,0,0,angle,mode,'#267468');
  return fills.includes('#efbd68');
 };
 for(const mode of ['公交','大巴'])for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  const [a,b]=[hasSill(mode,angle,-angle),hasSill(mode,angle,-angle+Math.PI)];
  assert.equal(a,true,mode+': car-body right panel');
  assert.equal(b,false,mode+': car-body left panel');
 }
});
