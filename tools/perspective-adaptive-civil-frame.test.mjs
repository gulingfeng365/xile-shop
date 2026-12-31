import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {metre,coreX,coreY} from '../site/city2d-grid.js';

import {blocker} from '../site/city2d-geometry.js';

import {perspectiveView} from '../site/city2d-perspective.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const pin=read('pin.json');
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const district=openDistrict(read('districts/YD-XL-XLC-YX.json')),south=openDistrict(read('districts/YD-XL-XLC-NW.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district,south]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});











const light=[8196080,8473715],heavy=[7901650,8324270];
assert.ok(ground.clear(light)&&ground.clear(heavy));
function withView(run){
 const actual=globalThis.performance;
 let clock=0,cost=2,width=390;
 const brush={createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},beginPath(){},closePath(){},lineTo(){},moveTo(){},fill(){},stroke(){}};
 const canvas={getContext:()=>brush,getBoundingClientRect(){clock+=cost;return{width,height:844}},dataset:{}};
 const d=globalThis.devicePixelRatio;globalThis.devicePixelRatio=1.5;
 Object.defineProperty(globalThis,'performance',{configurable:true,writable:true,value:{now:()=>clock}});
 try{
  const camera=perspectiveView(canvas,{initial:-Math.PI/2,figure(){},canSee:()=>true});
  const paint=()=>Number(canvas.dataset.paint||0);
  const frame=(t,{turn=true,p=light}={})=>{const before=paint();if(turn)camera.turn(.0002);camera.frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t});return paint()>before};
  run({frame,paint,cost:v=>{cost=v},width:v=>{width=v}});
 } finally {Object.defineProperty(globalThis,'performance',{configurable:true,writable:true,value:actual});globalThis.devicePixelRatio=d}
}
const step=1000/60;
test('rendered 60Hz public street gains cadence only after six inexpensive actual draws',()=>withView(({frame,paint})=>{
 const updates=Array.from({length:18},(_,i)=>frame(i*step));
 assert.deepEqual(updates,[true,false,true,false,true,false,true,false,true,false,true,true,true,true,true,true,true,true]);
 assert.equal(paint(),13);
}));
test('stationary public street retains the original 24ms interval even after cheap paint history',()=>withView(({frame,paint})=>{
 const updates=Array.from({length:12},(_,i)=>frame(i*step,{turn:false}));
 assert.deepEqual(updates,[true,false,true,false,true,false,true,false,true,false,true,false]);assert.equal(paint(),6);
}));
test('expensive actual draw restores old cadence at once, then cheap draws earn fast cadence again',()=>withView(({frame,cost})=>{
 for(let i=0;i<18;i++)frame(i*step);
 cost(9);assert.equal(frame(18*step,{p:heavy}),true);assert.equal(frame(19*step,{p:heavy}),false);
 assert.equal(frame(20*step,{p:heavy}),true);assert.equal(frame(21*step,{p:heavy}),false);
 cost(2);for(let i=22;i<=32;i++)assert.equal(frame(i*step),i%2===0);
 assert.equal(frame(33*step),true);assert.equal(frame(34*step),true);
}));
test('late browser request resets fast history and does not catch up missed frames',()=>withView(({frame,paint})=>{
 for(let i=0;i<18;i++)frame(i*step);
 const before=paint(),resume=18*step+60000;
 assert.equal(frame(resume),true);assert.equal(paint(),before+1);
 assert.equal(frame(resume+step),false);assert.equal(frame(resume+2*step),true);
 assert.equal(frame(resume+3*step),false);
}));
test('hidden or zero-sized canvas does not accumulate a fast history',()=>withView(({frame,width,paint})=>{
 for(let i=0;i<18;i++)frame(i*step);
 const before=paint();width(0);assert.equal(frame(18*step),false);assert.equal(paint(),before);
 width(390);assert.equal(frame(19*step),false);assert.equal(frame(20*step),true);assert.equal(frame(21*step),false);
}));
test('at 120Hz motion can never paint twice within the 15.5ms fast interval',()=>withView(({frame})=>{
 const drawn=[];for(let i=0;i<72;i++)if(frame(i*1000/120))drawn.push(i*1000/120);
 assert.ok(drawn.length>24);for(let i=1;i<drawn.length;i++)assert.ok(drawn[i]-drawn[i-1]>=15.5);
}));

test('large canvas pixel cost retains original cadence even after six cheap recorded draws',()=>withView(({frame,width})=>{
 width(1280);const updates=Array.from({length:18},(_,i)=>frame(i*step));assert.deepEqual(updates,Array.from({length:18},(_,i)=>i%2===0));
}));
