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

import * as renderer from '../site/city2d-perspective.js';
const {perspectiveView}=renderer;
assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const pin=read('pin.json');
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const district=openDistrict(JSON.parse(readFileSync(new URL('districts/YD-CG-03-D01.json',root),'utf8')));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});











import {coastFerryStops,coastSea,coastFerryWater,createCoastFerry,paintCoastFerry} from '../site/city2d-coast-ferry.js';
import {coastPortLand,coastCrossingTile,paintCoastCrossings,coastPortCrossings} from '../site/city2d-coast-port-access.js';
import {onRoad,pedestrianRoadPlace,streetSurface,layout,roadCenter} from '../site/city2d-streets.js';
const service=createCoastFerry(world);assert.ok(service?.result?.ok);
const W=600,H=720,lens=Math.min(W*.91,H*1.28),eye=1.56*metre,near=5;
function camera(s){return{p:[s.x,s.landY],heading:-Math.PI/2}}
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

function originalRects(tile){
 const rows=[];let color;
 paintCoastCrossings({save(){},restore(){},set fillStyle(v){color=v},fillRect(x,y,w,h){rows.push({color,rect:[tile.x+x,tile.y+y,w,h]})}},tile,onRoad);
 return rows;
}
function originalRoadBands(tile){
 const rows=[],stack=[];let color,pose=[0,0,0];
 const at=(x,y)=>[tile.x+pose[0]+x*Math.cos(pose[2])-y*Math.sin(pose[2]),tile.y+pose[1]+x*Math.sin(pose[2])+y*Math.cos(pose[2])];
 streetSurface({save(){stack.push([...pose])},restore(){pose=stack.pop()},translate(x,y){const p=at(x,y);pose[0]=p[0]-tile.x;pose[1]=p[1]-tile.y},rotate(a){pose[2]+=a},
  set fillStyle(v){color=v},fillRect(x,y,w,h){if(w>=500&&h>=100)rows.push({color,vertices:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(p=>[...at(...p),.10])})},beginPath(){},roundRect(){},fill(){},stroke(){},moveTo(){},lineTo(){}
 },tile);
 return rows;
}
for(const s of coastFerryStops)test('actual '+s.name+' existing native road class and land crossing paint match both cameras',()=>{
 const tile=world.at(s.x,s.landY),layoutInfo=layout(tile);
 assert.equal(coastCrossingTile(tile),s);assert.ok(layoutInfo.rural&&tile.roadTier==null&&!tile.place);
 assert.ok(service.walkable(s.x,s.landY)&&ground.clear([s.x,s.landY]));
 const all=originalRects(tile);assert.ok(all.length>50);
 for(const q of all){const [x,y,w,h]=q.rect,p=[x+w/2,y+h/2];assert.ok(coastPortLand(...p));
  if(q.color==='#f9efd0'){assert.ok(onRoad(tile,...p));assert.equal(pedestrianRoadPlace(tile,...p),'zebra')}
  else{assert.equal(q.color,'#d8c7a3');assert.ok(!onRoad(tile,...p)&&service.walkable(...p))}
 }
 const groups=renderer.coastCrossingPaint?.(tile),compact=groups?groups.flatMap(g=>g.rects.map(rect=>({color:g.color,rect}))):all;
 const cells=rows=>{const seen=new Set();for(const {color,rect:[x,y,w,h]} of rows)
  for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)seen.add(color+'/'+u+'/'+v);return seen};
 assert.deepEqual(cells(compact),cells(all),'merged projected geometry must equal every original painted world unit');
 if(groups){assert.ok(compact.length<all.length/2);assert.equal(renderer.coastCrossingPaint(tile),groups)}
 const bands=originalRoadBands(tile);assert.ok(bands.length>=4);
 let expected=0,ramps=0,matchedBands=0,phantom=0;
 const views=[{p:[s.x,s.landY],heading:-Math.PI/2},{p:[s.x,s.landY],heading:Math.PI/2},{p:[s.x,s.landY],heading:0},{p:[s.x,s.landY],heading:Math.PI}];
 for(const f of views){
  const {rows}=draw(f);
  for(const q of compact){const p=projected(rectPoints(q.rect,.15),f);if(!p?.length)continue;expected++;if(q.color==='#d8c7a3')ramps++;
   assert.ok(rows.some(r=>r.color===q.color&&same(r.points,p)),'missing original '+q.color+' '+JSON.stringify(q.rect));
  }
  for(const q of bands){const p=projected(q.vertices,f);if(!p?.length)continue;matchedBands++;assert.ok(rows.some(r=>r.color===q.color&&same(r.points,p)),'missing original road material '+q.color)}
  const cy=tile.dy+280;
  for(const side of [-1,1])for(let k=-3;k<=3;k++){
   const r=[tile.x+roadCenter(tile,cy)+side*100-15,tile.y+cy+k*18-5,30,10];
   const p=projected(rectPoints(r,.15),f);if(!p?.length)continue;phantom++;
   assert.ok(!rows.some(r=>r.color==='#ffefd2'&&same(r.points,p)),'false generic crossing retained on original port road');
  }
 }
 assert.ok(expected>8&&matchedBands>=4&&phantom>0);assert.ok(s===coastFerryStops[0]?ramps===0:ramps>0);
});
test('only the original two loaded port alignments get their land markers; no inferred sea or neighboring road',()=>{
 for(const s of coastFerryStops){const tile=world.at(s.x,s.landY),original=originalRects(tile);assert.ok(original.length);
  const invalid=[{...tile,rural:false},{...tile,key:tile.key+1},{...tile,network:{closed:0}}];
  for(const t of invalid){assert.equal(coastCrossingTile(t),null);assert.deepEqual(originalRects(t),[]);if(renderer.coastCrossingPaint)assert.deepEqual(renderer.coastCrossingPaint(t),[])}
  assert.ok(original.every(q=>coastPortLand(q.rect[0]+q.rect[2]/2,q.rect[1]+q.rect[3]/2)));
 }
});
test('same retained tile object with changed road alignment recomputes the original marking geometry',()=>{
 const s=coastFerryStops[0],tile={...world.at(s.x,s.landY)},helper=renderer.coastCrossingPaint;
 assert.equal(typeof helper,'function');
 const before=helper(tile);assert.equal(helper(tile),before);
 tile.dy+=32;const after=helper(tile);assert.notEqual(after,before);assert.equal(helper(tile),after);
 const cells=rows=>{const out=new Set();for(const {color,rect:[x,y,w,h]} of rows)
  for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)out.add(color+'/'+u+'/'+v);return out};
 assert.deepEqual(cells(after.flatMap(g=>g.rects.map(rect=>({color:g.color,rect})))),cells(originalRects(tile)));
});