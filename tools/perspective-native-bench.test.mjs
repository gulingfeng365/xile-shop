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
import {streetBench,reachableStreetBench} from '../site/city2d-geometry.js';
const fixtures=[[9337,11592,241469105],[9338,11593,1],[9403,11585,241323368],[9405,11570,241010935],[9417,11572,241052605]];
const sweep=(x,y,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
 return Array.from({length:n+1},(_,k)=>lawful([x+(u-x)*k/n,y+(v-y)*k/n])).every(Boolean);
};
test('five real original interactable benches retain same signed footprint and reachable seat',()=>{
 for(const [i,j,key] of fixtures){
  const t=world.at(i*width,originY(j)),bench=streetBench(t);assert.equal(t.key,key);assert.ok(bench);
  const [a,b,w,h]=bench.box;assert.deepEqual([w,h],[60,13]);
  const q=[t.x+bench.u,t.y+b+h/2],s=[t.x+bench.u,t.y+bench.front+14];
  assert.deepEqual(districtWindow(...q),['YD-XL-XLC-YX']);
  assert.ok(['metal','stone'].includes(blocker('street',...q,world,true)));
  assert.equal(reachableStreetBench(world,...s,sweep)?.id,bench.id);
  const p0=[q[0]-70,q[1]],h0=0;assert.ok(lawful(p0));
  const cv=img(renderer.perspectiveView,p0,h0);
  assert.deepEqual(pixel(cv,...projected(p0,q,h0,9)),[234,159,80,255]);
  if(key===241469105||key===1){
   const p=[q[0],q[1]-70],h=Math.PI/2;assert.ok(lawful(p));
   const old=blockArt(t,false,1);
   assert.deepEqual(pixel(old,bench.u,t.dy+180),[234,159,80,255]);
   assert.deepEqual(pixel(img(renderer.perspectiveView,p,h),...projected(p,q,h,9)),[174,99,57,255]);
  }
 }
});
test('real neighboring signed building covers original bench from legal outside viewpoint',()=>{
 const t=world.at(9403*width,originY(11585)),n=world.at(9403*width,originY(11584)),lot=n.lots.find(l=>l.plotId==='road-965210156'),bench=streetBench(t);
 assert.ok(lot&&bench);assert.deepEqual(renderer.buildingSolid(n,lot),{x:7898534,y:8340494,width:220,depth:224,height:285.49513548336574,levels:3});
 const q=[t.x+bench.u,t.y+bench.box[1]+bench.box[3]/2],p=[7898650.794838851,8340386.104956479],h=1.601686870461777;assert.ok(lawful(p));
 const cv=img(renderer.perspectiveView,p,h);assert.deepEqual(pixel(cv,...projected(p,q,h,9)),[118,164,164,255]);
});
test('court with no real bench retains no visible invented object and existing original paving',()=>{
 const t=world.at(9403*width,originY(11569)),p=[t.x+180,t.y+212],h=Math.PI/2;assert.equal(streetBench(t),null);assert.ok(lawful(p));
 const cv=img(renderer.perspectiveView,p,h);assert.deepEqual(pixel(cv,...projected(p,[t.x+180,t.y+312],h,.153)),[85,113,108,255]);
});
test('mixed cached geometry with no optional streetBench export does not break the original renderer',async()=>{
 const base=new URL('../site/city2d-perspective.js',import.meta.url);
 let source=readFileSync(base,'utf8');
 const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s,'utf8').toString('base64');
 const geometry=new URL('./city2d-geometry.js',base).href;
 const shim=dataURL("export {furniture,shelves,trees} from '"+geometry+"';");
 source=source.replace(/from '((?:\.\/)[^']+)'/g,(_,path)=>"from '"+(path.startsWith('./city2d-geometry.js')?shim:new URL(path,base).href)+"'");
 const mixed=await import(dataURL(source)),t=world.at(9337*width,originY(11592)),b=streetBench(t),q=[t.x+b.u,t.y+b.box[1]+b.box[3]/2],p=[q[0]-70,q[1]],h=0;
 assert.deepEqual(pixel(img(mixed.perspectiveView,p,h),...projected(p,q,h,9)),[235,217,183,255]);
});
