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

import {perspectiveView,buildingSolid} from '../site/city2d-perspective.js';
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





import {homes} from '../site/city2d-orbit.js';
import {storeyMetres} from '../site/city2d-towers.js';
import {verifyLot} from '../site/city2d-map-contract.js';
// Real signed examples. Both existing exterior art and orbit renderer
// distinguish these roof profiles by measured design rather than storeys.
const fixtures=[
 {id:'xlb-yd-xl-xlc-dispersed-0005-1',type:'manufacturing-workshop',rect:[7887474,8097056,1092,692],levels:3,p:[7887174,8097948],mode:'flat'},
 {id:'xlb-yd-xl-xlc-dispersed-0002-4',type:'shop',rect:[7548076.5,8337504,356,320],levels:1,p:[7548254.5,8337908],mode:'flat'},
 {id:'district-0-5',type:'university',rect:[7892436,8335380,464,988],levels:3,p:[7892352,8335874],mode:'flat'},
 {id:'xlb-yd-xl-xlc-dispersed-0001-h',type:'detached',rect:[8113473,8513056,288,260],levels:1,p:[8113617,8512972],mode:'pitched'},
 {id:'xlb-yd-xl-xlc-dispersed-0001-1',type:'lowrise',rect:[8112516,8514572,192,384],levels:3,p:[8112432,8514764],mode:'pitched'}
];
const roofColors=['#a55e44','#80634e','#5c8272','#957046','#a47161'];
const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const samePoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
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
function project(p,heading){
 const c=Math.cos(heading),s=Math.sin(heading);
 return ([x,y,z])=>{
  const u=x-p[0],v=y-p[1],depth=c*u+s*v;
  assert.ok(depth>5,'actual roof fully forward of view');
  return [W*.5+(-s*u+c*v)*lens/depth,horizon-(z-1.56*metre)*lens/depth];
 };
}
const seed=id=>[...id].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
const exact=(rows,color,points)=>rows.filter(r=>r.color===color&&samePoints(r.points,points)).length;
function measuredRoofGeometry(rect,h){
 const [x,y,w,d]=rect,vertical=d>w,long=Math.max(w,d),short=Math.min(w,d);
 const r=Math.min(long*.28,short*.39),peak=h+Math.min(24,short*.26);
 const p=(a,b,z)=>vertical?[x+b,y+a,z]:[x+a,y+b,z];
 return [[p(0,0,h),p(long,0,h),p(long-r,short/2,peak),p(r,short/2,peak)],
  [p(r,short/2,peak),p(long-r,short/2,peak),p(long,short,h),p(0,short,h)],
  [p(0,0,h),p(r,short/2,peak),p(0,short,h)],
  [p(long,0,h),p(long,short,h),p(long-r,short/2,peak)]];
}
for(const f of fixtures)test('actual signed '+f.type+' roof design and elevation '+f.id,()=>{
 const l=district.locate(f.id);verifyLot(l);assert.deepEqual(l.rect,f.rect);assert.equal(l.spec.type,f.type);assert.equal(l.spec.levels,f.levels);
 assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
 assert.equal(l.spec.type==='detached'||l.spec.type==='lowrise',f.mode==='pitched');
 const [x,y,w,d]=l.rect,h=l.spec.levels*metre*storeyMetres(l.spec),heading=Math.atan2(y+d/2-f.p[1],x+w/2-f.p[0]);
 const q=project(f.p,heading),rows=draw(world,f.p,heading),roof=roofColors[(l.source?.lotId??seed(l.id))%5];
 const cap=[[x,y,h],[x+w,y,h],[x+w,y+d,h],[x,y+d,h]];
 const oldRidge=[[x,y,h],[x+w,y,h],[x+w,y+d/2,h+Math.min(24,d*.26)],[x,y+d/2,h+Math.min(24,d*.26)]];
 assert.equal(exact(rows,roof,oldRidge.map(q)),0,'no generic horizontal gable on a measured building');
 if(f.mode==='flat'){
  assert.equal(exact(rows,roof,cap.map(q)),1,'real flat roof uses original gross width/depth and floor elevation');
 }else{
  const hips=measuredRoofGeometry(l.rect,h);
  const seen=hips.map(p=>exact(rows,roof,p.map(q)));
  assert.ok(seen[0]===1&&seen[1]===1,'two long aligned roof slopes');
  assert.ok(seen.some((n,i)=>i>=2&&n===1),'a visible hipped end follows the actual short side');
  assert.ok(seen.every(n=>n<=1));
 }
});
test('retained native original building keeps its exact unmeasured legacy roof',()=>{
 const tile=original.at(coreX+100,coreY+100),lot=homes.find(q=>q.plotId==='school');
 assert.ok(lot.original&&tile.key===0);
 const {x,y,width:w,depth:d,height:h}=buildingSolid(tile,lot);
 const p=[x+w/2,y+d+84],heading=-Math.PI/2,q=project(p,heading),rows=draw(original,p,heading);
 const ridge=[[x,y,h],[x+w,y,h],[x+w,y+d/2,h+Math.min(24,d*.26)],[x,y+d/2,h+Math.min(24,d*.26)]];
 assert.equal(exact(rows,roofColors[lot.variant%5],ridge.map(q)),1);
});
