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








// Compare the original actual 2D fill rectangles (including its exact
// joined-road trim and complete-segment dash phase) with eye-space
// polygons using the same signed current district and legal camera.
const H=720,W=600,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const west=world.at(9405*width,originY(11561)),east=world.at(9406*width,originY(11561));
const p=[7901040,8324180],heading=Math.PI/2;
const segment=ground.segment(9405,11561,0),north=ground.segment(9405,11560,1);
const centers='#f8d584',edges='#f9efd0';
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
   if(color!==centers&&color!==edges||w<=0||h<=0)return;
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
 return polygons.filter(q=>q.color===centers||q.color===edges);
}
function projectRect([x,y,w,h],position=p,angle=heading){
 const c=Math.cos(angle),s=Math.sin(angle);
 return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([x,y])=>{
  const u=x-position[0],v=y-position[1],d=c*u+s*v;assert.ok(d>5);
  return [W*.5+(-s*u+c*v)*lens/d,horizon-(.121-1.56*metre)*lens/d]
 });
}
const horizontalSource=tile=>sourceMarks(tile).filter(q=>{
 const [x,y,w,h]=q.rect;
 return x>=7900620&&x+w<=7901460&&(q.color===centers&&y===8324358.5&&h===3||q.color===edges&&[8324292,8324426].includes(y)&&h===2);
});
const patches=[...horizontalSource(west),...horizontalSource(east)];
test('actual 2D signed horizontal tile seam uses whole road-dash phase and joined intersection trim',()=>{
 assert.deepEqual(segment.points,[[7900620,8324360],[7901460,8324360]]);assert.deepEqual(segment.restrictions,[]);
 assert.ok(ground.clear(p));
 assert.deepEqual(patches.filter(q=>q.color===edges).map(q=>q.rect).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),[
  [7900695,8324292,345,2],[7900695,8324426,345,2],[7901040,8324292,345,2],[7901040,8324426,345,2]
 ]);
 assert.deepEqual(patches.filter(q=>q.color===centers).map(q=>q.rect[0]).sort((a,b)=>a-b),[7900816,7900876,7900936,7900996,7901056,7901116,7901176,7901236]);
});
test('actual complete signed horizontal centre dash phase and edge halves match the original source in both Canvas paths',()=>{
 for(const batch of [false,true]){
  const rows=draw(world,p,heading,batch);
  for(const q of patches)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect))).length,1,JSON.stringify({q,batch}));
 }
});
test('actual east tile unavailable does not fabricate the removed half of source markings',()=>{
 const withoutEast=Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t?.key===east.key?null:t}});
 const rows=draw(withoutEast,p,heading,true);
 for(const q of patches)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect))).length,q.rect[0]<7901040?1:0);
});
test('local synthetic restriction suppresses the same actual open markings, no physical change',()=>{
 const closed=Object.assign(Object.create(world),{at(x,y){
  const t=world.at(x,y);if(!t?.rebuild)return t;
  return {...t,rebuild:{...t.rebuild,segments:t.rebuild.segments.map(s=>s.id===segment.id?{...s,restrictions:['closed']}:s)}}
 }});
 const rows=draw(closed,p,heading,true);
 for(const q of patches)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect))).length,0);
});
test('original signed north-south edge and centerline markings retain their real rotation and phase',()=>{
 const position=[7900456,8323500];assert.ok(ground.clear(position));assert.deepEqual(north.points,[[7900620,8323640],[7900620,8324360]]);
 const tile=world.at(7900620,8323700),later=world.at(7900620,8324000);
 assert.ok(tile.rebuild&&later.rebuild);
 const marks=[...sourceMarks(tile),...sourceMarks(later)].filter(q=>{
  const [x,y,w,h]=q.rect;
  return y>=8323640&&y+h<=8324360&&(q.color===centers&&x===7900618.5&&w===3||q.color===edges&&[7900552,7900686].includes(x)&&w===2)
 });
 assert.equal(marks.filter(q=>q.color===edges).length,4);
 assert.ok(marks.filter(q=>q.color===centers).length>3);
 const rows=draw(world,position,Math.PI/2,true);
 for(const q of marks)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect,position,Math.PI/2))).length,1,JSON.stringify(q));
});
test('same tile geometry cache never retains an earlier permission after live restriction change',()=>{
 const variants=new Map(),one={...segment,restrictions:[]};
 const scoped=Object.assign(Object.create(world),{at(x,y){
  const t=world.at(x,y);if(!t?.rebuild)return t;
  if(!variants.has(t))variants.set(t,{...t,rebuild:{...t.rebuild,segments:t.rebuild.segments.map(s=>s.id===segment.id?one:s)}});
  return variants.get(t);
 }});
 const count=()=>draw(scoped,p,heading,true).filter(r=>patches.some(q=>r.color===q.color&&same(r.points,projectRect(q.rect)))).length;
 assert.equal(count(),patches.length);one.restrictions=['no-drive'];assert.equal(count(),0);
 one.restrictions=[];assert.equal(count(),patches.length);
});
test('actual marked crossing remains painted after intersecting road marks',()=>{
 const position=[7900456,8323500],angle=Math.PI/2;
 // The actual north-south approaching camera has an existing signed
 // zebra and parallel edge marks. Check the genuine drawing sequence
 // of crossing fills, not a fabricated zebra geometry.
 const tile=world.at(...position);assert.ok(tile.rebuild.segments.some(s=>s.crossings.length));
 let color,path=[],sequence=[];
 globalThis.devicePixelRatio=1;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){sequence.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:angle,figure(){},canSee:()=>true}).frame({x:position[0],y:position[1],room:'street',world,people:[],props:[],night:false,t:100});
 const sameTile=sequence.findIndex(q=>q.color==='#f9efd0'&&same(q.points,projectRect([7900686,8323715,2,205],position,angle)));
 assert.ok(sameTile>=0);assert.ok(sequence.slice(sameTile+1).some(q=>q.color==='#f8efd5'));
});
