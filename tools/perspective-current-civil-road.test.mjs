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

import {flows,roadVehicleFootprint,drawTraffic,replayRoadLevel} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {models} from '../site/city2d-vehicles.js';
import {onRoad} from '../site/city2d-streets.js';
import {createRequire} from 'node:module';
const candidate=renderer.perspectiveView,artwork=renderer.civilRoadArtwork;
let createCanvas;try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
function at(i,j){return world.at(i*width,originY(j))}
function body(v){return {...roadVehicleFootprint(v),level:replayRoadLevel(world,v),kind:v.bus?'bus':'car',route:v.route,shape:v.shape??v.style,
 bus:!!v.bus,color:v.color,brake:!!v.brake,npcOwned:!!v.npcOwned}}
function sample(i,j,t,route){
 const tile=at(i,j),v=flows(tile,t,null,new Set(),world).find(v=>v.route===route);
 assert.ok(v,'original deterministic source route');return v;
}
const wagonRoute='h11592/9337/1';
const wagon=sample(9337,11592,1000,wagonRoute),truck=sample(9399,11585,1000,'h11585/9399/-1'),
 bus=sample(9343,11585,7000,'h11585/9345/-1'),bridge=sample(9561,11561,6000,'h11561/9559/1'),
 under=sample(9405,11583,500,'v9405/11583/1');
