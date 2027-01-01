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
import {blockArt} from '../site/city2d-art.js';
import {districtWindow} from '../site/city2d-rebuild-world.js';
globalThis.document={createElement(name){assert.equal(name,'canvas');return createCanvas(1,1)}};
const fixtures=[[9403,11569,240990104],[9415,11569,240990116],[9427,11569,240990128],[9439,11569,240990140],[9463,11581,241240112]];
const samples=[[180,312,[85,113,108,255],true],[180,350,[85,113,108,255],true],[180,265,[227,207,172,255],false],[30,312,[255,243,206,255],true],[290,312,[255,243,206,255],true],[180,298,[243,222,160,255],true],[180,365,[243,222,160,255],true]];
test('five actual retained native bus courts have original departure asphalt and waiting pavement',()=>{
 for(const [i,j,key] of fixtures){
  const t=world.at(i*width,originY(j));assert.equal(t.key,key);assert.ok(t.busCourt&&!t.rebuild);assert.ok(t.boxes.some(q=>q[4]==='dispatch'&&q[0]===228&&q[1]===245));
  assert.deepEqual(districtWindow(t.x+180,t.y+312),['YD-XL-XLC-YX']);const old2D=blockArt(t,true,1);
  for(const [x,y,rgb,road]of samples){
   const q=[t.x+x,t.y+y],p=[q[0],q[1]-100],h=Math.PI/2;
   assert.ok(lawful(p));assert.equal(onRoad(t,...q),road);assert.equal(pedestrianRoadPlace(t,...q),road?'road':null);
   assert.deepEqual(pixel(old2D,x,y),rgb);
   const cv=img(renderer.perspectiveView,p,h);assert.deepEqual(pixel(cv,...projected(p,q,h,.153)),rgb);
  }
  const q=[t.x+330,t.y+265],p=[q[0],q[1]-100],h=Math.PI/2;
  assert.ok(lawful(p));assert.equal(onRoad(t,...q),false);
  assert.deepEqual(pixel(img(renderer.perspectiveView,p,h),...projected(p,q,h,.153)),[235,217,183,255]);
 }
});
test('the actual right-side departure lane retains width at a lawful signed camera',()=>{
 const t=world.at(9463*width,originY(11581)),q=[t.x+350,t.y+329],p=[q[0],q[1]-100],h=Math.PI/2;
 assert.ok(lawful(p));assert.equal(onRoad(t,...q),true);
 assert.deepEqual(pixel(blockArt(t,true,1),350,329),[85,113,108,255]);
 assert.deepEqual(pixel(img(renderer.perspectiveView,p,h),...projected(p,q,h,.153)),[85,113,108,255]);
});
test('ordinary original crossing remains visible; no fictional bus surface on its tile',()=>{
 const t=world.at(9337*width,originY(11592)),{cx,cy}=layout(t);assert.equal(t.key,241469105);assert.ok(!t.busCourt);
 const p=[t.x+cx+106,t.y+cy+90],h=-Math.PI/2,m=renderer.nativeUrbanMarks(t);assert.ok(lawful(p));assert.ok(m);
 const cv=img(renderer.perspectiveView,p,h);let lit=0;
 for(const {rect:[x,y,w,h0]} of m.groups[0]){
  const q=[x+w/2,y+h0/2];assert.equal(pedestrianRoadPlace(t,...q),'zebra');if(q[1]>p[1]-35||Math.abs(q[0]-p[0])>Math.abs(q[1]-p[1])*.35)continue;
  const pp=projected(p,q,h);if(pp[0]<0||pp[1]<0||pp[0]>=cv.width||pp[1]>=cv.height)continue;
  const rgb=pixel(cv,...pp);if(rgb[0]>=247&&rgb[1]>=236&&rgb[2]>=205)lit++;
 }
 assert.equal(lit,16);
});
