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






import {blockArt} from '../site/city2d-art.js';
const measured=world.at(9405*width,originY(11561));
const native=world.at(9404*width,originY(11561));
const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
// The camera is just west of the user-reported seam, at the real legal
// horizontal road-side ground. The test captures actual source polygons.
function draw(p,heading){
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
// Record actual 2D artwork's first full ground fill for these same
// real tiles, rather than making the expected colour a synthetic map.
function actual2DBase(t){
 const writes=[];let color;
 const brush=new Proxy({set fillStyle(v){color=v},get fillStyle(){return color},
  fillRect(x,y,w,h){writes.push([color,x,y,w,h])},
  roundRect(x,y,w,h){writes.push([color,x,y,w,h])}},
 {get(o,k){return k in o?o[k]:()=>{}}});
 globalThis.document={createElement(){return {getContext:()=>brush}}};
 try{blockArt(t,true,1);return writes[0][0]}finally{delete globalThis.document}
}
function projected(point,p,heading,z=0){
 const c=Math.cos(heading),s=Math.sin(heading),u=point[0]-p[0],v=point[1]-p[1],d=c*u+s*v;
 assert.ok(d>5);
 return [W*.5+(-s*u+c*v)*lens/d,horizon-(z-1.56*metre)*lens/d]
}
function within(poly,p){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [x,y]=poly[i],[u,v]=poly[j];
  if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)hit=!hit;
 }
 return hit
}
test('signed plaza seam compares both actual top-down base materials',()=>{
 assert.ok(measured.rebuild);assert.equal(native.rebuild,undefined);
 assert.equal(ground.lookup(9405,11561).changed,true);assert.equal(ground.lookup(9404,11561).changed,false);
 assert.deepEqual(measured.rebuild.bounds,[7900200,8323920,840,720]);
 assert.equal(native.rural,false);assert.equal(native.place,undefined);assert.equal(native.landscape.kind,'woodland');
 assert.equal(actual2DBase(measured),'#b2ce75');assert.equal(actual2DBase(native),'#aacc77');
});
test('first-person actual measured and native ground bases are not sand',()=>{
 const p=[7899940,8324260],heading=Math.PI/2;
 assert.ok(ground.clear(p));
 const rows=draw(p,heading);
 for(const [tile,x,y] of [[measured,7900360,8324540],[native,7899800,8324540]]){
  const color=actual2DBase(tile),projectedPoint=projected([x,y],p,heading);
  assert.ok(rows.some(q=>q.color===color&&within(q.points,projectedPoint)),color+' actual ground is visible');
 }
});
test('real signed road and measured sidewalk overlay remain above the base layer',()=>{
 const p=[7899940,8324260],rows=draw(p,Math.PI/2);
 assert.ok(rows.some(q=>q.color==='#536562'),'signed asphalt');
 assert.ok(rows.some(q=>q.color==='#ebd9b7'),'signed pavement');
 const grass=rows.findIndex(q=>q.color==='#b2ce75');
 assert.ok(grass>=0);assert.ok(rows.slice(grass+1).some(q=>q.color==='#536562'));
});
test('actual river wet layer remains above measured green base',()=>{
 const p=[8031240,8324204],heading=-Math.PI/2,target=[8031180,8324106],wet=world.at(...target);
 assert.ok(ground.clear(p));assert.equal(ground.clear(target),false);
 assert.ok(wet.rebuild.waterRects.length);
 const rows=draw(p,heading),at=projected(target,p,heading,.14),i=rows.findIndex(q=>q.color==='#589ba9'&&within(q.points,at));
 assert.ok(i>0);assert.ok(rows.slice(0,i).some(q=>q.color==='#b2ce75'));
});
for(const f of [{i:9405,j:11549,p:[7900800,8315380],target:[7900800,8315490],place:true},
 {i:9740,j:11755,p:[8181680,8463540],target:[8181680,8463650],place:false}])test('retained original '+(f.place?'town':'rural')+' land-cover colour comes from actual 2D view',()=>{
 const t=world.at(f.i*width,originY(f.j));
 assert.equal(t.rebuild,undefined);assert.equal(!!t.place,f.place);assert.equal(t.rural,!f.place);
 assert.equal(t.landscape.kind,'woodland');assert.equal(actual2DBase(t),'#abc879');
 assert.ok(ground.clear(f.p));assert.ok(ground.clear(f.target));
 assert.ok(draw(f.p,Math.PI/2).some(q=>q.color==='#abc879'&&within(q.points,projected(f.target,f.p,Math.PI/2))));
});
test('special original South Bay harbour keeps its existing shore and water artwork',()=>{
 const p=[8196080,8473715],heading=-Math.PI/2,harbor=world.at(...p),rows=draw(p,heading);
 assert.ok(harbor.harbor);assert.equal(harbor.rebuild,undefined);
 assert.ok(rows.some(q=>q.color==='#559eaa'));assert.ok(rows.some(q=>q.color==='#dab987'));
});
