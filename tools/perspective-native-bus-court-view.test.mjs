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
async function originalRenderer(){
 const url=new URL('../site/city2d-perspective.js',import.meta.url);let source=readFileSync(url,'utf8');
 const old="    if(region.every(p=>p[2]<near)||region.every(p=>p[2]>1100)||\n       region.every(p=>p[0]>(p[2]+8)*1.2)||region.every(p=>p[0]<-(p[2]+8)*1.2))return;\n    // Paint the same four zebra groups, centre gaps and approach-only\n    // bars, keeping the original dimensions and one-unit round corners.\n    for(const group of ordinary.groups){",next="    const outside=region.every(p=>p[2]<near)||region.every(p=>p[2]>1100)||\n       region.every(p=>p[0]>(p[2]+8)*1.2)||region.every(p=>p[0]<-(p[2]+8)*1.2);\n    // The original bus court lies well west of the junction. If the\n    // junction alone is offscreen, still draw that actual independent\n    // surface below in its original overlay order.\n    if(outside&&!tile.busCourt)return;\n    // Paint the same four zebra groups, centre gaps and approach-only\n    // bars, keeping the original dimensions and one-unit round corners.\n    if(!outside)for(const group of ordinary.groups){";
 assert.equal(source.split(next).length,2);
 source=source.replace(next,old).replace(/from '((?:\.\/)[^']+)'/g,(_,path)=>"from '"+new URL(path,url).href+"'");
 return import('data:text/javascript;base64,'+Buffer.from(source,'utf8').toString('base64'));
}
const before=await originalRenderer();
const fixtures=[[9403,11569,240990104],[9415,11569,240990116],[9427,11569,240990128],[9439,11569,240990140],[9463,11581,241240112]];
test('five real native bus courts remain visible while original junction itself is behind camera',()=>{
 for(const [i,j,key] of fixtures){
  const t=world.at(i*width,originY(j)),m=renderer.nativeUrbanMarks(t);assert.equal(t.key,key);assert.ok(t.busCourt&&m&&!t.rebuild);
  const p=[t.x+200,t.y+290],h=Math.PI;assert.ok(lawful(p));assert.ok(t.x+m.cx-130>p[0]);assert.deepEqual(districtWindow(...p),['YD-XL-XLC-YX']);
  const old2D=blockArt(t,true,1),old=img(before.perspectiveView,p,h),after=img(renderer.perspectiveView,p,h);
  for(const y of [250,265,278,285,290,298,312,350]){
   const q=[t.x+80,t.y+y],pt=projected(p,q,h,.153),rgb=y<=290?[227,207,172,255]:y===298?[243,222,160,255]:[85,113,108,255];
   assert.deepEqual(pixel(old2D,80,y),rgb);
   assert.notDeepEqual(pixel(old,...pt),rgb);assert.deepEqual(pixel(after,...pt),rgb);
   assert.equal(onRoad(t,...q),y>=298);assert.equal(pedestrianRoadPlace(t,...q),y>=298?'road':null);
  }
 }
});
test('original bus-court front-facing approach, actual ordinary and back-facing no-bus scene unchanged',()=>{
 for(const [i,j,key] of fixtures){
  const t=world.at(i*width,originY(j)),p=[t.x+180,t.y+212],q=[t.x+180,t.y+312],h=Math.PI/2;
  assert.equal(t.key,key);assert.ok(lawful(p));
  const a=img(before.perspectiveView,p,h),b=img(renderer.perspectiveView,p,h);
  assert.deepEqual(data(a),data(b));assert.deepEqual(pixel(b,...projected(p,q,h,.153)),[85,113,108,255]);
 }
 const t=world.at(9337*width,originY(11592)),{cx,cy}=layout(t);assert.ok(!t.busCourt);
 for(const [p,h] of [[[t.x+cx+106,t.y+cy+90],-Math.PI/2],[[t.x+180,t.y+290],Math.PI]]){
  assert.ok(lawful(p));const a=img(before.perspectiveView,p,h),b=img(renderer.perspectiveView,p,h);assert.deepEqual(data(a),data(b))
 }
});
