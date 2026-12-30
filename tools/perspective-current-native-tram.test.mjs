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


import {trackScene,nativeTramTrackRects} from '../site/city2d-boulevard.js';
import {tramGroundBody,tramLength,tramSpacing,transitSize} from '../site/city2d-vehicles.js';
import {railY,railClock} from '../site/city2d-corridors.js';
import {createRequire} from 'node:module';
let createCanvas;try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
const {perspectiveView,civilTramArtwork,clipCivilTramFace,buildingSolid}=renderer;
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
const at=(i,j)=>world.at(i*width,originY(j));
const station=at(9401,11596),west=at(9397,11596),east=at(9468,11596);
function actor(i,t,dir,paint=true){
 const tile=at(i,11596),cv=createCanvas(1500,1000),c=cv.getContext('2d');c.translate(-tile.x+220,-tile.y+100);
 const actors=[];trackScene(c,tile,t,null,actors,[2,0]);
 const a=actors.find(a=>a.civilTramVisual?.dir===dir);
 if(!a)return null;
 const before=c.getImageData(0,0,cv.width,cv.height).data;
 if(paint)a.draw();
 const after=c.getImageData(0,0,cv.width,cv.height).data;
 return{v:a.civilTramVisual,body:a.tramBody,overheadDiff:diff(before,after)};
}
function lawful(p){return ground.clear(p)&&!blocker('street',...p,world,true)}
function scene(pos,head){
 const cv=createCanvas(Math.round(W*d),Math.round(H*d));cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 const cam=perspectiveView(cv,{initial:head,figure(){},canSee:()=>true});
 return(rows,t=100)=>{cam.frame({x:pos[0],y:pos[1],room:'street',world,people:[],props:[],night:false,t,civilTrams:rows});return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data}
}
function diff(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
function count(a,hex){const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;let c=0;for(let i=0;i<a.length;i+=4)if(a[i]===r&&a[i+1]===g&&a[i+2]===b)c++;return c}

test('actual native 杏林大道 signed retained station and both original terminal clips have exactly shared ground rail dimensions',()=>{
 assert.ok(!station.rebuild&&station.avenue.tram);assert.equal(station.avenue.station.name,'杏林广场');assert.equal(station.key,241552485);
 assert.equal(west.avenue.edge,-1);assert.equal(east.avenue.edge,1);
 const rows=nativeTramTrackRects(station);
 assert.equal(rows.length,123);assert.deepEqual(rows[0],{rect:[station.x,station.y+286,840,148],color:'#b8aa87'});
 for(const d of [-1,1]){
  const y=station.y+railY(d),sleepers=rows.filter(q=>q.color==='#77664d'&&q.rect[1]===y-31);
  assert.equal(sleepers.length,54);assert.deepEqual(sleepers[0].rect,[station.x,y-31,6,62]);
  for(let i=1;i<sleepers.length;i++)assert.ok(Math.abs(sleepers[i].rect[0]-sleepers[i-1].rect[0]-15.6)<1e-6);
  for(const side of [-1,1]){
   assert.ok(rows.some(q=>q.color==='#48504a'&&q.rect.join('/')===[station.x,y+side*18.12-2,840,5].join('/')));
   assert.ok(rows.some(q=>q.color==='#bcc3b5'&&q.rect.join('/')===[station.x,y+side*18.12-2,840,1.7].join('/')));
  }
 }
 for(const [tile,relative] of [[west,360],[east,0]]){
  const rows=nativeTramTrackRects(tile),left=tile.x+relative,right=left+480;
  assert.equal(rows.length,77);assert.deepEqual(rows[0].rect,[left,tile.y+286,480,148]);
  assert.ok(rows.every(q=>q.rect[0]>=left&&q.rect[0]+q.rect[2]<=right+1e-7));
  assert.ok(rows.filter(q=>q.color==='#48504a').every(q=>q.rect[0]===left&&q.rect[2]===480));
 }
});
test('ordinary streets, true signed bridge and actual original underpass never invent native tram track ground',()=>{
 const tunnel=at(9405,11583),bridge=at(9560,11561),ordinary=at(9337,11592);
 assert.ok(tunnel.network?.tunnel&&!tunnel.avenue?.tram);assert.ok(bridge.rebuild);assert.ok(!ordinary.avenue?.tram);
 for(const v of [tunnel,bridge,ordinary,{...station,network:{tunnel:true}},{...station,water:[1,2,3,4]},{...station,rebuild:{}}])
  assert.deepEqual(nativeTramTrackRects(v),[]);
});
test('actual shared host transports only this same painted grade-unmasked native actor and never changes the original clock or route',()=>{
 const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),bou=readFileSync(new URL('../site/city2d-boulevard.js',import.meta.url),'utf8');
 assert.match(bou,/const clock=railClock\(t,d\);[\s\S]*const doors=road\.station&&Math\.abs\(u-631\)<1\?open:0;/);
 assert.match(bou,/const tramBody=tramGroundBody\(x,y,d,edge\);[\s\S]*const civilTramVisual=tramBody\?\{x,y,dir:d,color,doors,edge,body:tramBody,painted:false,gradeMasked:false\}/);
 assert.match(bou,/tramSet\(c,x,y,d,color,clock\.waiting\?0:t,doors\);c\.restore\(\);\s*if\(civilTramVisual\)civilTramVisual\.painted=true/);
 assert.match(city,/if\(actor\.civilTramVisual\)actor\.civilTramVisual\.gradeMasked=true;\s*const draw=actor\.draw;/);
 assert.match(city,/const civilTrams=world63OwnerPlay&&!indoor\(\)&&!drawingLandscape\?actors\.flatMap\(actor=>\{\s*const v=actor\.civilTramVisual;return v\?\.painted&&!v\.gradeMasked&&actor\.tramBody===v\.body\?\[v\]:\[\]/);
 assert.match(city,/signalAt,civilTrams,(?:civilFerries,)?civilRoadVehicles:visibleRoadScenes/);
});
test('original 3×132, 46 width, 138 spacing, 61 height and actual physical clip are used; no duplicate actor or unseen grade',()=>{
 assert.deepEqual(transitSize['有轨电车'],[132,46,61]);assert.equal(tramSpacing,138);assert.equal(tramLength,408);
 const x=west.x+211,y=west.y+410,edge={left:west.x+360,right:west.x+840},body=tramGroundBody(x,y,1,edge);
 assert.deepEqual([body.x,body.halfLength,body.halfWidth],[west.x+387.5,27.5,23]);
 const row={x,y,dir:1,color:'#bd5236',doors:0,edge,body,painted:true,gradeMasked:false};
 const [v]=civilTramArtwork([row,row]);assert.equal(civilTramArtwork([row,row]).length,1);assert.deepEqual(v.body,body);
 for(const bad of [{...row,painted:false},{...row,gradeMasked:true},{...row,body:{...body,level:'underpass'}},{...row,body:{...body,halfLength:28}},{...row,edge:{...edge,right:edge.right+1}},{...row,dir:0}])
  assert.deepEqual(civilTramArtwork([bad]),[]);
 const pts=[[x-204,y-23,0],[x+204,y-23,0],[x+204,y+23,0],[x-204,y+23,0]];
 const cut=clipCivilTramFace(pts,edge);assert.equal(cut.length,4);
 assert.equal(Math.min(...cut.map(p=>p[0])),body.x-body.halfLength);assert.equal(Math.max(...cut.map(p=>p[0])),body.x+body.halfLength);
 assert.deepEqual(clipCivilTramFace(pts.map(([x,y,z])=>[x-600,y,z]),edge),[]);
});
test('actual overhead original public tram draws, actual native station open eastbound and westbound model are visible at lawful eye viewpoints',{skip:!createCanvas},()=>{
 const unseen=actor(9401,1000,1,false);assert.equal(unseen.v.painted,false);assert.deepEqual(civilTramArtwork([unseen.v]),[]);
 const a=actor(9401,1000,1),b=actor(9401,1000,-1);assert.ok(a.overheadDiff>1000&&b.overheadDiff>1000);
 assert.deepEqual([a.v.x-station.x,a.v.y-station.y,a.v.doors,a.v.body.halfLength,a.v.body.halfWidth],[631,410,1,204,23]);
 assert.equal(a.v.body,a.body);assert.equal(a.v.color,'#bd5236');assert.equal(b.v.dir,-1);assert.equal(b.v.doors,0);
 for(const [q,dx,dy] of [[a.v,0,240],[a.v,180,240],[b.v,-150,-240]]){
  const p=[q.body.x+dx,q.y+dy],h=Math.atan2(-dy,-dx);assert.ok(lawful(p));
  assert.ok(diff(scene(p,h)([]),scene(p,h)([q]))>30000)
 }
});
test('same original native doors open and close at same pose without altering real source state or creating another route',{skip:!createCanvas},()=>{
 const closed=actor(9401,0,1).v,open=actor(9401,1000,1).v;
 assert.equal(closed.x,open.x);assert.equal(closed.y,open.y);assert.equal(closed.doors,0);assert.equal(open.doors,1);
 assert.ok(railClock(0,1).waiting&&railClock(1000,1).waiting);
 const p=[open.x,open.y+240],h=-Math.PI/2;
 assert.ok(diff(scene(p,h)([closed]),scene(p,h)([open]))>4000);
});
test('same original native tram moves continuously across actual two tiles, no reset and clearing the current frame removes body',{skip:!createCanvas},()=>{
 const v=actor(9401,1600,1).v,p=[v.x,v.y+240],head=-Math.PI/2,make=scene(p,head),control=scene(p,head);let old=null,previous=v.x,seen=new Set(),changes=0;
 for(let time=1600;time<=3200;time+=100){
  const a=[9401,9402].map(i=>({i,a:actor(i,time,1)})).filter(q=>q.a).sort((a,b)=>Math.abs(a.a.v.x-previous)-Math.abs(b.a.v.x-previous))[0];
  assert.ok(a);const q=a.a.v;seen.add(a.i);assert.ok(q.x>=previous&&q.x-previous<40);assert.equal(q.y,v.y);previous=q.x;
  const live=make([q],time),empty=control([],time);if(old&&diff(old,live)>50)changes++;
  if(time<=2400)assert.ok(diff(live,empty)>1000);old=live;
 }
 assert.deepEqual([...seen],[9401,9402]);assert.ok(changes>8);
 assert.equal(diff(make([],3300),control([],3300)),0);
});
test('actual terminal clipped 55/184.43-unit portions remain visible without a fake truncated rear face; actual grade-mask and offscreen are invisible',{skip:!createCanvas},()=>{
 for(const [i,dir,dx,dy] of [[9397,1,0,240],[9468,-1,0,-240]]){
  const v=actor(i,1000,dir).v,body=v.body,p=[body.x+dx,v.y+dy],h=Math.atan2(-dy,-dx);
  assert.ok(lawful(p));assert.ok(body.halfLength<204);
  assert.ok(diff(scene(p,h)([]),scene(p,h)([v]))>10000);
  assert.equal(diff(scene(p,h)([]),scene(p,h)([{...v,gradeMasked:true}])),0);
  assert.equal(diff(scene(p,h+Math.PI)([]),scene(p,h+Math.PI)([v])),0)
 }
 const v=actor(9397,1000,1).v,p=[v.body.x-240,v.y],h=0;assert.ok(lawful(p));
 assert.equal(diff(scene(p,h)([]),scene(p,h)([v])),0,'no false cut end cap');
});
test('actual rendered native city building blocks whole tram exactly, and original ground paint includes rails at their original map position',{skip:!createCanvas},()=>{
 const v=actor(9401,1000,1).v,p=[7897771,8348950],head=Math.atan2(v.y-p[1],v.x-p[0]);assert.ok(lawful(p));
 const b=world.at(7897711,8348970),lot=b.lots.find(l=>l.id===966209944);assert.ok(lot);const f=buildingSolid(b,lot);
 assert.deepEqual([f.x,f.y,f.width,f.depth],[7897710,8348960,288,74]);
 assert.equal(diff(scene(p,head)([]),scene(p,head)([v])),0);
 const q=[v.x,v.y+240],data=scene(q,-Math.PI/2)([]);
 assert.ok(count(data,'#48504a')>100&&count(data,'#b8aa87')+count(data,'#96b475')>1000);
 const lens=Math.min(W*.91,H*1.28),worldY=station.y+427,dep=q[1]-worldY,
  sx=Math.round(W*.5*d),sy=Math.round((H*.45-(.16-1.56*24)*lens/dep)*d),at=(sy*Math.round(W*d)+sx)*4;
 assert.deepEqual([...data.slice(at,at+3)],[72,80,74]);
});
