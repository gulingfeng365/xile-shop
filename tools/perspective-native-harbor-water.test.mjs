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





import {driveWater,driveSurface} from '../site/city2d-drive-ground.js';
import {pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';
// The existing named South Bay harbour is present in the signed YX/NW
// neighbourhood. Its two authored wet flanks and central drive deck
// are real existing ground geometry, not an inferred coastline.
const tile=world.at(9757*width,originY(11769));
const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const fixtures=[
 {name:'west wet flank',p:[8196080,8473715],heading:-Math.PI/2,rect:[8195880,8473520,365,174]},
 {name:'east wet flank',p:[8196480,8473720],heading:-Math.PI/2,rect:[8196355,8473520,365,174]}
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
function project(x,y,f,z){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),p=f.p,u=x-p[0],v=y-p[1],d=c*u+s*v;
 assert.ok(d>5);
 return [W*.5+(-s*u+c*v)*lens/d,horizon-(z-1.56*metre)*lens/d];
}
function projected([x,y,w,h],f,z){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([x,y])=>project(x,y,f,z))}
const exact=(rows,color,pts)=>rows.filter(r=>r.color===color&&samePoints(r.points,pts)).length;
function inside(poly,[x,y]){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [a,b]=poly[i],[u,v]=poly[j];
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)hit=!hit;
 }
 return hit;
}
test('actual signed YX/NW retained harbour keeps wet flanks and existing dry deck',()=>{
 assert.equal(district.district,'YD-XL-XLC-YX');assert.equal(south.district,'YD-XL-XLC-NW');
 assert.equal(ground.lookup(9757,11769).changed,false);assert.equal(tile.key,245156258);assert.equal(tile.harbor,true);
 assert.equal(tile.place,undefined);assert.equal(tile.rebuild,undefined);assert.deepEqual([tile.x,tile.y],[8195880,8473520]);
 assert.ok(tile.boxes.some(b=>same(b.slice(0,4),[0,0,337,154])));assert.ok(tile.boxes.some(b=>same(b.slice(0,4),[496,0,344,154])));
 const u=tile.x,v=tile.y;
 for(const x of [200,364,365,366,420,474,475,476,600])for(const y of [80,100,174,175]){
  const wet=y<=174&&(x<=365||x>=475);
  assert.equal(driveWater(tile,u+x,v+y),wet);
  if(wet)assert.equal(driveSurface(tile,u+x,v+y),null);
 }
 for(const x of [366,420,474])for(const y of [80,100,150]){
  assert.ok(onRoad(tile,u+x,v+y));assert.equal(driveWater(tile,u+x,v+y),false);assert.equal(driveSurface(tile,u+x,v+y),'paved');
 }
 assert.ok(blocker('street',u+200,v+80,world,true));assert.ok(blocker('street',u+600,v+80,world,true));
 for(const f of fixtures){
  assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
  assert.equal(pedestrianRoadPlace(tile,...f.p),null);assert.equal(driveWater(tile,...f.p),false);
 }
});
for(const f of fixtures)test('actual legal shore view preserves '+f.name+' geometry',()=>{
 const rows=draw(world,f.p,f.heading);
 assert.equal(exact(rows,'#559eaa',projected(f.rect,f,.17)),1,'actual wet flank is no longer bare land or ordinary wide asphalt');
});
test('existing bridge stays visible and water is not painted through its dry driving centre',()=>{
 const p=[8196215,8473760],target=[8196300,8473620],f={p,heading:Math.atan2(target[1]-p[1],target[0]-p[0])};
 assert.ok(ground.clear(p));assert.equal(blocker('street',...p,world,true),undefined);
 const rows=draw(world,p,f.heading),roadPoint=project(...target,f,.10),wetPoint=project(...target,f,.17);
 assert.ok(rows.some(r=>r.color==='#6d7773'&&inside(r.points,roadPoint)),'old central road surface is still painted');
 assert.equal(rows.filter(r=>r.color==='#559eaa'&&inside(r.points,wetPoint)).length,0,'no wet band over the original bridge interior');
});
test('adjacent retained dry field and unloaded harbour cannot invent wet bands',()=>{
 for(const i of [9756,9758]){
  const other=world.at(i*width,originY(11769));assert.ok(other&&other.harbor!==true);
  assert.equal(driveWater(other,other.x+200,other.y+100),false);
 }
 const f=fixtures[0],unavailable=Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t?.key===tile.key?null:t}});
 const rows=draw(unavailable,f.p,f.heading);
 assert.equal(exact(rows,'#559eaa',projected(f.rect,f,.17)),0);
});
