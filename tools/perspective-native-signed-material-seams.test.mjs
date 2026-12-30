import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile,districtWindow} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {metre,coreX,coreY,coreI,coreJ,localLane} from '../site/city2d-grid.js';

import {blocker,lakeFooting} from '../site/city2d-geometry.js';

import * as renderer from '../site/city2d-perspective.js';
const {perspectiveView}=renderer;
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













import {layout,streetSurface,pedestrianRoadPlace,onRoad,roadCenter,streetZebraOffset} from '../site/city2d-streets.js';
const fixtures=[{i:9337,j:11592,key:241469105,bend:0},{i:9338,j:11593,key:1,bend:0},{i:9399,j:11585,key:241323364,bend:-5},{i:9403,j:11585,key:241323368,bend:6}];
const get=f=>world.at(f.i*width,originY(f.j));
const W=600,H=720,lens=Math.min(W*.91,H*1.28),eye=1.56*metre,near=5;
const rectPoints=([x,y,w,h],z)=>[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]];
function projected(vertices,f){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),cam=vertices.map(([x,y,z])=>{const u=x-f.p[0],v=y-f.p[1];return[-s*u+c*v,z-eye,c*u+s*v]});
 if(cam.every(q=>q[2]<near)||cam.every(q=>q[2]>1100)||cam.every(q=>q[0]>(q[2]+8)*1.2)||cam.every(q=>q[0]<-(q[2]+8)*1.2))return null;
 const pts=[];for(let i=0;i<cam.length;i++){const a=cam[i],b=cam[(i+1)%cam.length];if(a[2]>=near)pts.push(a);if((a[2]>=near)===(b[2]>=near))continue;const d=(near-a[2])/(b[2]-a[2]);pts.push([a[0]+(b[0]-a[0])*d,a[1]+(b[1]-a[1])*d,near])}
 return pts.map(([s,u,d])=>[W*.5+s*lens/d,H*.45-u*lens/d]);
}
function draw(f,make=perspectiveView){
 globalThis.devicePixelRatio=1;const rows=[],translations=[];let path=[],paths=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(...q){translations.push(q)},scale(){},arc(){},
  beginPath(){path=[];paths=[]},lineTo(...q){path.push(q)},moveTo(...q){if(path.length)paths.push(path.slice());path=[q]},closePath(){if(path.length)paths.push(path.slice());path=[]},
  fill(){for(const p of paths)rows.push({color,points:p});if(path.length)rows.push({color,points:path.slice()})},stroke(){}
 };
 const cv={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 make(cv,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:false,t:100});return{rows,translations};
}
const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
const same=(a,b)=>a.length===b.length&&a.every(p=>b.some(q=>eq(p,q)));
function contains(p,q){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [x,y]=p[i],[u,v]=p[j];if((y>q[1])!==(v>q[1])&&q[0]<(u-x)*(q[1]-y)/(v-y)+x)hit=!hit}return hit}
const projectPoint=(p,f,z)=>projected(rectPoints([p[0],p[1],.001,.001],z),f)?.[0];




