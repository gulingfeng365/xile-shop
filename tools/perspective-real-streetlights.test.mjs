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
import {groundPitch,heightFactor} from '../site/city2d-projection.js';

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


// The real retained four-lane tile beside the signed YX measured seam.
// Both street lamps existed and collided before this visual patch.
const fixtures=[
 {p:[7897634,8319888],q:[7897734,8319888],base:[7897731,8319884,6,8],local:[51,284,6,8]},
 {p:[7897634,8320192],q:[7897734,8320192],base:[7897731,8320188,6,8],local:[51,588,6,8]}
];
const W=400,H=800,lens=Math.min(W*.91,H*1.28),horizon=H*.45,rise=heightFactor(groundPitch);
const dark='#283a37';
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const equalPoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
function draw(world,p,{night=false,next=p}={}){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 const camera=perspectiveView(canvas,{initial:0,figure(){},canSee:()=>true});
 const frame=(p,t)=>camera.frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night,t});
 frame(p,100);const first=polygons.slice();
 if(next===p)return {first};
 polygons.length=0;frame(next,200);
 return {first,after:polygons.slice()};
}
function project([x,y,z],point){
 const depth=x-point[0];assert.ok(depth>5);
 return [W*.5+(y-point[1])*lens/depth,horizon-(z-1.56*metre)*lens/depth];
}
const westWall=([x,y,w,h],height,p)=>[[x,y+h,0],[x,y,0],[x,y,height],[x,y+h,height]].map(q=>project(q,p));
function scan(point){
 const tiles=[];
 for(let j=row(point[1]-820);j<=row(point[1]+820);j++)for(let i=column(point[0]-820);i<=column(point[0]+820);i++)
  tiles.push(world.at(i*width,originY(j)));
 return tiles;
}
for(const f of fixtures)test('real installed lamp at signed map seam '+f.q.join(','),()=>{
 const native=world.at(...f.q),measured=world.at(...f.p);
 assert.equal(native.key,240698497);assert.deepEqual([native.x,native.y],[7897680,8319600]);
 assert.ok(native.fourLane);assert.ok(measured.rebuild);assert.equal(measured.streetLights.length,0);
 const lamp=native.streetLights.find(l=>l.x+native.x===f.q[0]&&l.y+native.y===f.q[1]);
 assert.ok(lamp);assert.deepEqual(lamp.base,f.local);assert.equal(lamp.height,62);
 assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
 assert.equal(ground.clear(f.q),false);assert.equal(blocker('street',...f.q,world,true),'metal');
 const [x,y]=f.q,stem=[x-1.7,y-1.7,3.4,3.4];
 const {first}=draw(world,f.p),base=westWall(f.base,8/rise,f.p),full=westWall(stem,lamp.height/rise,f.p);
 assert.equal(first.filter(q=>q.color===dark&&equalPoints(q.points,base)).length,1,'real post base invisible or duplicated');
 assert.equal(first.filter(q=>q.color===dark&&equalPoints(q.points,full)).length,1,'post height or world location changed');
 assert.ok(first.some(q=>q.color==='#e8d7aa'),'daytime installed lamp cap was not drawn');
 const night=draw(world,f.p,{night:true}).first;
 assert.ok(night.some(q=>q.color==='#ffd984'),'night bulb tint must use current scene night');
});
test('a measured neighborhood with no installed lamps never acquires invisible colliders or stale lamps after moving',()=>{
 const p=[7836696,8346122],tiles=scan(p);
 assert.ok(tiles.length>1&&tiles.every(t=>t.rebuild&&t.streetLights.length===0));
 const {first,after}=draw(world,fixtures[0].p,{next:p});
 assert.ok(first.some(q=>q.color===dark));
 for(const color of [dark,'#32443b','#e8d7aa','#ffd984'])assert.equal(after.filter(q=>q.color===color).length,0);
});
