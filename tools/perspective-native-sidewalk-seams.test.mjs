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

import * as view from '../site/city2d-perspective.js';
const {perspectiveView,nativeFootways}=view;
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





import {streetSurface,localFootwaySpan,parkingBays,pedestrianRoadPlace} from '../site/city2d-streets.js';
const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const fixtures=[
 {tile:[9399,11565],seam:[9399,11564],axis:'vertical',side:1,p:[7895673.0071607055,8326804],target:[7895680.515977108,8326960],along:160,span:[502.51597710821613,538.5159771082161]},
 {tile:[9404,11559],seam:[9405,11559],axis:'horizontal',side:1,p:[7899900,8323014],target:[7900060,8323049],along:700,span:[551,587]}
];
function draw(world,p,heading){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],subpaths=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[];subpaths=[]},closePath(){if(path.length)subpaths.push(path);path=[]},
  moveTo(...q){if(path.length)subpaths.push(path);path=[q]},lineTo(...q){path.push(q)},
  fill(){for(const p of [...subpaths,...(path.length?[path]:[])])polygons.push({color,points:p.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function project(p,heading,[x,y],z=.09){
 const c=Math.cos(heading),s=Math.sin(heading),u=x-p[0],v=y-p[1],d=c*u+s*v;
 assert.ok(d>5);
 return [W*.5+(-s*u+c*v)*lens/d,horizon-(z-1.56*metre)*lens/d];
}
function inside(poly,[x,y]){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [a,b]=poly[i],[u,v]=poly[j];
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)hit=!hit;
 }
 return hit;
}
const covered=(rows,q)=>rows.some(r=>r.color==='#ebd9b7'&&inside(r.points,q));
function oldCells(tile){
 let color,path;const cells=[];
 const brush=new Proxy({
  set fillStyle(v){color=v},get fillStyle(){return color},
  beginPath(){path=null},roundRect(x,y,w,h){path=[x,y,w,h]},
  fill(){if(path&&['#ebd9b1','#c4ad83'].includes(color))cells.push(path)}
 },{get:(t,k)=>k in t?t[k]:(()=>{}),set:(t,k,v)=>{t[k]=v;return true}});
 streetSurface(brush,tile);
 return cells;
}
const areaSum=rows=>rows.reduce((s,r)=>s+r[2]*r[3],0);
function equivalent(tile,runs){
 const original=oldCells(tile);
 assert.ok(original.length,'real two-dimensional footway cells');
 assert.ok(Math.abs(areaSum(original)-areaSum(runs))<1e-7,'coalescing retains exactly the original painted area');
 const contains=([a,b,w,h],[x,y,u,v])=>a<=x+1e-8&&b<=y+1e-8&&a+w+1e-8>=x+u&&b+h+1e-8>=y+v;
 assert.ok(original.every(cell=>runs.some(r=>contains(r,cell))),'never bridge an unpainted original cell');
 assert.ok(runs.length<original.length,'merge only identical adjacent cells');
 return original;
}
for(const f of fixtures)test('real retained sidewalk beside signed measured seam '+f.tile.join('/'),()=>{
 const [i,j]=f.tile,tile=world.at(i*width,originY(j));assert.equal(ground.lookup(i,j).changed,false);
 assert.equal(ground.lookup(...f.seam).changed,true);
 const span=localFootwaySpan(tile,f.axis,f.along,f.side,parkingBays(tile));assert.deepEqual(span,f.span);
 assert.ok(Math.abs(span[1]-span[0]-36)<1e-9);
 for(const p of [f.p,f.target]){
  assert.ok(ground.clear(p));assert.equal(blocker('street',...p,world,true),undefined);
  assert.equal(pedestrianRoadPlace(tile,...p),null);
 }
 const heading=Math.atan2(f.target[1]-f.p[1],f.target[0]-f.p[0]),rows=draw(world,f.p,heading);
 assert.ok(covered(rows,project(f.p,heading,f.target)),'authored pedestrian pavement must be visible in eye space');
 if(f.axis==='horizontal'){
  // Actual paved parking bypass ends at the existing measured next tile.
  // The original clearance already links both points; no path is inserted.
  const a=[7900180,8323049],b=[7900200,8323076],next=world.at(...b);
  assert.ok(next.rebuild.onFootway(...b));assert.ok(ground.clear(a,b));
  assert.ok(covered(rows,project(f.p,heading,b,.11)));
 }
 const runs=nativeFootways(tile,parkingBays(tile));
 equivalent(tile,runs);
 assert.strictEqual(nativeFootways(tile,parkingBays(tile)),runs,'stable native tile reuses the cached exact runs');
});
test('existing water and rail exclusions agree exactly with old painter; cache must follow changing geometry',()=>{
 const tile=world.at(9404*width,originY(11559)),overlay=Object.assign(Object.create(tile),{
  // Isolated synthetic obstruction to exercise the existing renderer's
  // exclusion algorithm on the actual native geometry, never a map edit.
  water:[700,568,40,34],footwayRail:[(x,y,margin)=>x<590-margin||x>615+margin]
 });
 const dry=nativeFootways(tile),wet=nativeFootways(overlay);equivalent(overlay,wet);
 assert.ok(areaSum(wet)<areaSum(dry));
 overlay.water[0]=740;
 overlay.footwayRail[0]=(x,y,margin)=>x<620-margin||x>650+margin;
 const changed=nativeFootways(overlay);equivalent(overlay,changed);
 assert.notStrictEqual(changed,wet,'same object with different pond and rail must invalidate');
 assert.notDeepEqual(changed,wet);
 assert.strictEqual(nativeFootways(overlay),changed);
});
test('four-lane and signed bridge retain their existing separately validated ground',()=>{
 const t=world.at(9402*width,originY(11555));assert.ok(t.fourLane);assert.deepEqual(nativeFootways(t),[]);
 const measured=world.at(9560*width,originY(11561));assert.ok(measured.rebuild.waterRects.length);assert.deepEqual(nativeFootways(measured),[]);
});
