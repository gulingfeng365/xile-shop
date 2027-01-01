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
const district=openDistrict(read('districts/YD-XL-02-D01.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});





import {driveWater} from '../site/city2d-drive-ground.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
// This bay is a retained native geographical feature in the current
// signed D01 district, not a generated example or a new body of water.
const tile=world.at(10634*width,originY(10691));
const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const rect=[8933091,7698057,309,146],rim=[8933085,7698050,315,158];
const fixtures=[
 {name:'north',p:[8933260,7698036],heading:Math.PI/2},
 {name:'west',p:[8933070,7698130],heading:0}
];
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const samePoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
function draw(world,p,heading){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function projected([x,y,w,h],f,z){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),p=f.p;
 return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([x,y])=>{
  const u=x-p[0],v=y-p[1],d=c*u+s*v;
  assert.ok(d>5);
  return [W*.5+(-s*u+c*v)*lens/d,horizon-(z-1.56*metre)*lens/d];
 });
}
function exact(rows,color,pts){return rows.filter(r=>r.color===color&&samePoints(r.points,pts)).length}
test('actual signed Cloud Port retained water and its distinct occupied shore',()=>{
 assert.equal(district.district,'YD-XL-02-D01');
 assert.equal(ground.lookup(10634,10691).changed,false);
 assert.equal(tile.key,222703473);assert.equal(tile.portBasin,true);assert.equal(tile.rebuild,undefined);
 assert.deepEqual([tile.x,tile.y],[8932560,7697520]);assert.equal(tile.water,undefined);
 assert.ok(tile.boxes.some(q=>q[0]===525&&q[1]===530&&q[2]===315&&q[3]===158));
 const u=tile.x,v=tile.y;
 for(const x of [530,531,600,700,839])for(const y of [536,537,600,683,684]){
  const wet=x>=531&&x<=840&&y>=537&&y<=683;
  assert.equal(driveWater(tile,u+x,v+y),wet);
  if(wet)assert.ok(blocker('street',u+x,v+y,world,true),'water basin still has the original solid shore guard');
 }
 assert.ok(Math.abs(rect[2]*rect[3]/metre**2-78.32291666666667)<1e-9);
 for(const f of fixtures){
  assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
  assert.equal(pedestrianRoadPlace(tile,...f.p),null);assert.equal(driveWater(tile,...f.p),false);
 }
});
for(const f of fixtures)test('actual '+f.name+' legal shore sees exact rectangular wet surface and original rim once',()=>{
 const rows=draw(world,f.p,f.heading);
 assert.equal(exact(rows,'#65a9ad',projected(rect,f,.17)),1,'existing wet rectangle cannot appear as bare land');
 assert.equal(exact(rows,'#a67d53',projected(rim,f,.16)),1,'existing occupied shore remains exactly bounded');
});
test('unloaded retained basin cannot reappear on the adjacent ordinary tile',()=>{
 const f=fixtures[0],neighbor=world.at(tile.x+840,tile.y+440);
 assert.ok(neighbor&&neighbor.key!==tile.key&&neighbor.portBasin!==true);
 const unavailable=Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t?.key===tile.key?null:t}});
 const rows=draw(unavailable,f.p,f.heading);
 assert.equal(exact(rows,'#65a9ad',projected(rect,f,.17)),0);
 assert.equal(exact(rows,'#a67d53',projected(rim,f,.16)),0);
});
