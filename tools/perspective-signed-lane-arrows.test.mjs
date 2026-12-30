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







// Native map only: two signed, adjacent measured tiles share the actual
// horizontal segment, whose lane direction DTO includes real opposite
// lane points. Its midpoint is exactly on their common tile boundary.
const p=[7901040,8324180],heading=Math.PI/2,W=600,H=720;
const lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const segment=ground.segment(9405,11561,0);
const cx=7901040;
const west=world.at(9405*width,originY(11561)),east=world.at(9406*width,originY(11561));
function draw(source=world,position=p,angle=heading){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:angle,figure(){},canSee:()=>true}).frame({x:position[0],y:position[1],room:'street',world:source,people:[],props:[],night:false,t:100});
 return polygons.filter(q=>q.color==='#e3e5cc').map(q=>q.points);
}
function project([x,y],position=p,angle=heading){
 const c=Math.cos(angle),s=Math.sin(angle),u=x-position[0],v=y-position[1],d=c*u+s*v;
 assert.ok(d>5);
 return [W*.5+(-s*u+c*v)*lens/d,horizon-(.125-1.56*metre)*lens/d]
}
const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
const same=(a,b)=>a.length===b.length&&a.every(x=>b.some(y=>eq(x,y)));
const tail=[[-15,-2],[0,-2],[0,2],[-15,2]],tip=[[0,-2],[3,-2],[3,-6],[16,0],[3,6],[3,2],[0,2]];
const shapes=segment.lanes.flatMap(line=>{
 const [[x,y],[u,v]]=line.points,s=Math.sign(u-x),cy=(y+v)/2;
 if(!s)throw Error('not actual horizontal signed lane');
 return [tail,tip].map(poly=>poly.map(([x,y])=>[cx+x*s,cy+y*s]));
});
test('actual signed graph owns both opposite lanes with same real seam and exact source midpoint',()=>{
 assert.equal(segment.id,'street/junction-240823474/junction-240823475');
 assert.deepEqual(segment.points,[[7900620,8324360],[7901460,8324360]]);
 assert.deepEqual(segment.restrictions,[]);assert.ok(west.rebuild&&east.rebuild);
 assert.equal(west.rebuild.bounds[0]+west.rebuild.bounds[2],cx);
 assert.equal(east.rebuild.bounds[0],cx);
 assert.ok(west.rebuild.segments.some(s=>s.id===segment.id)&&east.rebuild.segments.some(s=>s.id===segment.id));
 assert.deepEqual(segment.lanes.map(l=>[l.direction,l.width,l.points]),[
  ['forward',72,[[7900620,8324396],[7901460,8324396]]],
  ['reverse',72,[[7901460,8324324],[7900620,8324324]]]
 ]);
 for(const [x,y] of [[cx,8324396],[cx,8324324]])assert.ok(west.rebuild.onRoad(x,y)&&east.rebuild.onRoad(x,y));
 assert.ok(ground.clear(p));
});
test('actual first-person east and west directions paint each original arrow half exactly once across tile seam',()=>{
 const rows=draw();
 for(const shape of shapes)assert.equal(rows.filter(q=>same(q,shape.map(x=>project(x)))).length,1);
});
test('an unloaded one side of the same signed tile cannot leave an arrow floating or duplicated',()=>{
 const withoutEast=Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t?.key===east.key?null:t}});
 const rows=draw(withoutEast);
 for(const points of shapes){
  const onEast=points.some(q=>q[0]>cx);
  assert.equal(rows.filter(q=>same(q,points.map(x=>project(x)))).length,onEast?0:1);
 }
});
test('synthetic closure guard never adds a directional arrow to the same real but explicitly restricted segment',()=>{
 // The source YX sample has no nonempty restrictions. Test only the
 // negative render guard by copying that exact segment locally.
 const closed=Object.assign(Object.create(world),{at(x,y){
  const t=world.at(x,y);if(!t?.rebuild)return t;
  return {...t,rebuild:{...t.rebuild,segments:t.rebuild.segments.map(s=>s.id===segment.id?{...s,restrictions:['closed']}:s)}}
 }});
 const rows=draw(closed);
 for(const shape of shapes)assert.equal(rows.filter(q=>same(q,shape.map(x=>project(x)))).length,0);
 assert.ok(draw(closed,[7900620,8323800],Math.PI/2).length>0,'other open measured lanes remain visible');
});
test('a genuine north-south signed lane paints its direction in the same orientation',()=>{
 const s=ground.segment(9405,11560,1),position=[7900620,8323800],angle=Math.PI/2;
 assert.ok(ground.clear(position));assert.deepEqual(s.points,[[7900620,8323640],[7900620,8324360]]);
 const rows=draw(world,position,angle);
 for(const line of s.lanes){
  const [[x,y],[u,v]]=line.points,cy=(y+v)/2,d=Math.sign(v-y);
  const shape=[[-15,-2],[3,-2],[3,-6],[16,0],[3,6],[3,2],[-15,2]].map(([a,b])=>project([x-d*b,cy+d*a],position,angle));
  assert.equal(rows.filter(q=>same(q,shape)).length,1);
 }
});
