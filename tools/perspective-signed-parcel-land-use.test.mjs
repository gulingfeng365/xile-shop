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









// Public map plan parcels: visual base only, not a title, house key,
// interior area, or new boundary collider. Compare actual 2D paint.
const H=720,W=600,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const serviceColor='#e3d3a773',housingColor='#d2de7833',border='#8d9b6538',palette=[serviceColor,housingColor,border];
const p=[7901040,8324258],heading=-Math.PI/2;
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
   if(!palette.includes(color)||w<=0||h<=0)return;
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
 return polygons.filter(q=>palette.includes(q.color));
}
function projectRect([x,y,w,h],position=p,angle=heading,z=.01){
 const c=Math.cos(angle),s=Math.sin(angle);
 return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([x,y])=>{
  const u=x-position[0],v=y-position[1],d=c*u+s*v;assert.ok(d>5);
  return [W*.5+(-s*u+c*v)*lens/d,horizon-(z-1.56*metre)*lens/d]
 });
}

const fixtures=[
 {id:'xlb-yd-xl-xlc-main-0001-go',kind:'service',use:'healthcare',rect:[7900836,8322789,476,1348],
  parcel:[7900800,8322770,606,1386],color:serviceColor,position:p,heading,indices:[[9405,11561],[9406,11561]],
  parts:[[7900802,8323920,238,234],[7901040,8323920,364,234]],borderParts:[[7900800,8323920,1,236]]},
 {id:'xlb-yd-xl-xlc-main-0001-gr',kind:'housing',use:'residential',rect:[7901792,8323768,292,328],
  parcel:[7901406,8323708,714,448],color:housingColor,position:[7901650,8324270],heading,indices:[[9406,11561],[9407,11561]],
  parts:[[7901408,8323920,472,234],[7901880,8323920,238,234]],borderParts:[[7901406,8323920,1,236]]}
];
const exactRect=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
for(const f of fixtures)test('actual original signed '+f.kind+' parcel tint clips correctly to both physical map tiles',()=>{
 const tiles=f.indices.map(([i,j])=>world.at(i*width,originY(j)));
 const sameLots=tiles.map(t=>t.rebuild.blocks.flatMap(b=>b.lots).find(l=>l.id===f.id));
 assert.ok(sameLots.every(Boolean));assert.ok(ground.clear(f.position));
 for(const lot of sameLots){
  assert.deepEqual(lot.rect,f.rect);assert.deepEqual(lot.parcel,f.parcel);
  assert.equal(lot.spec.kind,f.kind);assert.equal(lot.spec.use,f.use);
  assert.ok(ground.clear(lot.point));
 }
 const source=tiles.flatMap(sourceMarks),rows=draw(world,f.position,f.heading,false);
 for(const r of f.parts){
  assert.equal(source.filter(q=>q.color===f.color&&exactRect(q.rect,r)).length,1);
  assert.equal(rows.filter(q=>q.color===f.color&&same(q.points,projectRect(r,f.position,f.heading))).length,1);
 }
 for(const r of f.borderParts){
  assert.equal(source.filter(q=>q.color===border&&exactRect(q.rect,r)).length,1);
  assert.equal(rows.filter(q=>q.color===border&&same(q.points,projectRect(r,f.position,f.heading,.012))).length,1);
 }
});
test('unloaded actual service parcel tile cannot paint the missing half or duplicate surviving tint',()=>{
 const f=fixtures[0],east=world.at(9406*width,originY(11561));
 const withoutEast=Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t?.key===east.key?null:t}});
 const rows=draw(withoutEast,f.position,f.heading,false);
 for(let i=0;i<f.parts.length;i++)assert.equal(rows.filter(q=>q.color===f.color&&same(q.points,projectRect(f.parts[i],f.position,f.heading))).length,i?0:1);
});
test('actual same signed service building footprint remains physically solid while original public doorway stays clear',()=>{
 const f=fixtures[0],lot=world.at(9405*width,originY(11561)).rebuild.blocks.flatMap(b=>b.lots).find(l=>l.id===f.id);
 assert.equal(ground.clear([f.rect[0]+f.rect[2]/2,f.rect[1]+f.rect[3]/2]),false);
 assert.equal(ground.clear(lot.point),true);
 assert.ok(ground.clear(f.position));assert.equal(lot.rect[2]*lot.rect[3]/(metre*metre),476*1348/576);
});
