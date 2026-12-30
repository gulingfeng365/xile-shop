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
const fixtures=[[9403,11569,240990104],[9415,11569,240990116],[9463,11581,241240112]];
test('actual native dispatch collision boxes are now visible from three existing lawful perspectives',()=>{
 for(const [i,j,key] of fixtures){
  const t=world.at(i*width,originY(j)),q=[t.x+268,t.y+258];
  assert.equal(t.key,key);assert.ok(t.busCourt&&!t.rebuild);
  assert.deepEqual(districtWindow(...q),['YD-XL-XLC-YX']);
  assert.deepEqual(t.boxes.filter(q=>q[4]==='dispatch'),[[228,245,80,26,'dispatch']]);
  assert.equal(blocker('street',...q,world,true),'metal');
  assert.ok(!t.lots.some(l=>l.plotId==='dispatch'+key));
  assert.deepEqual(t.stops['dispatch'+key].slice(0,2),[t.x+268,t.y+283]);
  const over=blockArt(t,false,1);
  assert.deepEqual(pixel(over,268,218),[21,63,66,255]);
  assert.deepEqual(pixel(over,233,265),[35,100,84,255]);
  for(const [dx,dy]of [[-110,0],[0,-100],[-100,-64]]){
   const p=[q[0]+dx,q[1]+dy];assert.ok(lawful(p));
   const h=Math.atan2(-dy,-dx),cv=img(renderer.perspectiveView,p,h);
   assert.deepEqual(pixel(cv,...projected(p,q,h,13)),[35,100,84,255]);
   assert.deepEqual(pixel(cv,...projected(p,q,h,26)),[21,63,66,255]);
  }
 }
});
test('existing actual neighboring building fully occludes the original dispatch room',()=>{
 const t=world.at(9403*width,originY(11569)),n=world.at(9403*width,originY(11568)),lot=n.lots.find(l=>l.plotId==='road-963877100'),q=[t.x+268,t.y+258];
 assert.ok(lot);assert.deepEqual(renderer.buildingSolid(n,lot),{x:7898534,y:8328974,width:220,depth:224,height:285.49513548336574,levels:3});
 const p=[7898607.336869344,8328869.076476954],h=1.4033645483241826;assert.ok(lawful(p));
 const cv=img(renderer.perspectiveView,p,h);assert.deepEqual(pixel(cv,...projected(p,q,h,13)),[118,164,164,255]);
});
test('real ordinary intersection has no invented dispatch collision object or visual',()=>{
 const t=world.at(9337*width,originY(11592)),{cx,cy}=layout(t);
 assert.equal(t.key,241469105);assert.ok(!t.busCourt);assert.ok(!t.boxes.some(q=>q[4]==='dispatch'));
 const p=[t.x+cx+106,t.y+cy+90],h=-Math.PI/2,m=renderer.nativeUrbanMarks(t);assert.ok(lawful(p));assert.ok(m);
 const cv=img(renderer.perspectiveView,p,h);let lit=0;
 for(const {rect:[x,y,w,h0]} of m.groups[0]){
  const q=[x+w/2,y+h0/2];assert.equal(pedestrianRoadPlace(t,...q),'zebra');if(q[1]>p[1]-35||Math.abs(q[0]-p[0])>Math.abs(q[1]-p[1])*.35)continue;
  const pp=projected(p,q,h);if(pp[0]<0||pp[1]<0||pp[0]>=cv.width||pp[1]>=cv.height)continue;
  const rgb=pixel(cv,...pp);if(rgb[0]>=247&&rgb[1]>=236&&rgb[2]>=205)lit++;
 }
 assert.equal(lit,16);
});
