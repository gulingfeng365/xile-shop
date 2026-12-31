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









// True signed original verge paint. Record it in the actual original
// 2D painter, not a fabricated parking lane or player-owned plot.
const H=720,W=600,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const west=world.at(9405*width,originY(11561)),east=world.at(9406*width,originY(11561));
const p=[7901040,8324180],heading=Math.PI/2;
const segment=ground.segment(9405,11561,0),apronColor='#78897e';
const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
const same=(a,b)=>a.length===b.length&&a.every(x=>b.some(y=>eq(x,y)));
function sourceMarks(tile){
 const result=[];let m=[1,0,0,1,0,0],stack=[],color;
 const apply=([x,y])=>[m[0]*x+m[2]*y+m[4]+tile.x,m[1]*x+m[3]*y+m[5]+tile.y];
 function transform(a,b,c,d,e,f){
  const [A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];
 }
 const brush=new Proxy({set fillStyle(v){color=v},get fillStyle(){return color},
  save(){stack.push(m.slice())},restore(){m=stack.pop()},translate(x,y){transform(1,0,0,1,x,y)},transform,
  fillRect(x,y,w,h){
   if(color!==apronColor||w<=0||h<=0)return;
   const points=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(apply),u=Math.min(...points.map(p=>p[0])),v=Math.min(...points.map(p=>p[1])),
    r=Math.max(...points.map(p=>p[0])),b=Math.max(...points.map(p=>p[1]));
   const [l,t,W,H]=tile.rebuild.bounds,L=Math.max(l,u),T=Math.max(t,v),R=Math.min(l+W,r),B=Math.min(t+H,b);
   if(L<R&&T<B)result.push({color,rect:[L,T,R-L,B-T]})
  }
 },{get(o,k){return k in o?o[k]:()=>{}}});
 tile.rebuild.paint(brush,true);return result;
}
function draw(source=world,position=p,angle=heading,batch=false){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],paths=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[];paths=[]},closePath(){if(path.length)paths.push(path.slice());path=[]},lineTo(...q){path.push(q)},
  fill(){for(const p of paths)polygons.push({color,points:p});if(path.length)polygons.push({color,points:path.slice()})},stroke(){}
 };
 if(batch)brush.moveTo=(...q)=>{if(path.length)paths.push(path.slice());path=[q]};
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:angle,figure(){},canSee:()=>true}).frame({x:position[0],y:position[1],room:'street',world:source,people:[],props:[],night:false,t:100});
 return polygons.filter(q=>q.color===apronColor);
}
function projectRect([x,y,w,h],position=p,angle=heading){
 const c=Math.cos(angle),s=Math.sin(angle);
 return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([x,y])=>{
  const u=x-position[0],v=y-position[1],d=c*u+s*v;assert.ok(d>5);
  return [W*.5+(-s*u+c*v)*lens/d,horizon-(.089-1.56*metre)*lens/d]
 });
}

const source=tile=>sourceMarks(tile).filter(q=>{
 const [x,y,w,h]=q.rect;
 return x>=7900620&&x+w<=7901460&&[8324228,8324432].includes(y)&&h===60;
});
const patches=[...source(west),...source(east)];
test('actual YX original parking verge at real measured street seam has exact 60-unit width and original signed bays remain separate',()=>{
 assert.deepEqual(segment.points,[[7900620,8324360],[7901460,8324360]]);
 assert.deepEqual(patches.map(q=>q.rect).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),[
  [7900752,8324228,288,60],[7900752,8324432,288,60],
  [7901040,8324228,288,60],[7901040,8324432,288,60]
 ]);
 assert.ok(ground.clear(p));
 // A painted apron itself is not a parking bay or an additional road.
 const target=[7901040,8324258],tile=world.at(...target);
 assert.equal(tile.rebuild.onRoad(...target),false);
 assert.equal(tile.rebuild.onFootway(...target),false);
});
test('actual renderer restores each exact existing apron half rather than grass on both sides of the road',()=>{
 const rows=draw(world,p,heading,false);
 for(const q of patches)assert.equal(rows.filter(r=>same(r.points,projectRect(q.rect))).length,1,JSON.stringify(q));
});
test('unloaded measured side leaves only the other existing apron half, without invented geometry',()=>{
 const withoutEast=Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t?.key===east.key?null:t}});
 const rows=draw(withoutEast,p,heading,false);
 for(const q of patches)assert.equal(rows.filter(r=>same(r.points,projectRect(q.rect))).length,q.rect[0]<7901040?1:0);
});
test('real merged 2x2 signed block omits cross arm, preserves only the original continuous apron',()=>{
 const i=9658,j=11825,position=[8113140,8514124],x=8113140,y=8514280;
 assert.ok(ground.segment(i-1,j,0)&&ground.segment(i,j,0));assert.equal(ground.segment(i,j-1,1),null);assert.equal(ground.segment(i,j,1),null);
 const tile=world.at(i*width,originY(j)),fixtures=[[x-132,y-132,264,60],[x-132,y+72,264,60]];
 assert.ok(tile.rebuild&&ground.clear(position));
 const exactRect=(a,b)=>a.every((v,i)=>v===b[i]);
 const existing=sourceMarks(tile),rows=draw(world,position,Math.PI/2,false);
 for(const rect of fixtures){
  assert.equal(existing.filter(q=>exactRect(q.rect,rect)).length,1);
  assert.equal(rows.filter(r=>same(r.points,projectRect(rect,position,Math.PI/2))).length,1);
 }
 for(const point of [[x,y-102],[x,y+102]])assert.equal(tile.rebuild.onRoad(...point),false);
});
test('restored apron appears behind original measured walkway/bay and signed wet overlays',()=>{
 const position=[8030820,8324204],heading=0;
 // Use the real existing YX bridge and its wet strip in the same view.
 assert.ok(ground.clear(position));
 globalThis.devicePixelRatio=1;
 const sequence=[];let color,path=[];
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){sequence.push(color)},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true}).frame({x:position[0],y:position[1],room:'street',world,people:[],props:[],night:false,t:100});
 const a=sequence.indexOf(apronColor);assert.ok(a>=0);
 assert.ok(sequence.slice(a+1).includes('#589ba9'),'wet original surface still overlays the apron');
 assert.ok(sequence.slice(a+1).includes('#ebd9b7'),'original sidewalk remains visible');
});
