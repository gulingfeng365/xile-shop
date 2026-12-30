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
import {streetSurface,countryClass,layout,onRoad} from '../site/city2d-streets.js';
import {districtAtKm} from '../site/city2d-district-infill-geography.js';

import {perspectiveView} from '../site/city2d-perspective.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const pin=read('pin.json');
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const district=openDistrict(read('districts/YD-XL-XLC-YX.json')),south=openDistrict(read('districts/YD-XL-XLC-NW.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district,south]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});











const W=600,H=720,lens=Math.min(W*.91,H*1.28),eye=1.56*metre,near=5;
const colors=new Set(['#b8aa75','#f4dfac','#747f77','#eee2bc','#ceb98b','#f8d584','#dce2cd','#aeaa65','#abc674',
 '#d4d5bd','#d2b483','#b5c079','#9cc271','#c1c9b6','#dec396','#c3c383','#b9996c','#bda875','#c8a773','#d7c389']);
const fixtures=[{i:9697,j:11593,type:'access',key:241490294},{i:9698,j:11593,type:'gravel',key:241490295},{i:9729,j:11593,type:'collector',key:241490326}];
const get=f=>world.at(f.i*width,originY(f.j));
function source(tile){
 let m=[1,0,0,1,tile.x,tile.y],stack=[],color;const rows=[];
 const transform=(a,b,c,d,e,f)=>{const [A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]};
 function rect(x,y,w,h){
  if(!colors.has(color)||w<=0||h<=0)return;
  const [a,b,c,d,e,f]=m,p=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([x,y])=>[a*x+c*y+e,b*x+d*y+f]);
  const l=Math.min(...p.map(q=>q[0])),t=Math.min(...p.map(q=>q[1])),r=Math.max(...p.map(q=>q[0])),b1=Math.max(...p.map(q=>q[1]));
  rows.push({color,rect:[l,t,r-l,b1-t]});
 }
 const brush=new Proxy({set fillStyle(v){color=v},get fillStyle(){return color},save(){stack.push(m.slice())},restore(){m=stack.pop()},
  translate(x,y){transform(1,0,0,1,x,y)},rotate(a){transform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0)},fillRect:rect,roundRect:rect
 },{get(o,k){return k in o?o[k]:()=>{}}});
 streetSurface(brush,tile);return rows;
}
function projected([x,y,w,h],position,heading){
 const c=Math.cos(heading),s=Math.sin(heading);
 const cam=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,v])=>{const dx=u-position[0],dy=v-position[1];return[-s*dx+c*dy,.10-eye,c*dx+s*dy]});
 if(cam.every(q=>q[2]<near)||cam.every(q=>q[2]>1100)||cam.every(q=>q[0]>(q[2]+8)*1.2)||cam.every(q=>q[0]<-(q[2]+8)*1.2))return null;
 const pts=[];for(let i=0;i<cam.length;i++){const a=cam[i],b=cam[(i+1)%cam.length];if(a[2]>=near)pts.push(a);if((a[2]>=near)===(b[2]>=near))continue;const f=(near-a[2])/(b[2]-a[2]);pts.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,near])}
 return pts.map(([s,u,d])=>[W*.5+s*lens/d,H*.45-u*lens/d]);
}
const same=(a,b)=>a.length===b.length&&a.every(p=>b.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-5));
const single=tile=>Object.assign(Object.create(world),{at(x,y){return column(x)===column(tile.x)&&row(y)===row(tile.y)?tile:null}});
function draw(position,heading,sourceWorld=world,make=perspectiveView){
 globalThis.devicePixelRatio=1;const rows=[];let color,path=[];
 const ctx={set fillStyle(v){color=v},get fillStyle(){return color},createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
 beginPath(){path=[]},moveTo(...p){path.push(p)},lineTo(...p){path.push(p)},closePath(){},fill(){rows.push({color,points:path.slice()})},stroke(){}};
 const cv={getContext:()=>ctx,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 make(cv,{initial:heading,figure(){},canSee:()=>true}).frame({x:position[0],y:position[1],room:'street',world:sourceWorld,people:[],props:[],night:false,t:100});return rows;
}
function contains(p,q){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [x,y]=p[i],[u,v]=p[j];if((y>q[1])!==(v>q[1])&&q[0]<(u-x)*(q[1]-y)/(v-y)+x)hit=!hit}return hit}
const point=(p,position,heading)=>projected([p[0],p[1],.001,.001],position,heading)?.[0];
for(const f of fixtures)test('true YX retained '+f.type+' country road material bands and junction markings match original 2D source',()=>{
 const tile=get(f),position=[tile.x+80,tile.y+100],heading=Math.atan2(180,340);
 assert.equal(tile.key,f.key);assert.equal(tile.dy,0);assert.ok(!tile.rebuild&&!tile.fourLane&&layout(tile).rural);
 assert.equal(districtAtKm([(tile.x+420)/24000,(tile.y+280)/24000]),'YD-XL-XLC-YX');
 assert.equal(countryClass(Math.round(tile.x/840)),f.type);assert.equal(countryClass(Math.round(tile.y/720)),'access');
 assert.ok(ground.clear(position));assert.equal(blocker('street',...position,world,true),undefined);
 const expected=source(tile).map(q=>({...q,points:projected(q.rect,position,heading)})).filter(q=>q.points?.length);
 assert.ok(expected.length>12);
 const rows=draw(position,heading,single(tile));let last=-1;
 for(const q of expected){
  const found=rows.findIndex((r,i)=>i>last&&r.color===q.color&&same(r.points,q.points));
  assert.ok(found>last,'missing or reordered original '+JSON.stringify(q));last=found;
 }
 // Actual driving envelope is still the original two lanes, not visual shoulder width.
 for(const d of [-1,1]){assert.equal(onRoad(tile,tile.x+100,tile.y+280+d*70),true);assert.equal(onRoad(tile,tile.x+100,tile.y+280+d*74),false)}
});
test('actual adjacent access/gravel vertical roads retain one horizontal dirt track across the real seam',()=>{
 const west=get(fixtures[0]),east=get(fixtures[1]),cy=west.y+280,seam=east.x;
 const candidates=[[seam-100,cy-100],[seam-120,cy+100],[seam-200,cy-110],[seam+100,cy-100]],p=candidates.find(q=>ground.clear(q));
 assert.ok(p);const a=Math.atan2(cy+18-p[1],seam-p[0]),rows=draw(p,a);
 for(const q of [[seam-4,cy+18],[seam+4,cy+18]]){
  assert.ok(onRoad(world.at(...q),...q));const uv=point(q,p,a);assert.ok(uv);
  const last=rows.filter(r=>colors.has(r.color)&&contains(r.points,uv)).at(-1);
  assert.equal(last?.color,'#d7c389');
 }
});
test('collector vertical asphalt has the original priority over access horizontal at its actual intersection',()=>{
 const tile=get(fixtures[2]),p=[tile.x+80,tile.y+100],a=Math.atan2(180,340),rows=draw(p,a,single(tile)),q=[tile.x+420,tile.y+290];
 const last=rows.filter(r=>colors.has(r.color)&&contains(r.points,point(q,p,a))).at(-1);
 assert.equal(last?.color,'#747f77');
});
test('actual existing four-lane rural and signed road tiles do not receive new dirt bands',()=>{
 const wide=world.at(9740*width,originY(11755)),signed=world.at(9405*width,originY(11561));
 assert.ok(wide.fourLane&&wide.rural&&signed.rebuild);
 for(const [tile,p,a] of [[wide,[8181680,8463540],Math.PI/2],[signed,[7900464,8324580],-Math.PI/2]]){
  const rows=draw(p,a,single(tile));assert.equal(rows.filter(r=>['#9cc271','#d7c389','#d2b483','#c8a773'].includes(r.color)).length,0)
 }
});
