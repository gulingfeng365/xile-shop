import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {metre,coreX,coreY} from '../site/city2d-grid.js';

import {blocker} from '../site/city2d-geometry.js';

import {perspectiveView} from '../site/city2d-perspective.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const pin=read('pin.json');
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const district=openDistrict(read('districts/YD-CG-03-D01.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});











import {coastFerryStops,coastSea,coastFerryWater,createCoastFerry,paintCoastFerry} from '../site/city2d-coast-ferry.js';
import {coastPortLand,coastPortDeckRects} from '../site/city2d-coast-port-access.js';
const service=createCoastFerry(world);assert.ok(service?.result?.ok);
const W=600,H=720,lens=Math.min(W*.91,H*1.28),eye=1.56*metre,near=5;
function camera(s){return{p:[s.x,s.landY],heading:-Math.PI/2}}
const rectPoints=([x,y,w,h],z)=>[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]];
function projected(vertices,f){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),cam=vertices.map(([x,y,z])=>{const u=x-f.p[0],v=y-f.p[1];return[-s*u+c*v,z-eye,c*u+s*v]});
 if(cam.every(q=>q[2]<near)||cam.every(q=>q[2]>1100)||cam.every(q=>q[0]>(q[2]+8)*1.2)||cam.every(q=>q[0]<-(q[2]+8)*1.2))return null;
 const pts=[];for(let i=0;i<cam.length;i++){const a=cam[i],b=cam[(i+1)%cam.length];if(a[2]>=near)pts.push(a);if((a[2]>=near)===(b[2]>=near))continue;const d=(near-a[2])/(b[2]-a[2]);pts.push([a[0]+(b[0]-a[0])*d,a[1]+(b[1]-a[1])*d,near])}
 return pts.map(([s,u,d])=>[W*.5+s*lens/d,H*.45-u*lens/d]);
}
function source(f){
 const rows=[];let path=[],paths=[],fillStyle,strokeStyle,lineWidth=1;
 const band=(a,b,w,color,z)=>{const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy),u=-dy*w/2/d,v=dx*w/2/d;
  rows.push({color,vertices:[[a[0]+u,a[1]+v,z],[b[0]+u,b[1]+v,z],[b[0]-u,b[1]-v,z],[a[0]-u,a[1]-v,z]]})};
 const adapter={save(){},restore(){},clip(){},beginPath(){path=[];paths=[]},moveTo(u,v){if(path.length)paths.push(path);path=[[u,v]]},lineTo(u,v){path.push([u,v])},closePath(){},
  set fillStyle(v){fillStyle=v},get fillStyle(){return fillStyle},set strokeStyle(v){strokeStyle=v},get strokeStyle(){return strokeStyle},set lineWidth(v){lineWidth=v},get lineWidth(){return lineWidth},
  fill(){if(fillStyle==='#599ca2')for(const p of [...paths,path])if(p.length>=3)rows.push({color:fillStyle,vertices:p.map(([u,v])=>[u,v,.20])})},
  fillRect(u,v,w,h){if(fillStyle==='#9d663f'||fillStyle==='#e1b983')rows.push({color:fillStyle,vertices:rectPoints([u,v,w,h],fillStyle==='#9d663f'?.22:.23)})},
  stroke(){if(strokeStyle==='#d7c59b'||strokeStyle==='#eee2b2')for(const p of [...paths,path])for(let i=1;i<p.length;i++)band(p[i-1],p[i],lineWidth,strokeStyle,strokeStyle==='#d7c59b'?.21:.24)},
  strokeRect(){}
 };
 paintCoastFerry(adapter,{left:f.p[0]-820,right:f.p[0]+820,top:f.p[1]-820,bottom:f.p[1]+820});
 return rows.map(q=>({...q,points:projected(q.vertices,f)})).filter(q=>q.points?.length);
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
function nativeTiles(f){
 const out=[];
 for(let j=row(f.p[1]-820);j<=row(f.p[1]+820);j++)for(let i=column(f.p[0]-820);i<=column(f.p[0]+820);i++){const t=world.at(i*width,originY(j));if(t&&!t.rebuild)out.push(t)}
 return out;
}
for(const s of coastFerryStops)test('actual '+s.name+' original coastline and dry deck paint match physical map and top-down source',()=>{
 const f=camera(s);assert.ok(service.walkable(...f.p)&&ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
 const sea=[s.x+90,s.y-40],deck=[s.x,s.y-55],land=[s.x,s.y+60];
 assert.ok(coastFerryWater(...sea)&&!service.walkable(...sea));
 assert.ok(coastSea(...deck)&&!coastFerryWater(...deck)&&service.walkable(...deck));
 assert.ok(coastPortLand(...land)&&!coastSea(...land)&&service.walkable(...land));
 const expected=source(f),{rows}=draw(f);assert.ok(expected.some(q=>q.color==='#599ca2'));
 assert.equal(expected.filter(q=>q.color==='#9d663f').length,coastPortDeckRects(s).length);
 const rails=expected.filter(q=>q.color==='#eee2b2');assert.equal(rails.length,2*coastPortDeckRects(s).length);
 assert.equal(rows.filter(q=>q.color==='#eee2b2').length,rails.length,'no false diagonal between separate original deck-edge strokes');
 let last=-1;
 for(const q of expected){const i=rows.findIndex((r,i)=>i>last&&r.color===q.color&&same(r.points,q.points));assert.ok(i>last,'missing original '+q.color+' polygon '+JSON.stringify(q.vertices));last=i}
 const seaShape=rows.find(r=>r.color==='#599ca2');assert.ok(contains(seaShape.points,projectPoint(sea,f,.20)));assert.equal(contains(seaShape.points,projectPoint(land,f,.20)),false);
 assert.ok(rows.some(r=>r.color==='#9d663f'&&contains(r.points,projectPoint(deck,f,.22))));
});
for(const s of coastFerryStops)test('actual '+s.name+' retains dry scenery but not old procedural trees offshore',()=>{
 const f={...camera(s),heading:s===coastFerryStops[0]?-.39269908169872414:-Math.PI/2},{translations}=draw(f),wet=[],dry=[];
 const c=Math.cos(f.heading),si=Math.sin(f.heading);
 for(const t of nativeTiles(f))for(const [x,y] of t.trees??[]){
  const p=[t.x+x,t.y+y],u=p[0]-f.p[0],v=p[1]-f.p[1],s0=-si*u+c*v,d=c*u+si*v;
  if(d<near||d>780||Math.abs(s0)>d)continue;
  const xy=[W*.5+s0*lens/d,H*.45+eye*lens/d];(coastSea(...p)?wet:dry).push(xy);
 }
 assert.ok(wet.length>0&&dry.length>0);
 for(const q of wet)assert.equal(translations.some(p=>eq(p,q)),false,'offshore old tree still visually rendered');
 assert.ok(dry.some(q=>translations.some(p=>eq(p,q))),'dry retained tree must remain');
});

test('the old offshore lots are undeveloped, not a surveyed building or a removed building claim',()=>{
 for(const s of coastFerryStops){const f=camera(s),offshore=nativeTiles(f).flatMap(t=>(t.lots??[]).filter(l=>coastSea(t.x+l.u,t.y+l.v)));
  assert.ok(offshore.length>0);assert.ok(offshore.every(l=>!l.original&&!l.use));
 }
});
test('an actual inland public view outside the original bounded coast cannot gain sea or dock paint',()=>{
 const s=coastFerryStops[0],f={p:[s.x,s.y+5000],heading:Math.PI/2};
 assert.equal(coastSea(...f.p),false);assert.equal(source(f).length,0);
 const {rows}=draw(f);assert.equal(rows.filter(q=>q.color==='#599ca2'||q.color==='#9d663f'||q.color==='#e1b983').length,0);
});
