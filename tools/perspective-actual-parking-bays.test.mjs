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

import {parkingBays,onRoad} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';

import {perspectiveView} from '../site/city2d-perspective.js';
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



// Native slots have the exact same compact bay model as the currently
// painted overhead parking apron. The signed measured lots similarly
// carry actual worldwide x/y/width/depth for each distinct bay.
const native=[
 {p:[7900021,8323106],q:[7900021,8323006],heading:-Math.PI/2,dir:1,rect:[7899958,8322992,126,28],key:240781815},
 {p:[7895819,8327054],q:[7895819,8327154],heading:Math.PI/2,dir:-1,rect:[7895758,8327140,122,28],key:240906784}
];
const measured=[
 {id:'bay/xlb-yd-xl-xlc-dispersed-0001-1/1',p:[8112477,8514854],q:[8112402,8514854],heading:Math.PI,rect:[8112372,8514788,60,132]},
 {id:'bay/xlb-yd-xl-xlc-dispersed-0001-6/1',p:[8112753,8515897],q:[8112753,8515822],heading:-Math.PI/2,rect:[8112687,8515792,132,60]}
];
const W=400,H=800,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const samePoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
function draw(point,heading){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true}).frame({x:point[0],y:point[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function scan(point){
 const out=[];
 for(let j=row(point[1]-820);j<=row(point[1]+820);j++)for(let i=column(point[0]-820);i<=column(point[0]+820);i++)out.push(world.at(i*width,originY(j)));
 return out;
}
function project(vertices,p,heading){
 const c=Math.cos(heading),s=Math.sin(heading);
 const a=vertices.map(([x,y,z])=>[-s*(x-p[0])+c*(y-p[1]),z-1.56*metre,c*(x-p[0])+s*(y-p[1])]);
 const clip=[];
 for(const [i,q] of a.entries()){
  const b=a[(i+1)%a.length];
  if(q[2]>=5)clip.push(q);
  if((q[2]>=5)===(b[2]>=5))continue;
  const k=(5-q[2])/(b[2]-q[2]);clip.push([q[0]+(b[0]-q[0])*k,q[1]+(b[1]-q[1])*k,5]);
 }
 return clip.map(([x,y,d])=>[W*.5+x*lens/d,horizon-y*lens/d]);
}
const groundPolygon=([x,y,w,h],z,f)=>project([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],f.p,f.heading);
const count=(polys,color,r,z,f)=>polys.filter(q=>q.color===color&&samePoints(q.points,groundPolygon(r,z,f))).length;
const nativeRect=(t,b)=>[t.x+b.x-b.length/2,t.y+b.y-14,b.length,28];
function clipRect([x,y,w,h],[u,v,a,b]){
 const l=Math.max(x,u),t=Math.max(y,v),r=Math.min(x+w,u+a),d=Math.min(y+h,v+b);
 return l<r&&t<d?[l,t,r-l,d-t]:null;
}
function borders([x,y,w,h]){
 return [[x+1,y+1,w-2,2],[x+1,y+h-3,w-2,2],[x+1,y+3,2,h-6],[x+w-3,y+3,2,h-6]];
}
for(const f of native)test('existing native parking bay true physical extent and direction '+f.q.join(','),()=>{
 const tile=world.at(...f.q),b=parkingBays(tile).find(b=>same(nativeRect(tile,b),f.rect));
 assert.ok(b);assert.equal(tile.key,f.key);assert.ok(!tile.rebuild);assert.equal(b.dir,f.dir);
 assert.ok(onRoad(tile,...f.q));assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
 const polys=draw(f.p,f.heading),[x,y,w,h]=f.rect;
 assert.equal(count(polys,'#ada386',f.rect,.12,f),1,'real native parking base was invisible or duplicated');
 assert.equal(count(polys,'#858c7d',[x+1,y+1,w-2,h-2],.13,f),1);
 const tip=f.q[1]+f.dir*10;
 for(const [z,side] of [[x+4,1],[x+w-4,-1]]){
  assert.equal(count(polys,'#f9efd0',[z-1,Math.min(f.q[1]-f.dir*11,tip),2,21],.14,f),1);
  assert.equal(count(polys,'#f9efd0',[Math.min(z,z+9*side),tip-1,9,2],.14,f),1);
 }
 // Every painted native parking base must equal a currently visible
 // actual parkingBays rectangle; no spaces in four-lane or closed tiles.
 const allowed=scan(f.p).filter(t=>!t.rebuild).flatMap(t=>parkingBays(t).map(b=>groundPolygon(nativeRect(t,b),.12,f)));
 assert.ok(polys.filter(q=>q.color==='#ada386').every(q=>allowed.some(r=>samePoints(r,q.points))));
});
for(const f of measured)test('signed '+(f.rect[2]>f.rect[3]?'horizontal':'vertical')+' bay marked within actual rectangle '+f.id,()=>{
 const tile=world.at(...f.q),bay=parkingBays(tile).find(b=>b.id===f.id);
 assert.ok(bay);assert.deepEqual(bay.rect,f.rect);assert.equal(bay.length,132);assert.equal(bay.width,60);
 assert.ok(onRoad(tile,...f.q));assert.ok(world.at(...f.p).rebuild.onFootway(...f.p));assert.ok(ground.clear(f.p));
 const tiles=scan(f.p).filter(t=>t.rebuild),polys=draw(f.p,f.heading);
 for(const r of borders(f.rect))for(const t of tiles){
  const clipped=clipRect(r,t.rebuild.bounds);
  if(!clipped)continue;
  assert.equal(count(polys,'#f2ebce',clipped,.10,f),1,'missing/duplicated actual measured bay outline');
 }
 if(f.rect[2]>f.rect[3]){
  // The horizontal rectangle crosses the tile boundary at x=8112720.
  // Clipping its *true* four borders cannot create a new vertical line
  // at that boundary, and both fragments retain the same original bay.
  assert.ok(f.rect[0]<8112720&&f.rect[0]+f.rect[2]>8112720);
  assert.equal(count(polys,'#f2ebce',[8112719,f.rect[1]+3,2,f.rect[3]-6],.10,f),0);
 }
});
