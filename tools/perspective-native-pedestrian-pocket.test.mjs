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
const pairs=[[9417,11572,241052605,1],[9417,11573,241073434,-1],[9412,11573,241073429,1],[9412,11574,241094258,-1]];
function overhead(t){
 const cv=createCanvas(840,720),c=cv.getContext('2d');streetSurface(c,t);roadDetails(c,t);return cv;
}
test('actual original two paired native pedestrian pockets retain original paved material',()=>{
 for(const [i,j,key,direction] of pairs){
  const t=world.at(i*width,originY(j)),{cy}=layout(t);assert.equal(t.key,key);assert.equal(t.network.closed,direction);
  const q=[t.x+426,t.y+cy+direction*180],p=[t.x+420,t.y+cy+direction*100],h=direction>0?Math.PI/2:-Math.PI/2;assert.ok(lawful(q));assert.ok(lawful(p));assert.equal(onRoad(t,...q),false);
  const cv=img(renderer.perspectiveView,p,h);
  for(const y of [162,170,180,191,200]){
   const p0=[q[0],t.y+cy+direction*y];assert.ok(lawful(p0));assert.equal(pedestrianRoadPlace(t,...p0),null);assert.equal(onRoad(t,...p0),false);
   const old2D=pixel(overhead(t),426,cy+direction*y);assert.deepEqual(old2D,[234,211,157,255]);assert.deepEqual(pixel(cv,...projected(p,p0,h)),old2D);
  }
 }
});
test('both directions preserve the real narrow soil, grass verge and outer non-pocket',()=>{
 for(const [i,j,key,direction] of pairs.slice(0,2)){
  const t=world.at(i*width,originY(j)),{cy}=layout(t),old=overhead(t);
  for(const [x,expected] of [[-64,[149,118,83,255]],[6,[234,211,157,255]],[64,[149,118,83,255]],[86,[167,198,107,255]],[110,null]]){
   const q=[t.x+420+x,t.y+cy+direction*176],p=[q[0],q[1]-direction*100],h=direction>0?Math.PI/2:-Math.PI/2;
   assert.ok(lawful(q));assert.ok(lawful(p));const cv=img(renderer.perspectiveView,p,h),actual=pixel(cv,...projected(p,q,h));
   if(expected){assert.deepEqual(pixel(old,420+x,cy+direction*176),expected);assert.deepEqual(actual,expected);}
   else{assert.equal(pixel(old,420+x,cy+direction*176)[3],0);assert.deepEqual(actual,[171,200,121,255]);}
  }
 }
});
test('the actual two neighboring closure tiles are continuously paved across the real boundary',()=>{
 const t=world.at(9417*width,originY(11572)),n=world.at(9417*width,originY(11573));
 assert.equal(t.network.closed,1);assert.equal(n.network.closed,-1);assert.equal(t.y+720,n.y);
 const q=[t.x+426,n.y],p=[q[0],q[1]-130],h=Math.PI/2,cv=img(renderer.perspectiveView,p,h);
 assert.ok(lawful(p));
 for(const dy of [-3,-1,1,3]){
  const a=[q[0],q[1]+dy];assert.ok(lawful(a));assert.equal(onRoad(dy<0?t:n,...a),false);
  assert.deepEqual(pixel(cv,...projected(p,a,h)),[234,211,157,255]);
 }
});
test('ordinary real native intersection still displays original crossing and no closure',()=>{
 const t=world.at(9337*width,originY(11592)),{cx,cy}=layout(t);assert.equal(t.key,241469105);assert.ok(!t.network?.closed);
 const p=[t.x+cx+106,t.y+cy+90],h=-Math.PI/2,m=renderer.nativeUrbanMarks(t);assert.ok(lawful(p));assert.ok(m);
 const cv=img(renderer.perspectiveView,p,h);let lit=0;
 for(const {rect:[x,y,w,h0]} of m.groups[0]){
  const q=[x+w/2,y+h0/2];assert.equal(pedestrianRoadPlace(t,...q),'zebra');if(q[1]>p[1]-35||Math.abs(q[0]-p[0])>Math.abs(q[1]-p[1])*.35)continue;
  const pp=projected(p,q,h);if(pp[0]<0||pp[1]<0||pp[0]>=cv.width||pp[1]>=cv.height)continue;
  const rgb=pixel(cv,...pp);if(rgb[0]>=247&&rgb[1]>=236&&rgb[2]>=205)lit++;
 }
 assert.equal(lit,16);
});
