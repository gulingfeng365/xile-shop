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




import {flows,roadVehicleFootprint,drawTraffic,replayRoadLevel,busOcclusionBounds} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {camera} from '../site/city2d-orbit.js';
import {createRequire} from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const {perspectiveView,civilRoadArtwork}=renderer;
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
const lawful=p=>ground.clear(p)&&!blocker('street',...p,world,true);
const body=v=>({...roadVehicleFootprint(v),level:replayRoadLevel(world,v),route:v.route,kind:v.bus?'bus':'car'});
const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n};
function scene(p,h,rows,beam=false){
 const cv=createCanvas(Math.round(W*d),Math.round(H*d));cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 perspectiveView(cv,{initial:h,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100,civilRoadVehicles:rows,civilRoadLowBeam:beam});
 return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
}
// Exact native 2D camera at the user's allowed min zoom, no artificial widening.
function view(p,zoom=.68,w=W,h=H){
 const base=Math.min(2.15,Math.max(w/840,h/560,.93)),scale=Math.max(base*zoom,Math.max(w/1280,h/960));
 return {cam:camera(0,...p,w,h,scale,w/2-p[0]*scale,h/2-p[1]*scale,true),scale,w,h};
}
function admitted(v,p,zoom=.68,w=W,h=H){
 const {cam,scale}=view(p,zoom,w,h),cos=Math.cos(cam.a),sin=Math.sin(cam.a),dx=v.x-p[0],dy=v.y-p[1],r=v.bus?155:106;
 const sx=cam.sx+(dx*cos-dy*sin)*scale,sy=cam.sy+(dx*sin+dy*cos)*cam.pitch*scale;
 if(sx< -r*scale||sx>w+r*scale||sy< -r*scale||sy>h+(r+55)*scale){
  const b=roadVehicleFootprint(v);if(!b)return false;
  const bx=b.c*cos-b.s*sin,by=b.c*sin+b.s*cos,rx=Math.max(r,Math.abs(bx)*b.halfLength+Math.abs(by)*b.halfWidth),ry=Math.max(r,Math.abs(cam.pitch)*(Math.abs(by)*b.halfLength+Math.abs(bx)*b.halfWidth));
  if(sx< -rx*scale||sx>w+rx*scale||sy< -ry*scale||sy>h+(ry+55)*scale)return false;
 }
 return true;
}

