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
import {drawRebuildExterior} from '../site/city2d-rebuild-exterior.js';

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











const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const tile=world.at(9405*width,originY(11561)),colors=new Set(['#d8c7a3','#d3a455','#f7cf71','#f8efd5']);
const fixtures=[
 {name:'horizontal road crossing',rect:[7900440,8324288,48,144],p:[7900464,8324580],heading:-Math.PI/2,segment:'street/junction-240823473/junction-240823474'},
 {name:'vertical road crossing',rect:[7900548,8324180,144,48],p:[7900400,8324204],heading:0,segment:'street/junction-240802645/junction-240823474'}
];
function source(f,s){
 const result=[];let m=[1,0,0,1,0,0],stack=[],color;
 const apply=([x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 function transform(a,b,c,d,e,f){const [A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]}
 function rect(x,y,w,h){
  if(!colors.has(color)||w<=0||h<=0)return;
  const pts=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(apply),u=Math.min(...pts.map(p=>p[0])),v=Math.min(...pts.map(p=>p[1])),r=Math.max(...pts.map(p=>p[0])),b=Math.max(...pts.map(p=>p[1]));
  const [a,k,w1,h1]=f.rect,cx=a+w1/2,cy=k+h1/2,vertical=h1>w1;
  // Only the source crossing's actual extended approach rectangle.
  if(vertical?(u<a||r>a+w1||v<cy-180||b>cy+180):(v<k||b>k+h1||u<cx-180||r>cx+180))return;
  if(color==='#d8c7a3'&&!((vertical&&r-u===48&&b-v===60)||(!vertical&&r-u===60&&b-v===48)))return;
  result.push({color,rect:[u,v,r-u,b-v]});
 }
 const brush=new Proxy({set fillStyle(v){color=v},get fillStyle(){return color},save(){stack.push(m.slice())},restore(){m=stack.pop()},
  translate(x,y){transform(1,0,0,1,x,y)},transform,fillRect:rect,roundRect:rect
 },{get(o,k){return k in o?o[k]:()=>{}}});
 drawRebuildExterior(brush,{blocks:[],segments:[s],bounds:tile.rebuild.bounds,flat:true});
 return result;
}
function draw(f,source=world,make=perspectiveView,batch=true){
 globalThis.devicePixelRatio=1;const rows=[];let paths=[],path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[];paths=[]},moveTo(...p){if(path.length)paths.push(path.slice());path=[p]},lineTo(...p){path.push(p)},closePath(){if(path.length)paths.push(path.slice());path=[]},
  fill(){for(const p of paths)rows.push({color,points:p});if(path.length)rows.push({color,points:path.slice()})},stroke(){}
 };
 if(!batch)delete brush.moveTo;
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 make(canvas,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world:source,people:[],props:[],night:false,t:100});return rows;
}
function projectRect([x,y,w,h],f){
 const c=Math.cos(f.heading),s=Math.sin(f.heading);
 return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,v])=>{const dx=u-f.p[0],dy=v-f.p[1],d=c*dx+s*dy;assert.ok(d>5);return[W*.5+(-s*dx+c*dy)*lens/d,horizon+(1.56*metre-.13)*lens/d]});
}
const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
const same=(a,b)=>a.length===b.length&&a.every(x=>b.some(y=>eq(x,y)));
const segment=f=>tile.rebuild.segments.find(s=>s.id===f.segment);
for(const f of fixtures)test('exact actual signed '+f.name+' uses original twelve stripes, approaches and tactile markings',()=>{
 const s=segment(f);assert.ok(s.crossings.some(r=>r.every((n,i)=>n===f.rect[i])));
 assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
 const expected=source(f,s),counts=Object.fromEntries([...colors].map(c=>[c,expected.filter(q=>q.color===c).length]));
 assert.deepEqual(counts,{'#d8c7a3':2,'#d3a455':2,'#f7cf71':14,'#f8efd5':12});
 for(const batch of [true,false]){
  const rows=draw(f,world,perspectiveView,batch);
  for(const q of expected)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect,f))).length,1,JSON.stringify(q));
 }
 const [x,y,w,h]=f.rect;assert.equal(tile.rebuild.place(x+w/2,y+h/2),'zebra');
});
test('existing no-crossing marker is checked each time; no new public permission or visual geometry is created',()=>{
 const f=fixtures[0],s=segment(f),expected=source(f,s);
 const prev=s.restrictions;
 try{
  s.restrictions=['no-crossing'];assert.equal(source(f,s).length,0);
  const rows=draw(f);
  for(const q of expected)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect,f))).length,0,JSON.stringify(q));
 }finally{s.restrictions=prev}
 // Original signed segment reused; the renderer must not cache a changed restriction.
 const rows=draw(f);
 for(const q of expected)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect,f))).length,1);
});
test('unloaded actual signed tile does not contribute crossing paint into the retained block or other geometry',()=>{
 const f=fixtures[0],expected=source(f,segment(f));
 const without=Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t?.key===tile.key?null:t}});
 const rows=draw(f,without);
 for(const q of expected)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect,f))).length,0);
});

test('the same retained tile cannot reuse a previous crossing rectangle after a synthetic local geometry replacement',()=>{
 const f=fixtures[0],s=segment(f),old=source(f,s),prior=s.crossings;
 const moved=f.rect.slice();moved[0]+=2;
 const next={...f,rect:moved};
 try{
  // Only a disposable in-memory fixture is changed. No signed/production
  // map or route classification is written by this visual cache check.
  s.crossings=prior.map(r=>r.every((n,i)=>n===f.rect[i])?moved:r);
  const expected=source(next,s),rows=draw(next);
  for(const q of expected)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect,next))).length,1);
  assert.equal(rows.filter(r=>r.color==='#f8efd5'&&same(r.points,projectRect(old.find(q=>q.color==='#f8efd5').rect,f))).length,0);
 }finally{s.crossings=prior}
 const rows=draw(f);for(const q of old)assert.equal(rows.filter(r=>r.color===q.color&&same(r.points,projectRect(q.rect,f))).length,1);
});
