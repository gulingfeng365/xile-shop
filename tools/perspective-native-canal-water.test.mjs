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





import {driveWater,driveSurface} from '../site/city2d-drive-ground.js';
import {pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';
// Native Chao Sheng North Road canal in actual signed D01 retains
// the surveyed old 339/501 banks and original central bridge.
const tile=world.at(10635*width,originY(10692));
const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const fixtures=[
 {name:'west canal',p:[8933600,7698415],heading:-Math.PI/2,rect:[8933400,7698240,339,87]},
 {name:'east canal',p:[8934000,7698415],heading:-Math.PI/2,rect:[8933901,7698240,339,87]}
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
test('actual signed D01 retained ordinary canal has original wet banks and dry bridge',()=>{
 assert.equal(district.district,'YD-XL-02-D01');
 assert.equal(ground.lookup(10635,10692).changed,false);assert.equal(tile.key,222724303);
 assert.equal(tile.place.canal,true);assert.equal(tile.place.street,'潮生北路');assert.equal(tile.place.promenade,false);
 assert.ok(!tile.rebuild&&!tile.fourLane&&!tile.avenue);assert.deepEqual([tile.x,tile.y],[8933400,7698240]);
 assert.ok(tile.boxes.some(b=>same(b.slice(0,4),[0,0,339,91])));assert.ok(tile.boxes.some(b=>same(b.slice(0,4),[501,0,339,91])));
 const u=tile.x,v=tile.y;
 for(const x of [200,338,339,340,420,500,501,502,600])for(const y of [40,70,87,88]){
  const wet=y<=87&&(x<=339||x>=501);
  assert.equal(driveWater(tile,u+x,v+y),wet);
  if(wet)assert.equal(driveSurface(tile,u+x,v+y),null);
 }
 for(const x of [360,420,480])for(const y of [40,70,87]){
  assert.equal(driveSurface(tile,u+x,v+y),'paved');
 }
 for(const f of fixtures){assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined)}
});
for(const f of fixtures)test('actual legitimate shore view preserves '+f.name,()=>{
 const rows=draw(world,f.p,f.heading);
 assert.equal(exact(rows,'#4d999f',projected(f.rect,f,.17)),1);
});
test('the dry bridge retains the exact existing central deck, not a road over water',()=>{
 const p=fixtures[0].p,target=[8933820,7698310],f={p,heading:Math.atan2(target[1]-p[1],target[0]-p[0])};
 const rows=draw(world,p,f.heading),dry=project(...target,f,.18),wet=project(...target,f,.17);
 assert.equal(driveSurface(tile,...target),'paved');
 assert.equal(exact(rows,'#737e76',projected([8933739,7698240,162,97],f,.18)),1);
 assert.equal(rows.filter(r=>r.color==='#4d999f'&&inside(r.points,wet)).length,0);
});
test('widened native canal retains existing geometry and no fabricated ordinary deck',()=>{
 const wide=world.at(10634*width,originY(10692));
 assert.equal(wide.place.canal,true);assert.ok(wide.fourLane||!wide.boxes.some(b=>same(b.slice(0,4),[0,0,339,91])));
 const f=fixtures[0],unavailable=Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t?.key===tile.key?null:t}});
 assert.equal(exact(draw(unavailable,f.p,f.heading),'#4d999f',projected(f.rect,f,.17)),0);
});