const location=(v,dx,dy)=>[v.x+dx,v.y+dy];
function lawful(p){return ground.clear(p)&&!blocker('street',...p,world,true)}
function ray(pos,x,y){const n=Math.ceil(Math.hypot(x-pos[0],y-pos[1])/9);for(let k=1;k<n;k++)if(blocker('street',pos[0]+(x-pos[0])*k/n,pos[1]+(y-pos[1])*k/n,world))return false;return true}
function make(pos,head){
 const cv=createCanvas(Math.round(W*d),Math.round(H*d));cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 const cam=candidate(cv,{initial:head,figure(){},canSee:(u,v)=>ray(pos,u,v)});
 return{cv,paint:(rows,beam,t=100)=>{
  cam.frame({x:pos[0],y:pos[1],room:'street',world,people:[],props:[],night:false,t,civilRoadVehicles:rows,civilRoadLowBeam:beam});
  return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
 }};
}
function pixels(rows,pos,head,beam=false){return make(pos,head).paint(rows,beam)}
function diff(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
function count(a,hex){const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;let c=0;for(let i=0;i<a.length;i+=4)if(a[i]===r&&a[i+1]===g&&a[i+2]===b)c++;return c}

test('same real public street route gives original dimensions/color and current pose, not an identifier or another actor',()=>{
 assert.equal(wagon.shape,'wagon');assert.equal(wagon.color,'#bc9480');
 const route=body(wagon),[v]=artwork([route]);assert.ok(v);
 assert.equal(v.L,models.wagon[0]);assert.equal(v.W,models.wagon[1]);assert.equal(v.c,route.c);assert.equal(v.s,route.s);
 assert.deepEqual([v.x,v.y,v.color,v.brake],[wagon.x,wagon.y,wagon.color,!!wagon.brake]);
 assert.ok(!('route' in v)&&!('id' in v)&&!('ownerId' in v));
 assert.equal(artwork([{...route,x:route.x-4},route]).length,1);
 assert.equal(artwork([{...route,x:route.x-4},route])[0].x,route.x);
 const [np]=artwork([{...route,npcOwned:true,color:undefined}],true);
 assert.equal(np.color,'#c45b3a');assert.equal(np.lowBeam,false);
 assert.equal(artwork([route],true)[0].lowBeam,true);
});
test('historical-only, invalid, unlisted and actual lower deck inputs never draw; current signed dry bridge remains accepted',()=>{
 const r=body(wagon);
 for(const bad of [{...r,visualOnly:true},{...r,held:true},{...r,historical:true},{...r,shape:'unsupported-civilian-test'},
  {...r,special:true},{...r,halfWidth:r.halfWidth+1},{...r,c:2},{...r,color:'transparent'},{...r,level:'underpass'}])assert.deepEqual(artwork([bad]),[]);
 assert.equal(replayRoadLevel(world,under),'underpass');assert.equal(under.route,'v9405/11583/1');assert.deepEqual(artwork([body(under)]),[]);
 assert.ok(bridge.x>=8030640&&bridge.x<=8031840&&bridge.y>=8324180&&bridge.y<=8324540);
 assert.ok(onRoad(world.at(bridge.x,bridge.y),bridge.x,bridge.y));assert.equal(artwork([body(bridge)]).length,1);
 const [b]=artwork([body(bus)]);assert.ok(bus.bus);assert.equal(b.L,120);assert.equal(b.W,30);assert.equal(b.model[2],72);
});
test('same current source motion owner streams one existing wagon across eight frames',()=>{
 const tile=at(9337,11592),move=createAmbientMotion(),records=[];
 for(let t=1000;t<=1700;t+=100){
  const list=move(flows(tile,t,null,new Set(),world),t,{world,footprint:body,solid:[],isVisible:()=>true});
  const v=list.find(v=>v.route===wagonRoute);assert.ok(v);const [p]=artwork([body(v)]);assert.ok(p);assert.ok(onRoad(world.at(p.x,p.y),p.x,p.y));records.push(p)
 }
 assert.ok(records.every((v,i)=>i===0||v.x>records[i-1].x&&v.x-records[i-1].x<40));
 assert.ok(records.at(-1).x-records[0].x>60);
});
test('only current near-road and actual painted far ambient appearances are passed, not held/history or another traffic query',()=>{
 const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(city,/const modelPaint=perspective\.frame\(\{[^\n]+civilRoadVehicles:visibleRoadScenes\.concat\(civilEyeAmbient\),civilRoadLowBeam:night&&\(world63OwnerPlay\|\|world63ReadOnly\)/);
 assert.match(city,/if\(!visualOnly\)\{\s*if\(localBuses\.includes\(v\)\)[^\n]+\s*addRoadBody\(v,true\);/);
 assert.match(city,/visibleRoadScenes\.push\(\{\.\.\.body,shape:v\.shape\?\?v\.style,bus:!!v\.bus,color:v\.color/);
 assert.match(city,/farAmbientEye=world63OwnerPlay&&!!perspective&&!drawingLandscape&&!visualOnly&&\s*!v\.visualOnly&&!v\.historical&&!v\.held&&Number\.isFinite/);
});
test('actual old overhead actor has pixels and current eye view shows same public wagon in four legal views',{skip:!createCanvas},()=>{
 const cv=createCanvas(340,300),c=cv.getContext('2d');c.translate(170-wagon.x,170-wagon.y);drawTraffic(c,[{...wagon}],1000);
 const a=c.getImageData(0,0,340,300).data;let alpha=0;for(let i=3;i<a.length;i+=4)if(a[i])alpha++;assert.ok(alpha>600,'original overhead vehicle is drawn');
 for(const [dx,dy] of [[0,180],[0,-180],[160,120],[-160,-120]]){
  const p=location(wagon,dx,dy),heading=Math.atan2(-dy,-dx);assert.ok(lawful(p));
  const base=pixels([],p,heading),live=pixels([body(wagon)],p,heading);assert.ok(diff(base,live)>12000);
 }
});
test('actual current bus and bridge car are visible even on the original bridge while lower deck, historical and offscreen remain invisible',{skip:!createCanvas},()=>{
 const p=location(bus,-160,-120),head=Math.atan2(120,160),base=pixels([],p,head);assert.ok(lawful(p));
 assert.ok(diff(base,pixels([body(bus)],p,head))>10000);
 const q=[8031240,8324204],h=Math.PI/2;assert.ok(lawful(q));
 const b=pixels([],q,h);assert.ok(diff(b,pixels([body(bridge)],q,h))>1000,'original dry bridge vehicle is not erased by low railing');
 const w=location(wagon,0,180),g=-Math.PI/2,a=pixels([],w,g);
 for(const bad of [{...body(wagon),historical:true},{...body(wagon),held:true},{...body(wagon),visualOnly:true},{...body(wagon),special:true},{...body(wagon),shape:'unsupported-civilian-test'},body(under)])
  assert.equal(diff(a,pixels([bad],w,g)),0);
 assert.equal(diff(pixels([],w,Math.PI/2),pixels([body(wagon)],w,Math.PI/2)),0);
});
test('actual thick city building hides the genuine traffic behind it; no through-wall vehicle visibility',{skip:!createCanvas},()=>{
 const p=location(truck,-240,-480),h=Math.atan2(480,240);assert.ok(lawful(p));assert.ok(!ray(p,truck.x,truck.y));
 const a=body(truck),corner=[];for(const u of [-a.halfLength,a.halfLength])for(const b of [-a.halfWidth,a.halfWidth])corner.push([a.x+a.c*u-a.s*b,a.y+a.s*u+a.c*b]);
 assert.ok(corner.every(q=>!ray(p,...q)));
 assert.equal(diff(pixels([],p,h),pixels([a],p,h)),0);
 // The adjoining legal viewpoint can see a tiny edge around the true
 // tower corner. It must not make a fully or partially visible car vanish.
 const peek=location(truck,-300,-480),angle=Math.atan2(480,300);
 assert.ok(lawful(peek));const edge=diff(pixels([],peek,angle),pixels([a],peek,angle));
 assert.ok(edge>0&&edge<2000);
});
test('front and rear lamps use the original existing visible light states and end of the body',{skip:!createCanvas},()=>{
 const p=location(wagon,160,120),front=Math.atan2(-120,-160),q=location(wagon,-160,-120),rear=Math.atan2(120,160);
 const v=body(wagon),f=pixels([v],p,front),r=pixels([{...v,brake:false}],q,rear),stop=pixels([{...v,brake:true}],q,rear),night=pixels([{...v,brake:false}],q,rear,true);
 assert.ok(count(f,'#ffefab')+count(f,'#ffffeb')>2);
 assert.ok(count(r,'#b94033')+count(r,'#fd8451')>2);
 assert.ok(count(stop,'#ff432b')+count(stop,'#ffbb5b')>2);
 assert.ok(count(night,'#ff4e39')+count(night,'#ff987c')>2);
});
test('eight actual painted movement snapshots never retain the old vehicle after same source changes or disappears',{skip:!createCanvas},()=>{
 const p=location(wagon,0,180),head=-Math.PI/2,scene=make(p,head),control=make(p,head),tile=at(9337,11592),move=createAmbientMotion();
 let old=null;
 for(let t=1000;t<=1700;t+=100){
  const v=move(flows(tile,t,null,new Set(),world),t,{world,footprint:body,solid:[],isVisible:()=>true}).find(v=>v.route===wagonRoute);
  const r=scene.paint([body(v)],false,t);assert.ok(diff(control.paint([],false,t),r)>1000);
  if(old)assert.ok(diff(old,r)>200);old=r;
 }
 assert.equal(diff(control.paint([],false,1800),scene.paint([],false,1800)),0);
});
