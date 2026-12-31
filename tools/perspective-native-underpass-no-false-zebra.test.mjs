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




import {roadCenter,pedestrianRoadPlace,onRoad,layout} from '../site/city2d-streets.js';
import {roadDetails} from '../site/city2d-network.js';
import {boulevard} from '../site/city2d-boulevard.js';
import {railAxes,stationing,railProfile} from '../site/city2d-hubs.js';
import {paintAlignment} from '../site/city2d-terminal.js';
import {camera} from '../site/city2d-orbit.js';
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
function profile(r,p,zoom=.68){
 const scale=Math.max(Math.min(2.15,Math.max(W/840,H/560,.93))*zoom,Math.max(W/1280,H/960));
 const cam=camera(0,...p,W,H,scale,W/2-p[0]*scale,H/2-p[1]*scale,true),blocks=[];
 for(let j=row(Math.max(world.top,cam.top));j<=row(cam.bottom);j++)for(let i=column(Math.max(0,cam.left));i<=column(cam.right);i++){
  const t=world.at(i*width,originY(j));if(t)blocks.push(t)
 }
 const at=stationing(r,...p),prof=railProfile(r,blocks,at-2000,at+2000,true);
 return{...prof,cam,blocks,at};
}

test('actual signed native underpass has no painted pedestrian zebra at either side',()=>{
 const t=world.at(9405*width,originY(11583)),cy=t.dy+280,cx=roadCenter(t,cy);
 assert.equal(t.key,241281712);assert.equal(t.network.tunnel,true);
 const ground2D=createCanvas(840,720),c=ground2D.getContext('2d');boulevard(c,t,true);roadDetails(c,t);
 for(const side of [-1,1])for(const k of [-3,-2,-1,1,2,3]){
  const u=cx+side*174,v=cy+k*18,q=[t.x+u,t.y+v],offset=side===-1&&k===3?[-210,-140]:[0,250],p=[q[0]+offset[0],q[1]+offset[1]],h=Math.atan2(-offset[1],-offset[0]);
  assert.equal(pedestrianRoadPlace(t,...q),'road');assert.equal(onRoad(t,...q),true);assert.equal(lawful(q),false);assert.ok(lawful(p));
  assert.deepEqual(pixel(ground2D,u,v),[110,122,115,255]);
  const cv=img(renderer.perspectiveView,p,h),pt=projected(p,q,h);
  const rgb=pixel(cv,...pt);
  console.log('underpass',side,k,JSON.stringify(rgb));
  assert.deepEqual(rgb,[109,119,115,255]);
 }
});
test('ordinary real zebra remains present and walkable at its original measured scene',()=>{
 const t=world.at(9337*width,originY(11592)),{cx,cy}=layout(t);
 assert.equal(t.key,241469105);const m=renderer.nativeUrbanMarks(t);assert.ok(m);
 const p=[t.x+cx+106,t.y+cy+90],h=-Math.PI/2;assert.ok(lawful(p));
 const cv=img(renderer.perspectiveView,p,h);let lit=0;
 for(const {rect:[x,y,w,h0]} of m.groups[0]){
  const q=[x+w/2,y+h0/2];assert.equal(pedestrianRoadPlace(t,...q),'zebra');
  if(q[1]>p[1]-35||Math.abs(q[0]-p[0])>Math.abs(q[1]-p[1])*.35)continue;
  const pp=projected(p,q,h);if(pp[0]<0||pp[1]<0||pp[0]>=cv.width||pp[1]>=cv.height)continue;
  const rgb=pixel(cv,...pp);
  if(rgb[0]>=247&&rgb[1]>=236&&rgb[2]>=205)lit++;
 }
 console.log('ordinary legal zebra actual lit samples',lit);assert.ok(lit>0)
});
test('original elevated rail bridge remains painted and covered rail remains excluded',()=>{
 for(const [name,pos,p,h] of [
 ['G102',77720,[7827262.696056139,8305192.928323679],2.1275716626094523],
 ['G102',2160,[7891120.519569377,8345588.395311698],-Math.PI/2]
 ]){
 const r=railAxes.find(q=>q.name===name),pr=profile(r,p),q=r.at(pos),rows=[],cv=createCanvas(W*d|0,H*d|0),c=cv.getContext('2d');c.scale(d,d);pr.cam.apply(c);paintAlignment(c,r,pr.surface,pr.piers,pr.underpasses,rows);
 const eye=img(renderer.perspectiveView,p,h,rows);
 if(pos===77720){assert.ok(rows.length>0);assert.deepEqual(pixel(eye,...projected(p,[q.x,q.y],h,180)),[115,102,84,255]);}
 else{assert.equal(rows.length,0);assert.deepEqual(data(eye),data(img(renderer.perspectiveView,p,h,[])));}
 }
});
