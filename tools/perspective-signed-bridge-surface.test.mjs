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

import {bridgeDeckRect} from '../site/city2d-rebuild-links.js';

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

// Public signed YX silver-ginkgo river, real eastern half of the bridge.
// Standing on the north footway, the closest wet band is 4.63m away
// behind a physical rail. No synthetic actor or business write.
const p=[8031240,8324204],heading=-Math.PI/2,W=400,H=800;
const lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const wet=[8031136.909259468,8324100,101.49004705995321,12];
const rail=[8031000,8324180,480,6];
const centre=([x,y,w,h])=>[x+w/2,y+h/2];
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-7);
const samePoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
function tiles(point){
 const out=[];
 for(let j=row(point[1]-820);j<=row(point[1]+820);j++)
  for(let i=column(point[0]-820);i<=column(point[0]+820);i++)out.push(world.at(i*width,originY(j)));
 return out;
}
const worldWet=t=>(t.rebuild?.waterRects??[]).map(([x,y,w,h])=>[t.x+x,t.y+y,w,h]);
const railRects=t=>(t.boxes??[]).filter(q=>q[4]==='bridge-bank').map(([x,y,w,h])=>[t.x+x,t.y+y,w,h]);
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
// In this camera looking north, screen-right is positive map x. Use the
// real near plane and projection ruler to independently reconstruct an
// expected wet band or rail face at its signed world position.
function project(vertices){
 const camera=vertices.map(([x,y,z])=>[x-p[0],z-1.56*metre,p[1]-y]);
 const clipped=[];
 for(const [i,a] of camera.entries()){
  const b=camera[(i+1)%camera.length];
  if(a[2]>=5)clipped.push(a);
  if((a[2]>=5)===(b[2]>=5))continue;
  const k=(5-a[2])/(b[2]-a[2]);
  clipped.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,5]);
 }
 return clipped.map(([x,y,d])=>[W*.5+x*lens/d,horizon-y*lens/d]);
}
const wetPolygon=([x,y,w,h])=>project([[x,y,.14],[x+w,y,.14],[x+w,y+h,.14],[x,y+h,.14]]);
const railWall=([x,y,w,h])=>project([[x+w,y+h,0],[x,y+h,0],[x,y+h,metre],[x+w,y+h,metre]]);
test('signed YX river: real wet band and rail are solid, bridge footway and deck remain legal',()=>{
 const deck=bridgeDeckRect([9560,11561,0]);assert.deepEqual(deck,[8030640,8324180,1200,360]);
 assert.ok(ground.clear(p));assert.ok(ground.clear(p,[8031450,8324204]));
 const tile=world.at(...p),q=centre(wet),waterTile=world.at(...q);
 assert.equal(tile.rebuild.onFootway(...p),true);assert.equal(tile.rebuild.onRoad(...p),false);
 assert.ok(worldWet(waterTile).some(r=>same(r,wet)));
 assert.ok(tiles(p).filter(t=>railRects(t).some(r=>same(r,rail))).length>1);
 assert.equal(ground.clear(q),false);assert.equal(ground.clear(centre(rail)),false);
 assert.equal(waterTile.rebuild.onRoad(...q),false);assert.equal(waterTile.rebuild.onFootway(...q),false);
 assert.ok(Math.abs(Math.hypot(q[0]-p[0],q[1]-p[1])/metre-4.6293286766)<.001);
});
test('first-person wet paint comes only from current loaded signed water, and has no hole at the actual visible strip',()=>{
 const polygons=draw(world,p,heading),actual=polygons.filter(q=>q.color==='#589ba9').map(q=>q.points);
 const expected=tiles(p).flatMap(worldWet).map(wetPolygon);
 assert.ok(actual.length>1,'visible real river was painted as dry ground');
 assert.equal(actual.filter(q=>samePoints(q,wetPolygon(wet))).length,1);
 assert.ok(actual.every(q=>expected.some(v=>samePoints(q,v))),'invented water or painted dry deck');
});
test('first-person bridge rail matches its real world footprint and each visible face is drawn just once',()=>{
 const polygons=draw(world,p,heading).filter(q=>q.color==='#466163');
 assert.equal(polygons.filter(q=>samePoints(q.points,railWall(rail))).length,1,'real rail is missing or duplicated across the tile seam');
});
test('unloaded native and unrelated dry measured street never invent those water or rails',()=>{
 for(const [scene,at] of [[original,p],[world,[7836696,8346122]]]){
  const actual=draw(scene,at,heading);
  assert.equal(actual.filter(q=>q.color==='#589ba9'||q.color==='#466163').length,0);
 }
});
