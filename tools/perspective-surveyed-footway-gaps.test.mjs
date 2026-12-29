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

import {contains} from '../site/city2d-rebuild-block.js';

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
const world={at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??original.at(x,y));
  return cache.get(k);
}};


// Signed contiguous sidewalks of the actual merged YX district block.
// Both holes are 264 world units (11 metres), not missing land or road.
const fixtures=[
 {label:'horizontal',point:[8113140,8514436],from:[8112960,8514436],end:[8113340,8514436],
  rect:[8112432,8514412,1416,48],missing:[8113008,8514412,264,48],camera:[8113140,8514124],heading:Math.PI/2,
  ordinary:[8112720,8514412,288,48],nonwalk:[8113140,8514280]},
 {label:'vertical',point:[8112456,8515000],from:[8112456,8514820],end:[8112456,8515180],
  rect:[8112432,8514412,48,1176],missing:[8112432,8514868,48,264],camera:[8112456,8514680],heading:Math.PI/2,
  ordinary:[8112432,8515132,48,148],nonwalk:[8112520,8515000]}
];
const W=400,H=800,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const samePoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
function draw(world,p,heading,second=world){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 const camera=perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true});
 const frame=(t,world)=>camera.frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t});
 frame(100,world);const first=polygons.slice();polygons.length=0;frame(200,second);
 if(second!==world)return {first,after:polygons.slice()};
 assert.deepEqual(polygons,first,'cached static geometry changed without a tile replacement');
 return first;
}
function project([x,y],p,heading){
 const c=Math.cos(heading),s=Math.sin(heading),u=x-p[0],v=y-p[1],d=c*u+s*v;
 assert.ok(d>5);
 return [W*.5+(-s*u+c*v)*lens/d,horizon-(.11-1.56*metre)*lens/d];
}
const polygon=([x,y,w,h],p,heading)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(q=>project(q,p,heading));
function within(poly,p){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [x,y]=poly[i],[u,v]=poly[j];
  if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)hit=!hit;
 }
 return hit;
}
for(const f of fixtures)test('signed '+f.label+' merged-block footway must be visible over its entire actual gap',()=>{
 const tile=world.at(...f.point);
 const block=tile.rebuild.blocks.find(b=>b.i===9657&&b.j===11825);
 assert.ok(block);assert.deepEqual([block.nx,block.ny],[2,2]);
 assert.ok(block.walks.some(r=>same(r,f.rect)));assert.ok(contains(f.rect,...f.point));
 assert.ok(tile.rebuild.onFootway(...f.point));assert.equal(tile.rebuild.onRoad(...f.point),false);
 assert.equal(tile.rebuild.place(...f.point),null);
 assert.ok(ground.clear(f.point));assert.ok(ground.clear(f.from,f.end));assert.ok(ground.clear(f.camera));
 assert.ok(tile.rebuild.segments.every(s=>s.sidewalks.every(r=>!contains(r,...f.point))),'gap in existing segment strips is real');
 const actual=draw(world,f.camera,f.heading).filter(q=>q.color==='#ebd9b7').map(q=>q.points);
 assert.equal(actual.filter(q=>samePoints(q,polygon(f.missing,f.camera,f.heading))).length,1,'actual continuous signed walkway gap was missing or duplicated');
 assert.ok(actual.some(q=>within(q,project(f.point,f.camera,f.heading))));
 // An adjacent ordinary segment part must still be drawn once, rather
 // than replacing its geometry or drawing it again under the new path.
 assert.equal(actual.filter(q=>samePoints(q,polygon(f.ordinary,f.camera,f.heading))).length,1);
 // No piece may invent another walk over the nearby carriageway/grass.
 const other=world.at(...f.nonwalk);assert.equal(other.rebuild.onFootway(...f.nonwalk),false);
 assert.ok(!actual.some(q=>within(q,project(f.nonwalk,f.camera,f.heading))));
});
test('an unloaded current tile cannot paint the old block footway in the next frame',()=>{
 const f=fixtures[0],{first,after}=draw(world,f.camera,f.heading,original);
 assert.ok(first.some(q=>q.color==='#ebd9b7'));
 assert.equal(after.filter(q=>q.color==='#ebd9b7').length,0);
});
