import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {metre} from '../site/city2d-grid.js';

import {blocker} from '../site/city2d-geometry.js';

import {perspectiveView} from '../site/city2d-perspective.js';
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





// The actual public ground collider is 5x2m or 2x5m; the existing
// public station point is outside its geometry. No new route, title,
// permission, or clear-through point is introduced by this drawing.
const fixtures=[
 {id:'xlr-local-xlb-yd-xl-xlc-main-0001-257-from',facing:'N',rect:[7873428,8313638,120,48],point:[7873488,8313716],heading:-Math.PI/2,tint:'#196b75'},
 {id:'xlr-yd-xl-xlc-dispersed-0001-from',facing:'S',rect:[8112492,8515594,120,48],point:[8112552,8515564],heading:Math.PI/2,tint:'#196b75'},
 {id:'xlr-yd-xl-xlc-hamlet-0001-from',facing:'W',rect:[7647018,8456152,48,120],point:[7647096,8456212],heading:Math.PI,tint:'#196b75'},
 {id:'xlr-yd-xl-xlc-hamlet-0001-to',facing:'E',rect:[7656894,8495248,48,120],point:[7656864,8495308],heading:0,tint:'#196b75'},
 {id:'xlp-xlb-yd-xl-xlc-hamlet-0004-11-xlb-yd-xl-xlc-hamlet-0004-4i-b',facing:'W',rect:[7673058,8542552,48,120],point:[7673136,8542612],heading:Math.PI,tint:'#9a4d22'}
];
const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const samePoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
function draw(world,f){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.point[0],y:f.point[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function wallPanel(f,height=2.5*metre){
 const [u,v,w,d]=f.rect;
 const corners=[[u,v],[u+w,v],[u+w,v+d],[u,v+d]],i={N:2,E:3,S:0,W:1}[f.facing];
 const a=corners[i],b=corners[(i+1)%4],c=Math.cos(f.heading),s=Math.sin(f.heading);
 const pr=([x,y],z)=>{
  const dx=x-f.point[0],dy=y-f.point[1],depth=c*dx+s*dy;
  assert.ok(depth>5);
  return [W*.5+(-s*dx+c*dy)*lens/depth,horizon-(z-1.56*metre)*lens/depth];
 };
 return [pr(a,0),pr(b,0),pr(b,height),pr(a,height)];
}
const panels=(rows,f)=>rows.filter(r=>r.color===f.tint&&samePoints(r.points,wallPanel(f))).length;
const oldPanels=(rows,f)=>rows.filter(r=>r.color==='#227e74'&&samePoints(r.points,wallPanel(f,72))).length;
for(const f of fixtures)test('signed street lift geometry remains visible '+f.id,()=>{
 const near=area.around([f.rect[0]-20,f.rect[1]-20,f.rect[2]+40,f.rect[3]+40]);
 const lift=near.flatMap(b=>b.stations??[]).find(s=>s.id===f.id);
 assert.ok(lift);assert.deepEqual(lift.rect,f.rect);assert.deepEqual(lift.point,f.point);assert.equal(lift.facing,f.facing);
 assert.equal(lift.rect[2]*lift.rect[3]/metre**2,10);
 const gate=area.metro.gates.get(lift.id);assert.ok(gate);assert.deepEqual(gate.entry.point,lift.point);
 const tile=world.at(...lift.shaft),[x,y,w,d]=lift.rect;
 assert.ok(tile.boxes.some(box=>same(box.slice(0,4),[x-tile.x,y-tile.y,w,d])&&box[4]==='lift'));
 assert.ok(blocker('street',...lift.shaft,world,true),'the actual shaft is solid');
 assert.ok(!ground.clear(lift.shaft),'the actual shaft cannot become a walk shortcut');
 assert.ok(ground.clear(f.point));assert.ok(ground.anchors(f.point).length);
 assert.ok(world.at(...f.point).rebuild.onFootway(...f.point));
 assert.equal(blocker('street',...f.point,world,true),undefined);
 const rows=draw(world,f);
 assert.equal(oldPanels(rows,f),0,'generic old station box must not be painted behind the real lift');
 assert.equal(panels(rows,f),1,'same actual exterior face must appear once');
 // Native frame and unloaded/other district state must not paint retained
 // station geometry from the preceding loaded district.
 assert.equal(panels(draw(original,f),f),0);
});
test('multiple loaded block references cannot duplicate the single measured lift; off-tile context cannot invent it',()=>{
 const f=fixtures[0],tile=world.at(f.rect[0]+f.rect[2]/2,f.rect[1]+f.rect[3]/2);
 const b=tile.rebuild.blocks.find(b=>b.stations?.some(s=>s.id===f.id));assert.ok(b);
 let repeats=0,refs=0;
 const duplicate=Object.assign(Object.create(world),{at(x,y){
  const t=world.at(x,y);if(!t.rebuild)return t;
  if(t.rebuild.blocks.includes(b))refs++;
  if(t.key===tile.key){repeats++;return {...t,rebuild:{...t.rebuild,blocks:[...t.rebuild.blocks,b,b]}}}
  return t;
 }});
 assert.equal(panels(draw(duplicate,f),f),1);assert.ok(repeats);assert.ok(refs>1,'actual neighbouring loaded tile references share the same block');
 const offTile=Object.assign(Object.create(world),{at(x,y){
  const t=world.at(x,y);if(!t.rebuild)return t;
  return {...t,rebuild:{...t.rebuild,blocks:t.rebuild.blocks.filter(q=>q!==b).concat(t.key===tile.key?[]:[b])}};
 }});
 assert.equal(panels(draw(offTile,f),f),0,'a neighbouring contextual block alone cannot create geometry after its occupying tile is unavailable');
});

test('actual cross-tile measured station remains a visible solid when its gate-owner tile is absent',()=>{
 const f=fixtures[2],a=world.at(...f.point),[x,y,w,h]=f.rect;
 const other=world.at(x+w/2,y+h-.1);
 assert.notEqual(a.key,other.key);
 assert.ok(a.rebuild.gates.has(f.id));
 assert.equal(other.rebuild.gates.has(f.id),false);
 assert.ok(other.boxes.some(b=>same(b.slice(0,4),[x-other.x,y-other.y,w,h])&&b[4]==='lift'));
 const withoutOwner=Object.assign(Object.create(world),{at(x,y){
  const t=world.at(x,y);return t.key===a.key?null:t;
 }});
 const rows=draw(withoutOwner,f);
 assert.equal(oldPanels(rows,f),0);
 assert.equal(panels(rows,f),1,'signed occupying neighbour preserves real shaft, even with no gate-owner tile');
});
