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

import {perspectiveView,nativeParkArtwork} from '../site/city2d-perspective.js';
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












import {blockArt} from '../site/city2d-art.js';
import {driveWater} from '../site/city2d-drive-ground.js';
const tile=world.at((coreI+1)*width,originY(coreJ+1));
const at=(x,y)=>[tile.x+x,tile.y+y],names=['入口','银杏坡','湖心桥','风铃亭'];
assert.equal(tile.key,121);assert.ok(tile.lake&&!tile.rebuild);
assert.deepEqual(districtWindow(...at(420,343)),['YD-XL-XLC-YX']);
assert.deepEqual(tile.water,[420,343,212,119]);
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

function sourceArt(){
 const strokes=[],ellipses=[],portals=[],stack=[];let transform=[0,0,0],fillStyle,strokeStyle,lineWidth,path=[],ellipse;
 const point=(x,y)=>[transform[0]+x*Math.cos(transform[2])-y*Math.sin(transform[2]),transform[1]+x*Math.sin(transform[2])+y*Math.cos(transform[2])];
 const brush={scale(){},save(){stack.push([...transform])},restore(){transform=stack.pop()},
  translate(x,y){const p=point(x,y);transform[0]=p[0];transform[1]=p[1]},rotate(a){transform[2]+=a},
  set fillStyle(v){fillStyle=v},get fillStyle(){return fillStyle},set strokeStyle(v){strokeStyle=v},get strokeStyle(){return strokeStyle},set lineWidth(v){lineWidth=v},get lineWidth(){return lineWidth},
  beginPath(){path=[];ellipse=null},moveTo(x,y){path=[point(x,y)]},lineTo(x,y){path.push(point(x,y))},closePath(){if(path.length)path.push(path[0])},
  ellipse(x,y,w,h){ellipse=[...point(x,y),w,h]},roundRect(){},fill(){if(ellipse&&ellipse[2]>200)ellipses.push({color:fillStyle,ellipse})},
  fillRect(x,y,w,h){if(stack.length&&['#988761','#6c7874','#f6c663'].includes(fillStyle))portals.push({color:fillStyle,corners:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(p=>point(...p))})},
  stroke(){if(['#93ad62','#f4dbac','#dbbd87'].includes(strokeStyle))strokes.push({color:strokeStyle,width:lineWidth,path:[...path]})},fillText(){}
 };
 const old=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>brush})};
 try{blockArt(tile,true,1)}finally{globalThis.document=old}
 return{strokes,ellipses,portals};
}
const source=sourceArt(),views=names.flatMap(k=>[0,Math.PI/2,Math.PI,-Math.PI/2].map(heading=>({p:tile.stops[k].slice(0,2),heading})));
function band(a,b,w,z){
 const [u,v]=at(...a),[x,y]=at(...b),dx=x-u,dy=y-v,d=Math.hypot(dx,dy),l=-dy*w/(2*d),t=dx*w/(2*d);
 return [[u+l,v+t,z],[x+l,y+t,z],[x-l,y-t,z],[u-l,v-t,z]];
}
function matches(rows,color,points){return rows.some(q=>q.color===color&&same(q.points,points))}
test('real retained YX park has all four original lake-side public stops and physical water/land unchanged',()=>{
 assert.deepEqual(names.map(k=>tile.stops[k].slice(0,2)),[[174,493],[174,213],[532,178],[660,437]].map(p=>at(...p)));
 for(const k of names){const q=tile.stops[k].slice(0,2);assert.ok(ground.clear(q));assert.equal(blocker('street',...q,world,true),undefined);assert.ok(!driveWater(tile,...q))}
 const center=at(420,343),nearWet=at(631,343),outside=at(633,343);
 for(const q of [center,nearWet]){assert.ok(driveWater(tile,...q)&&lakeFooting(tile,...q));assert.equal(blocker('street',...q,world,true),'water')}
 assert.ok(!driveWater(tile,...outside)&&!lakeFooting(tile,...outside));
 assert.equal(source.ellipses.find(q=>q.color==='#579998').ellipse.join(),tile.water.join());
});
test('actual old top-down park ring, four surface approaches and spur match eye ground; no fake surface through-road',()=>{
 assert.equal(source.strokes.length,8);
 let visible=0,phantom=0;
 for(const f of views){const {rows}=draw(f);
  for(const {color,width,path} of source.strokes)for(let i=1;i<path.length;i++){
   const p=projected(band(path[i-1],path[i],width,.10),f);if(!p?.length)continue;
   visible++;assert.ok(matches(rows,color,p),'original park walkway missing '+JSON.stringify({color,width,segment:path.slice(i-1,i+1)}))
  }
  const cy=tile.dy+280;
  for(let a=0;a<840;a+=48){
   const p=projected(rectPoints([tile.x+a,tile.y+cy-localLane,Math.min(48,840-a),2*localLane],.10),f);if(!p?.length)continue;
   phantom++;assert.equal(matches(rows,'#6d7773',p),false,'generic through-road still painted through pedestrian park');
  }
 }
 assert.ok(visible>80&&phantom>40);
});
test('original four underground approach mouths are visible without drawing road beyond them',()=>{
 assert.equal(source.portals.filter(r=>r.color==='#988761').length,4);assert.equal(source.portals.filter(r=>r.color==='#6c7874').length,4);
 let seen=0;
 for(const f of views){const {rows}=draw(f);
  for(const {color,corners} of source.portals){
   if(color==='#f6c663')continue;
   const p=projected(corners.map(q=>[...at(...q),.39]),f);if(!p?.length)continue;
   seen++;assert.ok(matches(rows,color,p),'original tunnel mouth not shown '+JSON.stringify(corners));
  }
 }
 assert.ok(seen>10);
});
test('real physical lake ellipse and its original dry rim colors have the matching first-person projection',()=>{
 const expected=source.ellipses.filter(q=>['#8eae62','#f4d894','#579998','#77babc'].includes(q.color));assert.equal(expected.length,4);
 let seen=0;
 for(const f of views){const {rows}=draw(f);
  for(const {color,ellipse:[a,b,rx,ry]} of expected){
   const p=projected(Array.from({length:96},(_,i)=>[...at(a+rx*Math.cos(i*Math.PI/48),b+ry*Math.sin(i*Math.PI/48)),.35]),f);
   if(!p?.length)continue;seen++;assert.ok(matches(rows,color,p),'original lake contour missing '+color);
  }
 }
 assert.ok(seen>20);
});
test('ordinary adjacent real tile is not a lake park and retains original roadway',()=>{
 const n=world.at(tile.x-420,tile.y+440);assert.ok(n&&!n.lake&&!n.rebuild);
 const f={p:[n.x+420,n.y+440],heading:Math.PI},{rows}=draw(f);assert.ok(rows.some(q=>q.color==='#747f77'));
 const p=projected(rectPoints([tile.x,tile.y+380,81,120],.39),f);assert.equal(p,null,'park entrance must be behind the control camera');
});
test('same native park geometry reuses cached artwork, changed local geometry is recomputed',()=>{
 const local={...tile,water:tile.water.slice(),stops:{...tile.stops}},a=nativeParkArtwork(local);
 assert.equal(nativeParkArtwork(local),a);assert.equal(a.portals.length,4);assert.ok(a.portals.every(p=>p.rows.length>20));
 local.water[2]+=1;const b=nativeParkArtwork(local);assert.notEqual(a,b);assert.equal(nativeParkArtwork(local),b);
 assert.equal(b.water[2].points[0][0]-a.water[2].points[0][0],1);
});