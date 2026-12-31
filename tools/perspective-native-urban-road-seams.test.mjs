import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile,districtWindow} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {metre,coreX,coreY,coreI,coreJ,localLane} from '../site/city2d-grid.js';

import {blocker,lakeFooting} from '../site/city2d-geometry.js';

import * as renderer from '../site/city2d-perspective.js';
const {perspectiveView}=renderer;
assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const pin=read('pin.json');
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const district=openDistrict(read('districts/YD-XL-XLC-YX.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});













import {layout,streetSurface,pedestrianRoadPlace,onRoad,roadCenter,streetZebraOffset} from '../site/city2d-streets.js';
const fixtures=[{i:9337,j:11592,key:241469105,bend:0},{i:9338,j:11593,key:1,bend:0},{i:9399,j:11585,key:241323364,bend:-5},{i:9403,j:11585,key:241323368,bend:6}];
const get=f=>world.at(f.i*width,originY(f.j));
const W=600,H=720,lens=Math.min(W*.91,H*1.28),eye=1.56*metre,near=5;
const rectPoints=([x,y,w,h],z)=>[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]];
function projected(vertices,f){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),cam=vertices.map(([x,y,z])=>{const u=x-f.p[0],v=y-f.p[1];return[-s*u+c*v,z-eye,c*u+s*v]});
 if(cam.every(q=>q[2]<near)||cam.every(q=>q[2]>1100)||cam.every(q=>q[0]>(q[2]+8)*1.2)||cam.every(q=>q[0]<-(q[2]+8)*1.2))return null;
 const pts=[];for(let i=0;i<cam.length;i++){const a=cam[i],b=cam[(i+1)%cam.length];if(a[2]>=near)pts.push(a);if((a[2]>=near)===(b[2]>=near))continue;const d=(near-a[2])/(b[2]-a[2]);pts.push([a[0]+(b[0]-a[0])*d,a[1]+(b[1]-a[1])*d,near])}
 return pts.map(([s,u,d])=>[W*.5+s*lens/d,H*.45-u*lens/d]);
}
function draw(f,make=perspectiveView){
 globalThis.devicePixelRatio=1;const rows=[],translations=[];let path=[],paths=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(...q){translations.push(q)},scale(){},arc(){},
  beginPath(){path=[];paths=[]},lineTo(...q){path.push(q)},moveTo(...q){if(path.length)paths.push(path.slice());path=[q]},closePath(){if(path.length)paths.push(path.slice());path=[]},
  fill(){for(const p of paths)rows.push({color,points:p});if(path.length)rows.push({color,points:path.slice()})},stroke(){}
 };
 const cv={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 make(cv,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:false,t:100});return{rows,translations};
}
const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
const same=(a,b)=>a.length===b.length&&a.every(p=>b.some(q=>eq(p,q)));
function contains(p,q){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [x,y]=p[i],[u,v]=p[j];if((y>q[1])!==(v>q[1])&&q[0]<(u-x)*(q[1]-y)/(v-y)+x)hit=!hit}return hit}
const projectPoint=(p,f,z)=>projected(rectPoints([p[0],p[1],.001,.001],z),f)?.[0];



function groupedDraw(f){
 globalThis.devicePixelRatio=1;const groups=[];let path=[],paths=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[];paths=[]},lineTo(...q){path.push(q)},moveTo(...q){if(path.length)paths.push(path.slice());path=[q]},closePath(){if(path.length)paths.push(path.slice());path=[]},
  fill(){const rows=path.length?[...paths,path.slice()]:paths.slice();groups.push({color,rows})},stroke(){}
 };
 const cv={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(cv,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:false,t:100});return groups;
}
function originalCells(tile,vertical,apron){
 const {cy}=layout(tile),end=vertical?560+tile.dy:840,rows=[];
 const point=(d,p)=>[tile.x+(vertical?p:d),tile.y+(vertical?d:p),.1];
 for(let a=0;a<end;a+=48){
  const b=Math.min(end,a+48),i=vertical?roadCenter(tile,a):cy,j=vertical?roadCenter(tile,b):cy,r=localLane+apron;
  rows.push([point(a,i-r),point(a,i+r),point(b,j+r),point(b,j-r)]);
 }
 return rows;
}
function polygonArea(p){let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=(q[0]-p[0][0])*(r[1]-p[0][1])-(r[0]-p[0][0])*(q[1]-p[0][1])}return Math.abs(a/2)}
for(const fixture of [fixtures[0],fixtures[2],fixtures[3]])test('actual ordinary signed YX street '+fixture.i+'/'+fixture.j+' batches identical retained strip coverage with no individual antialias edge',()=>{
 const tile=get(fixture),{cx,cy}=layout(tile);
 assert.equal(tile.key,fixture.key);assert.ok(renderer.nativeUrbanMarks(tile));assert.deepEqual(districtWindow(tile.x+cx,tile.y+cy),['YD-XL-XLC-YX']);
 const local=(x,y)=>[tile.x+cx+x,tile.y+cy+y];
 const views=[{p:local(106,90),heading:-Math.PI/2},{p:local(90,106),heading:Math.PI},{p:local(106,-90),heading:Math.PI/2}];
 let batched=0,segments=0;
 for(const f of views){
  assert.ok(ground.clear(f.p)&&!blocker('street',...f.p,world,true));
  const groups=groupedDraw(f),indices=[];
  for(const vertical of [true,false])for(const [apron,color] of [[4,'#f9efd0'],[0,'#747f77']]){
   const cells=originalCells(tile,vertical,apron),length=vertical?560+tile.dy:840;
   // With the actual original varying centre but constant half-width,
   // the cells share every boundary and sum to their exact full area.
   assert.ok(Math.abs(cells.reduce((s,p)=>s+polygonArea(p),0)-length*2*(localLane+apron))<1e-6);
   const expected=cells.map(p=>projected(p,f)).filter(p=>p?.length);if(expected.length<2)continue;
   const match=groups.findIndex(g=>g.color===color&&expected.every(p=>g.rows.some(q=>same(p,q))));
   assert.ok(match>=0,'previous independent '+color+' edges remain between '+expected.length+' identical cells');
   assert.equal(groups[match].rows.length,expected.length,'compound fill has the original visible cells only');
   indices.push(match);batched++;segments+=expected.length;
  }
  assert.ok(indices.every((i,k)=>k===0||i>indices[k-1]),'vertical curb/asphalt precede horizontal curb/asphalt');
 }
 assert.ok(batched>=6&&segments>30);
});
test('the native park and actual signed/retained four-lane street do not use ordinary continuous filler',()=>{
 const park=world.at(7844340,8347863);assert.ok(park.lake);assert.equal(renderer.nativeUrbanMarks(park),null);
 const four=world.at(9404*width,originY(11561));assert.ok(four.fourLane&&!four.rebuild);assert.equal(renderer.nativeUrbanMarks(four),null);
 const signed=world.at(9405*width,originY(11561));assert.ok(signed.rebuild);assert.equal(renderer.nativeUrbanMarks(signed),null);
});