const joins=[
 {i:9404,j:11559,di:1,dj:0,key:240781815,id:'street/junction-240781815/junction-240781816',side:-1},
 {i:9399,j:11565,di:0,dj:-1,key:240906784,id:'street/junction-240885955/junction-240906784',side:1},
 {i:9407,j:11565,di:0,dj:-1,key:240906792,id:'street/junction-240885963/junction-240906792',side:1}
];
function fixture(s){
 const t=world.at(s.i*width,originY(s.j)),q=world.at((s.i+s.di)*width,originY(s.j+s.dj)),{cy}=layout(t),x=t.x+(s.di<0?0:s.di>0?840:420),y=t.y+(s.dj<0?0:s.dj>0?560+t.dy:cy);
 return{t,q,x,y,vertical:!!s.dj,dir:s.di||s.dj};
}
function groupedDraw(f){
 globalThis.devicePixelRatio=1;const groups=[];let path=[],paths=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},createLinearGradient(...args){return{args,stops:[],addColorStop(...q){this.stops.push(q)}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[];paths=[]},lineTo(...q){path.push(q)},moveTo(...q){if(path.length)paths.push(path.slice());path=[q]},closePath(){if(path.length)paths.push(path.slice());path=[]},
  fill(){const rows=path.length?[...paths,path.slice()]:paths.slice();groups.push({color,rows})},stroke(){}
 };
 const cv={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(cv,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:false,t:100});return groups;
}
function originalApproach(t,vertical,dir){
 const {cy}=layout(t),end=vertical?560+t.dy:840,rows=[];
 const point=(d,p)=>[t.x+(vertical?p:d),t.y+(vertical?d:p),.1];
 for(let a=0;a<end;a+=48){
  const b=Math.min(end,a+48),i=vertical?roadCenter(t,a):cy,j=vertical?roadCenter(t,b):cy,r=localLane;
  rows.push([point(a,i-r),point(a,i+r),point(b,j+r),point(b,j-r)]);
 }
 return dir<0?rows.slice(0,3):rows.slice(-3);
}
function projectDirect(p,f){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),u=p[0]-f.p[0],v=p[1]-f.p[1],d=c*u+s*v;if(d<near)return null;
 return [W*.5+(-s*u+c*v)*lens/d,H*.45+(eye-p[2])*lens/d];
}
for(const s of joins)test('actual native-to-signed ordinary road '+s.id+' has one exact authorized common asphalt band and a continuous visual-only transition',()=>{
 const {t,q,x,y,vertical,dir}=fixture(s),helper=renderer.nativeSignedRoadSeam;assert.equal(t.key,s.key);assert.ok(q.rebuild&&renderer.nativeUrbanMarks(t));
 assert.deepEqual(districtWindow(x,y),['YD-XL-XLC-YX']);
 const p=(a,d)=>[x+s.di*d+(s.dj?a:0),y+s.dj*d+(s.di?a:0)];
 for(const a of [-71,-30,0,30,71]){assert.ok(onRoad(t,...p(a,-1))&&q.rebuild.onRoad(...p(a,1)));}
 const seg=q.rebuild.segments.find(e=>e.id===s.id);assert.ok(seg);assert.deepEqual(seg.restrictions,[]);assert.deepEqual(seg.lanes.map(l=>l.width),[72,72]);
 const f={p:p(s.side*90,-220)};f.heading=Math.atan2(y-f.p[1],x-f.p[0]);
 assert.ok(ground.clear(f.p)&&!blocker('street',...f.p,world,true));
 const groups=groupedDraw(f),expected=originalApproach(t,vertical,dir).map(p=>projected(p,f)).filter(p=>p?.length);
 assert.equal(expected.length,3);
 const match=groups.find(g=>g.color?.stops?.some(q=>q[1]==='#536562')&&expected.every(p=>g.rows.some(q=>same(p,q))));
 assert.ok(match,'missing transition for existing three original road cells');
 assert.equal(match.rows.length,expected.length);
 assert.deepEqual(match.color.stops,[[0,'#536562'],[1,'#747f77']]);
 const [a,b]=[projectDirect([...p(-72,0),.1],f),projectDirect([...p(72,0),.1],f)];assert.ok(a&&b);
 const [u,v,r,w]=match.color.args,dx=r-u,dy=w-v;
 assert.ok(Math.abs(dx*(b[0]-a[0])+dy*(b[1]-a[1]))<1e-5,'gradient normal is exactly perpendicular to the projected common edge');
 assert.ok(Math.abs(dx*(a[0]-u)+dy*(a[1]-v))<1e-5,'entire exact seam has the signed asphalt color');
 assert.equal(helper(t,q,vertical,dir)?.id,s.id);
 // Actual legal views from the signed pavement's original sidewalk and
 // the near native side; same old cell geometry after camera clipping.
 for(const [a,d] of [[s.side*156,100],[s.side*90,-30]]){
  const z={p:p(a,d)};z.heading=Math.atan2(y-z.p[1],x-z.p[0]);
  assert.ok(ground.clear(z.p)&&!blocker('street',...z.p,world,true));
  const exp=originalApproach(t,vertical,dir).map(p=>projected(p,z)).filter(p=>p?.length),g=groupedDraw(z);
  assert.ok(exp.length);
  const m=g.find(v=>v.color?.stops?.length===2&&exp.every(p=>v.rows.some(q=>same(p,q))));
  assert.ok(m&&m.rows.length===exp.length,'same visible native approach from reverse/near view');
 }
});
test('missing or nonmatching signed neighbor, restricted segment, altered lanes or wet shared edge cannot create material join',()=>{
 const {t,q,x,y,vertical,dir}=fixture(joins[0]),helper=renderer.nativeSignedRoadSeam;assert.equal(typeof helper,'function');
 assert.equal(helper(t,null,vertical,dir),null);assert.equal(helper(t,q,vertical,-dir),null);assert.equal(helper(t,q,!vertical,dir),null);
 assert.equal(helper({...t,water:[1,1,1,1]},q,vertical,dir),null);
 const bad=mut=>({...q,rebuild:{...q.rebuild,segments:q.rebuild.segments.map(s=>s.id===joins[0].id?mut(s):s)}});
 assert.equal(helper(t,bad(s=>({...s,restrictions:['no-crossing']})),vertical,dir),null);
 assert.equal(helper(t,bad(s=>({...s,lanes:s.lanes.map(l=>({...l,width:144}))})),vertical,dir),null);
 assert.equal(helper(t,bad(s=>({...s,points:s.points.map(([a,b])=>[a,b+4])})),vertical,dir),null);
 assert.equal(helper(t,{...q,rebuild:{...q.rebuild,onRoad:()=>false}},vertical,dir),null);
 assert.equal(helper(t,{...q,rebuild:{...q.rebuild,waterRects:[[0,y-q.y-70,20,140]]}},vertical,dir),null);
});
test('actual ordinary core scene with no verified signed edge remains free of transition paint',()=>{
 const f={p:[7846126,8347330],heading:-Math.PI/2},t=world.at(...f.p);assert.equal(t.key,3);assert.ok(renderer.nativeUrbanMarks(t)&&ground.clear(f.p));
 for(let j=row(f.p[1]-820);j<=row(f.p[1]+820);j++)for(let i=column(f.p[0]-820);i<=column(f.p[0]+820);i++){
  const t=world.at(i*width,originY(j)),m=renderer.nativeUrbanMarks(t);if(!m)continue;
  for(const vertical of [true,false])for(const dir of [-1,1]){
   const q=world.at(t.x+(vertical?420:dir<0?-1:841),t.y+(vertical?dir<0?-1:561+t.dy:m.cy));
   assert.equal(renderer.nativeSignedRoadSeam(t,q,vertical,dir),null);
  }
 }
 assert.ok(!groupedDraw(f).some(g=>g.color?.stops?.some(q=>q[1]==='#536562'||q[1]==='#747f77')));
});