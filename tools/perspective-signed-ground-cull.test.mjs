import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';

import * as renderer from '../site/city2d-perspective.js';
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




import {roadCenter,pedestrianRoadPlace,onRoad,layout,streetSurface} from '../site/city2d-streets.js';
import {roadDetails} from '../site/city2d-network.js';
import {boulevard} from '../site/city2d-boulevard.js';
import {createRequire} from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
const lawful=p=>ground.clear(p)&&!blocker('street',...p,world,true);
function img(make,p,h,rows=[]){
 const cv=createCanvas(W*d|0,H*d|0);cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 make(cv,{initial:h,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100,civilRailBridge:rows});
 return cv;
}
const pixel=(cv,x,y)=>Array.from(cv.getContext('2d').getImageData(x,y,1,1).data);
function projected(p,q,h,z=.15){
 const u=q[0]-p[0],v=q[1]-p[1],s=Math.sin(h),c=Math.cos(h),depth=c*u+s*v,lens=Math.min(W*.91,H*1.28),eye=1.56*24;
 return [Math.round((W*.5+(-s*u+c*v)*lens/depth)*d),Math.round((H*.45-(z-eye)*lens/depth)*d)];
}
const data=cv=>cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
function originalRenderer(){
 const url=new URL('../site/city2d-perspective.js',import.meta.url);
 let source=readFileSync(url,'utf8');
 const original="    const {segments,blocks,bounds:[left,top,w,h]}=tile.rebuild;\n    const patch=([x,y,width,depth],colour,z)=>{",optimized="    const {segments,blocks,bounds:[left,top,w,h]}=tile.rebuild;\n    // Every ordinary measured ground polygon below (including apron,\n    // lanes, parcels, bays, arrows, crossings and water) is clipped to\n    // these exact signed bounds. The existing per-face rejection planes\n    // are linear in ground coordinates. Reject a whole set only when ALL\n    // four bounds corners are strictly outside the SAME original plane.\n    // A bridge-bank may extend beyond bounds, so keep its original path.\n    if([left,top,w,h].every(Number.isFinite)&&w>0&&h>0&&\n       !(tile.boxes??[]).some(q=>q[4]==='bridge-bank')){\n     const camera=[[left,top],[left+w,top],[left+w,top+h],[left,top+h]].map(p=>view(...p,0)),eps=1e-6;\n     if(camera.every(p=>p[2]<near-eps)||camera.every(p=>p[2]>1100+eps)||\n       camera.every(p=>p[0]>(p[2]+8)*1.2+eps)||\n       camera.every(p=>p[0]<-(p[2]+8)*1.2-eps))return;\n    }\n    const patch=([x,y,width,depth],colour,z)=>{";
 assert.equal(source.split(optimized).length,2);
 source=source.replace(optimized,original).replace(/from '((?:\.\/)[^']+)'/g,(_,path)=>"from '"+new URL(path,url).href+"'");
 return import('data:text/javascript;base64,'+Buffer.from(source,'utf8').toString('base64'));
}
const before=await originalRenderer();
function tileCulls(p,h){
 const cs=Math.cos(h),sn=Math.sin(h),count={measured:0,culled:0,bridgeBank:0,kept:0,planes:[0,0,0,0]},view=(x,y)=>[-sn*(x-p[0])+cs*(y-p[1]),cs*(x-p[0])+sn*(y-p[1])];
 for(let j=row(p[1]-820);j<=row(p[1]+820);j++)for(let i=column(p[0]-820);i<=column(p[0]+820);i++){
  const t=world.at(i*width,originY(j));if(!t?.rebuild)continue;count.measured++;
  if((t.boxes??[]).some(q=>q[4]==='bridge-bank')){count.bridgeBank++;continue}
  const [l,top,w,h]=t.rebuild.bounds,ps=[[l,top],[l+w,top],[l+w,top+h],[l,top+h]].map(v=>view(...v)),eps=1e-6;
  const pred=[p=>p[1]<5-eps,p=>p[1]>1100+eps,p=>p[0]>(p[1]+8)*1.2+eps,p=>p[0]<-(p[1]+8)*1.2-eps];
  const plane=pred.findIndex(f=>ps.every(f));if(plane>=0){count.culled++;count.planes[plane]++}else count.kept++;
 }
 return count;
}
function draw(make,p,h,W,H,d,night){
 globalThis.devicePixelRatio=d;
 const cv=createCanvas(Math.round(W*d),Math.round(H*d));cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 make(cv,{initial:h,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night,nightMix:Number(night),t:100});return cv;
}
const scenes=[['core-large',[7836696,8346122]],['merged-walk-h',[8113140,8514124]],['merged-walk-v',[8112456,8514680]],['signed-bridge',[8031240,8324204]],['satellite-large',[7521836,8179300]],['dispersed-large',[7887174,8097948]]];
test('real signed ground complete original Canvas preserved at 24 cardinal views',()=>{
 let culled=0,bridge=0,kept=0;
 for(const [name,p]of scenes){
  assert.ok(lawful(p),name);
  for(const h of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const counts=tileCulls(p,h);assert.ok(counts.measured>0);culled+=counts.culled;bridge+=counts.bridgeBank;kept+=counts.kept;
   const a=draw(before.perspectiveView,p,h,390,844,1.5,false),b=draw(renderer.perspectiveView,p,h,390,844,1.5,false);
   assert.deepEqual(data(a),data(b),name+' '+h);
  }
 }
 assert.equal(culled,72);assert.equal(bridge,12);assert.ok(kept>0);
});
test('real diagonal phone and night desktop signed ground exact, original bridge banks excluded from early exit',()=>{
 let culled=0,bridge=0;
 for(const [name,p]of [scenes[0],scenes[1],scenes[3],scenes[4]]){
  assert.ok(lawful(p));
  for(const [h,W,H,d,night]of [[Math.PI/4,800,600,1,true],[-3*Math.PI/4,390,844,1.5,false]]){
   const counts=tileCulls(p,h);culled+=counts.culled;bridge+=counts.bridgeBank;
   const a=draw(before.perspectiveView,p,h,W,H,d,night),b=draw(renderer.perspectiveView,p,h,W,H,d,night);
   assert.deepEqual(data(a),data(b),name+' '+h);
  }
 }
 assert.equal(culled,30);assert.equal(bridge,6);
});
