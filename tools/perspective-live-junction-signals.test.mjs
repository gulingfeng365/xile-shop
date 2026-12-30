import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile,districtWindow} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {metre,coreX,coreY,coreI,coreJ,localLane,streetTrafficPace} from '../site/city2d-grid.js';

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





import {junctionLights} from '../site/city2d-streets.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {groundPitch,heightFactor} from '../site/city2d-projection.js';
const rise=heightFactor(groundPitch);
const signalFixtures=[{i:9337,j:11592,key:241469105},{i:9399,j:11585,key:241323364}];
function sourceSignals(tile,lights){
 const out=[];let transform=[0,0],stack=[],group=null,color,shape=null;
 const point=(x,y)=>[x+transform[0],y+transform[1]];
 const take=(x,y,w,h)=>{if(group&&color==='#495146')group.base=[...point(x,y),w,h]};
 junctionLights({save(){stack.push(transform.slice());if(stack.length===2)out.push(group={lenses:[]})},restore(){transform=stack.pop();if(stack.length!==2)group=null},translate(x,y){transform[0]+=x;transform[1]+=y},
 set fillStyle(v){color=v},get fillStyle(){return color},beginPath(){shape=null},roundRect(...args){shape={rect:args}},fillRect(...args){take(...args)},
 arc(x,y,r){shape={arc:[x,y,r]}},fill(){if(shape?.rect)take(...shape.rect);if(shape?.arc&&group){const [x,y,r]=shape.arc;group.lenses.push({color,point:point(x,y),radius:r})}}
 },tile,undefined,lights);
 return out;
}
function signalRows(f,tile,lights,make=perspectiveView,provide=true){
 globalThis.devicePixelRatio=1;const rows=[];let path=[],paths=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[];paths=[]},lineTo(...q){path.push(q)},moveTo(...q){if(path.length)paths.push(path.slice());path=[q]},closePath(){if(path.length)paths.push(path.slice());path=[]},
  fill(){for(const p of paths)rows.push({color,points:p});if(path.length)rows.push({color,points:path.slice()})},stroke(){}
 };
 const cv={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 const opts={x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:false,t:100};
 if(provide)opts.signalAt=t=>t===tile?lights:null;
 make(cv,{initial:f.heading,figure(){},canSee:()=>true}).frame(opts);return rows;
}
function phases(node){
 const a=instruction(node,0,[],[],0).lights,b=instruction(node,250000/streetTrafficPace,[],[],5000/streetTrafficPace).lights,all=instruction(node,50000,[{key:node.key,at:0,until:1000000,mode:'东西放行'}],[],1000).lights;
 const amber=instruction(node,90000/streetTrafficPace,[],[],1800/streetTrafficPace).lights;
 assert.deepEqual(a,[2,0]);assert.deepEqual(b,[0,2]);assert.deepEqual(all,[0,0]);assert.deepEqual(amber,[1,0]);return[a,b,all,amber];
}
function signalGate(p,f){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),u=p.x-f.p[0],v=p.y-f.p[1],side=-s*u+c*v,depth=c*u+s*v;
 if(depth<near-20||depth>1000||Math.abs(side)>(depth+30)*1.2)return false;
 const corners=[];
 for(const a of [-8,8])for(const b of [-8,8])for(const z of [0,51/rise]){
  const x=u+a,y=v+b;corners.push([-s*x+c*y,z-eye,c*x+s*y]);
 }
 const sideMax=(W/2+2)/lens,topMax=(H*.45+2)/lens,bottomMax=(H-H*.45+2)/lens;
 return !(corners.every(p=>p[2]<near)||corners.every(p=>p[0]>sideMax*p[2])||
  corners.every(p=>p[0]<-sideMax*p[2])||corners.every(p=>p[1]>topMax*p[2])||
  corners.every(p=>p[1]<-bottomMax*p[2]));
}
function lensPoly(p,l,f){
 const side=p.axis===0?Math.sign(f.p[0]-p.x):Math.sign(f.p[1]-p.y);if(!side)return null;
 const z=(p.y-l.point[1])/rise,r=l.radius,points=[];
 for(let i=0;i<16;i++){const a=r*Math.cos(i*Math.PI/8),b=r/rise*Math.sin(i*Math.PI/8);
  points.push(p.axis===0?[p.x+side*2.55,p.y+a,z+b]:[p.x+a,p.y+side*2.55,z+b]);}
 return projected(points,f);
}
for(const fixture of signalFixtures.slice(0,2))test('actual YX retained native junction '+fixture.i+'/'+fixture.j+' renders the original four signal posts with the current shared phase',()=>{
 const t=get(fixture),node=installation(t),g=layout(t);assert.equal(t.key,fixture.key);assert.ok(node?.signal&&g.signal&&!t.rebuild);
 assert.deepEqual(districtWindow(t.x+g.cx,t.y+g.cy),['YD-XL-XLC-YX']);
 const choices=phases(node),helper=renderer.nativeSignalArtwork,local=(x,y)=>[t.x+g.cx+x,t.y+g.cy+y];
 const views=[{p:local(106,90),heading:Math.PI},{p:local(90,106),heading:-Math.PI/2},{p:local(106,-90),heading:Math.PI/2},{p:local(-106,90),heading:0}];
 let tested=0,axes=new Set();
 for(const lights of choices){
  const original=sourceSignals(t,lights);assert.equal(original.length,4);
  // The old renderer has no helper but the independent source still
  // gives exact world coordinates and colors to reproduce its failure.
  const posts=helper?helper(t,lights):original.map(p=>{const x=p.base[0]+5,y=p.base[1]+3,axis=(x-t.x-g.cx)*(y-t.y-g.cy)>0?0:1;return{x,y,axis,base:{rect:p.base},lenses:p.lenses}});
  assert.equal(posts.length,4);assert.deepEqual(posts.map(p=>({base:p.base.rect,lenses:p.lenses})),original);
  for(const f of views){assert.ok(ground.clear(f.p)&&!blocker('street',...f.p,world,true));const rows=signalRows(f,t,lights);
   for(const p of posts){if(!signalGate(p,f))continue;
    for(const l of p.lenses){const points=lensPoly(p,l,f);if(!points?.length)continue;
     tested++;axes.add(p.axis);assert.ok(rows.some(q=>q.color===l.color&&same(q.points,points)),'missing original current lens '+l.color);
    }
   }
  }
 }
 assert.ok(tested>30&&axes.size===2);
 if(helper){assert.equal(helper(t,choices[2]),helper(t,choices[2]));assert.notEqual(helper(t,choices[0]),helper(t,choices[2]))}
 const noPhase=signalRows(views[0],t,null,perspectiveView,false);
 assert.ok(!noPhase.some(q=>['#ff684d','#ffdc68','#7df3ad','#556157'].includes(q.color)),'no invented phase without current rule');
});
test('actual retained wide junction and signed/park/closed negatives keep original signal ownership',()=>{
 const t=world.at(9404*width,originY(11561)),node=installation(t);assert.ok(t.fourLane&&node?.signal);
 const lights=phases(node)[0],helper=renderer.nativeSignalArtwork;assert.equal(typeof helper,'function');
 const a=helper(t,lights),source=sourceSignals(t,lights);assert.equal(a.length,4);
 assert.deepEqual(a.map(p=>({base:p.base.rect,lenses:p.lenses})),source);
 const park=world.at(7844340,8347863),signed=world.at(9405*width,originY(11561));
 assert.equal(installation(park),undefined);assert.equal(installation(signed),undefined);
 assert.deepEqual(helper(park,lights),[]);assert.deepEqual(helper(signed,lights),[]);
 assert.deepEqual(helper({...t,network:{closed:1}},lights),[]);assert.deepEqual(helper({...t,network:{tunnel:true}},lights),[]);
 assert.deepEqual(helper(t,[2,9]),[]);assert.deepEqual(helper(t,null),[]);
});
test('actual city draw passes the same existing overhead rule or exact authoritative roadTime, never the drawing clock',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const m=src.match(/const signalAt=tile=>\{[\s\S]*?\n   \};/);assert.ok(m);
 const provider=new Function('installation','rules','streetInstruction','streetEventsNow','roadTime',m[0]+'return signalAt;');
 const t=get(signalFixtures[0]),q=get(signalFixtures[1]),node=installation(t),roadTime=5000/streetTrafficPace,events=[],cached={lights:[2,0]};
 let seen=0;const signalAt=provider(installation,new Map([[t,cached]]),(n,e,r)=>{assert.equal(n.key,installation(q).key);assert.equal(e,events);assert.equal(r,roadTime);seen++;return instruction(n,r*50,[],e,r)},events,roadTime);
 assert.equal(signalAt(t),cached.lights);assert.equal(seen,0);assert.deepEqual(signalAt(q),[0,2]);assert.equal(seen,1);
 assert.equal(signalAt(world.at(7844340,8347863)),null);assert.equal(seen,1);
 assert.match(src,/streetModelsHistorical:perspectiveStreetModelsHistorical,signalAt,/);
});
test('actual retained tall Apricot building occludes the original signal in the shared eye render order',()=>{
 const tile=get(signalFixtures[1]),lot=tile.lots.find(l=>l.name==='杏花学园科创中心1号楼');assert.ok(lot?.use);
 const solid=renderer.buildingSolid(tile,lot),f={p:[7895300,8341190]},lights=[2,0];
 assert.ok(ground.clear(f.p)&&!blocker('street',...f.p,world,true));
 const post=renderer.nativeSignalArtwork(tile,lights).find(p=>p.x===7895490&&p.y===8341554);assert.ok(post);
 f.heading=Math.atan2(post.y-f.p[1],post.x-f.p[0]);const lens0=post.lenses[2],z=(post.y-lens0.point[1])/rise;
 assert.ok(solid.height>z);
 assert.ok(Array.from({length:30},(_,i)=>(i+1)/31).some(a=>{
  const x=f.p[0]+(post.x-f.p[0])*a,y=f.p[1]+(post.y-f.p[1])*a,h=eye+(z-eye)*a;
  return x>solid.x&&x<solid.x+solid.width&&y>solid.y&&y<solid.y+solid.depth&&h<solid.height;
 }));
 const points=lensPoly(post,lens0,f),rows=signalRows(f,tile,lights),i=rows.findIndex(q=>q.color===lens0.color&&same(q.points,points));
 assert.ok(i>=0);
 const center=points.reduce((p,q)=>[p[0]+q[0]/points.length,p[1]+q[1]/points.length],[0,0]);
 // Near building walls are drawn later than the signal face. This is
 // the pre-existing depth order, not a new visibility or collision rule.
 assert.ok(rows.slice(i+1).some(q=>typeof q.color==='string'&&q.points.length>=3&&contains(q.points,center)&&!['#ff684d','#ffdc68','#7df3ad','#556157'].includes(q.color)));
});