import {isSpecialStreetShape} from '../site/city2d-npc-street-mobility.js';
import {arterialHalf} from '../site/city2d-network.js';
import {express,rail} from '../site/city2d-corridors.js';
const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function snip(start,end){const a=host.indexOf(start),b=host.indexOf(end,a);assert.ok(a>=0&&b>a,start);return host.slice(a,b+end.length)}
const localRoadBody=Function('world','roadVehicleFootprint','arterialHalf','express','rail',snip('function inTunnel(tile,u,v,angle){','\n}')+'\n'+snip('function localRoadBody(v){','\n}')+'\nreturn localRoadBody;')(world,roadVehicleFootprint,arterialHalf,express,rail);
const addBody=snip('const addRoadBody=(v,ambient=false)=>{','\n  };');
const drawActor=snip('const farAmbientEye=world63OwnerPlay&&!!perspective&&!drawingLandscape','\n    }});');
const invoke=Function('v','x','y','t','world63OwnerPlay','world63ReadOnly','perspective','drawingLandscape','visualOnly','localBuses','busPhase','ambientTime','night','ctx','drawTraffic','localRoadBody','actors','roadBodies','visibleRoadScenes','civilEyeAmbient','isSpecialStreetShape','indoor','cameraFocus','busOcclusionBounds',addBody+'\nif(!visualOnly)addRoadBody(v,true);\n'+drawActor);
function frame(v,p,{t=0,clock=t,busClock=t,localBus=false,held=false,draw=1,eye=true,owner=true,landscape=false,night=false,ignoreCull=false}={}){
 const rows=[],near=[],roadBodies=[],actors=[];
 const cv=createCanvas(420,340),ctx=cv.getContext('2d');
 if(v&&(ignoreCull||admitted(v,p))){
  ctx.translate(210-v.x,170-v.y);
  invoke(v,...p,t,owner,false,eye?{civilRoadStyle:renderer.civilRoadStyle}:null,landscape,held,localBus?[v]:[],busClock,clock,night,ctx,drawTraffic,localRoadBody,actors,roadBodies,near,rows,isSpecialStreetShape,()=>false,()=>null,busOcclusionBounds);
 }
 for(let k=0;k<draw;k++)for(const a of actors)a.draw();
 let alpha=0;const px=ctx.getImageData(0,0,cv.width,cv.height).data;for(let i=3;i<px.length;i+=4)if(px[i])alpha++;
 return{rows,near,roadBodies,alpha};
}
const fixtures=[
 {i:9337,j:11592,t:1000,p:[7843802.492994944,8346216],h:Math.PI/2,route:'h11592/9337/1',bus:false},
 {i:9343,j:11585,t:7000,p:[7848765.295222948,8342104],h:-1.7681918866447774,route:'h11585/9345/-1',bus:true}
];
function source(f,t=f.t,motion=createAmbientMotion()){
 const tile=world.at(f.i*width,originY(f.j)),rows=flows(tile,t,null,new Set(),world),{cam}=view(f.p);
 const moving=motion(rows,t,{world,viewport:cam,footprint:body,solid:[],isVisible:v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120});
 const v=moving.find(q=>q.route===f.route);assert.ok(v,'actual original flowing source');return v;
}
test('same original live civilian wagon and genuine original bus actor pass native viewport then actual far eye view',()=>{
 for(const f of fixtures){
  const v=source(f);assert.equal(!!v.bus,f.bus);assert.ok(lawful(f.p)&&admitted(v,f.p));
  assert.ok(Math.max(Math.abs(v.x-f.p[0]),Math.abs(v.y-f.p[1]))>410);
  const a=frame(v,f.p,{t:f.t});assert.equal(a.near.length,0);assert.equal(a.roadBodies.length,0);assert.equal(a.rows.length,1);assert.ok(a.alpha>1000);
  assert.deepEqual(Object.keys(a.rows[0]).sort(),['x','y','c','s','halfLength','halfWidth','level','shape','bus','color','brake','special','npcOwned'].sort());
  assert.equal(a.rows[0].x,v.x);assert.equal(a.rows[0].y,v.y);assert.ok(diff(scene(f.p,f.h,[]),scene(f.p,f.h,a.rows))>1000);
  assert.equal(diff(scene(f.p,f.h,[]),scene(f.p,f.h,frame(null,f.p).rows)),0);
 }
});
test('same original ordinary wagon and bus cross old 410 boundary, retain exact live body and night light state without duplicate or new collision',()=>{
 for(const f of fixtures){
  const v=source(f),near=[v.x,v.y-400],far=[v.x,v.y-420],a=frame(v,near,{t:f.t,night:true}),b=frame(v,far,{t:f.t,night:true});
  assert.equal(a.near.length,1);assert.equal(a.roadBodies.length,1);assert.equal(a.rows.length,0);
  assert.equal(b.near.length,0);assert.equal(b.roadBodies.length,0);assert.equal(b.rows.length,1);
  assert.deepEqual(civilRoadArtwork(a.near,false),civilRoadArtwork(b.rows,false));
  assert.deepEqual(civilRoadArtwork(a.near,true),civilRoadArtwork(b.rows,true));
  assert.equal(frame(v,far,{t:f.t,draw:0}).rows.length,0);
  assert.equal(frame(v,far,{t:f.t,draw:2}).rows.length,1);
 }
});
test('held render, historical/visual-only, uncertain clocks, non-civilian, actual underpass, wall and offscreen are still not fabricated',()=>{
 const f=fixtures[0],v=source(f),p=f.p,bf=fixtures[1],bus=source(bf);
 for(const options of [{t:f.t,held:true},{t:f.t,clock:null},{t:f.t,owner:false},{t:f.t,eye:false},{t:f.t,landscape:true}]){
  assert.equal(frame({...v,opacity:.5},p,options).rows.length,0);
 }
 assert.equal(frame(bus,bf.p,{t:bf.t,localBus:true,busClock:null}).rows.length,0);
 assert.equal(frame(bus,bf.p,{t:bf.t,localBus:true,busClock:bf.t,clock:null}).rows.length,1);
 for(const bad of [{...v,visualOnly:true},{...v,historical:true},{...v,held:true},{...v,special:true},{...v,shape:'unknown-civilian-shape'}])assert.equal(frame(bad,p,{t:f.t}).rows.length,0);
 const t=world.at(9405*width,originY(11583)),under=flows(t,500,null,new Set(),world).find(v=>v.route==='v9405/11583/1');
 assert.ok(under);assert.equal(localRoadBody(under).level,'underpass');
 assert.equal(frame(under,[under.x,under.y-450],{t:500,ignoreCull:true}).rows.length,0);
 const wall=[7843592.492994944,8347156],h=-1.125495282907211;assert.ok(lawful(wall)&&admitted(v,wall));
 const w=frame(v,wall,{t:f.t});assert.equal(w.rows.length,1);
 assert.equal(diff(scene(wall,h,[]),scene(wall,h,w.rows)),0);
 assert.equal(diff(scene(p,f.h+Math.PI,[]),scene(p,f.h+Math.PI,frame(v,p,{t:f.t}).rows)),0);
});
test('same actual flowing base source remains same vehicle across eight consecutive motion frames and clears on source removal',()=>{
 const f=fixtures[0],motion=createAmbientMotion();let old=null,moved=false;
 for(let i=0;i<8;i++){
  const t=f.t+i*50,v=source(f,t,motion),a=frame(v,f.p,{t});assert.equal(a.rows.length,1);assert.equal(a.rows[0].x,v.x);assert.equal(a.rows[0].y,v.y);
  if(old){const dist=Math.hypot(v.x-old.x,v.y-old.y);assert.ok(dist<100);if(dist>0)moved=true}old=v;
  assert.ok(diff(scene(f.p,f.h,[]),scene(f.p,f.h,a.rows))>20);
 }
 assert.ok(moved);assert.equal(diff(scene(f.p,f.h,[]),scene(f.p,f.h,frame(null,f.p).rows)),0);
});
