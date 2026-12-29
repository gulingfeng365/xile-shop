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

import {pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';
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




// 杏青北路 actual retained four-lane tile next to a signed measured tile.
// Its west approach gradually narrows to two lanes; the vertical road
// has the entire original width. All samples are in the active map.
const tile=world.at(7897840,8320140),cy=tile.dy+280;
const fixtures=[
 {p:[7897840,8320186.680138312],heading:-Math.PI/2,road:[7897840,8320140],outside:[7897840,8319884],zebra:[7897934,8320043]},
 {p:[7898264,8319760],heading:Math.PI,road:[7898210,8319760],outside:[7897936,8319760],zebra:[7898097,8319874]}
];
const W=400,H=800,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
function draw(f){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function project(q,z,f){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),u=q[0]-f.p[0],v=q[1]-f.p[1],d=c*u+s*v;
 assert.ok(d>5,'sample must be in front of camera');
 return [W*.5+(-s*u+c*v)*lens/d,horizon-(z-1.56*metre)*lens/d];
}
function within(poly,p){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [x,y]=poly[i],[u,v]=poly[j];
  if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)hit=!hit;
 }
 return hit;
}
const covered=(polys,q,z,f,color)=>polys.some(r=>r.color===color&&within(r.points,project(q,z,f)));
test('physical retained four-lane taper and measured neighbor keep the same actual geometry',()=>{
 assert.equal(tile.key,240698497);assert.equal(tile.area,'杏青桥村 · 杏青北路');
 assert.deepEqual([tile.x,tile.y],[7897680,8319600]);assert.ok(tile.fourLane);
 assert.equal(tile.streetSection(0,0).half,72);assert.equal(tile.streetSection(0,235).half,144);
 assert.equal(tile.streetSection(1,160).half,144);
 assert.ok(world.at(7897670,8320100).rebuild);assert.ok(onRoad(world.at(7897670,8320100),7897670,8320100));
 for(const f of fixtures){
  assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
  assert.equal(pedestrianRoadPlace(tile,...f.road),'road');
  assert.equal(onRoad(tile,...f.outside),false);
  assert.equal(pedestrianRoadPlace(tile,...f.zebra),'zebra');
 }
});
for(const [i,f] of fixtures.entries())test('actual '+(i?'vertical':'horizontal')+' outer lane and marked crossing are visible as road, not bare land',()=>{
 const p=draw(f);
 assert.ok(covered(p,f.road,.09,f,'#536562'),'actual outer carriageway painted as bare ground');
 assert.equal(covered(p,f.outside,.09,f,'#536562'),false,'invented road beyond authoritative width');
 assert.ok(covered(p,f.zebra,.13,f,'#f9efd0'),'actual signed/native zebra paint missing');
 assert.ok(p.some(q=>q.color==='#f8d584'),'real double-yellow center marking missing');
});
test('native-to-measured road meets at its true 72-unit half width, with common first-person road material',()=>{
 const f=fixtures[0],p=draw(f);
 for(const a of [4,32,80,120,160,180]){
  const width=tile.streetSection(0,a).half;
  const inside=[tile.x+a,tile.y+cy+width-2],outside=[tile.x+a,tile.y+cy+width+2];
  assert.ok(onRoad(tile,...inside));assert.equal(onRoad(tile,...outside),false);
  assert.ok(covered(p,inside,.09,f,'#536562'),'missing actual taper at '+a);
  assert.equal(covered(p,outside,.09,f,'#536562'),false,'paint extends beyond actual taper at '+a);
 }
 for(const q of [[7897670,8320100],[7897684,8320100]]){
  assert.ok(onRoad(world.at(...q),...q));assert.ok(covered(p,q,.10,f,'#536562'));
 }
 const beyond=[7897670,8320140];assert.equal(onRoad(world.at(...beyond),...beyond),false);
 assert.equal(covered(p,beyond,.10,f,'#536562'),false);
});
