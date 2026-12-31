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

import {perspectiveView,buildingSolid} from '../site/city2d-perspective.js';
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





import {homes} from '../site/city2d-orbit.js';
import {storeyMetres} from '../site/city2d-towers.js';
import {verifyLot} from '../site/city2d-map-contract.js';
// Retained tower types come from the actual nativeProjection mounted
// alongside the verified new map, not an unmounted procedural example.
const fixtures=[
 {tile:[9417,11566],id:'road-963710524',w:312,d:282,levels:15,style:1,p:[7910460,8327855],tiers:[[290,272,5,2,5],[281,268,7,7,4],[272,264,9,11,4]]},
 {tile:[9409,11565],id:'road-963627176',w:220,d:224,levels:15,style:3,p:[7903684,8327068],tiers:[[194,214,5,2,7],[185,210,7,9,6]]},
 {tile:[9403,11563],id:'road-963460520',w:220,d:224,levels:12,style:2,p:[7898644,8325628],tiers:[[194,214,5,2,10]]}
];
const colors=['#d89e6e','#e8cba1','#a4c4ae','#d5b278','#dba38a'];
const W=600,H=720,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const samePoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
function draw(world,p,heading){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function projection(p,heading){
 const c=Math.cos(heading),s=Math.sin(heading);
 return ([x,y,z])=>{
  const u=x-p[0],v=y-p[1],depth=c*u+s*v;
  assert.ok(depth>5);
  return [W*.5+(-s*u+c*v)*lens/depth,horizon-(z-1.56*metre)*lens/depth];
 };
}
const exact=(rows,tint,points)=>rows.filter(r=>r.color===tint&&samePoints(r.points,points)).length;
const south=(x,v,w,lo,hi)=>[[x+w,v,lo],[x,v,lo],[x,v,hi],[x+w,v,hi]];
for(const f of fixtures)test('retained tower actual podium and upper setback dimensions '+f.id,()=>{
 const [i,j]=f.tile,info=ground.lookup(i,j);
 assert.equal(info.changed,false,'signed current map retains this tile rather than replacing it');
 const tile=world.at(i*width,originY(j)),l=tile.lots.find(l=>l.plotId===f.id);
 assert.ok(l?.tower&&!l.measured&&!tile.rebuild);
 assert.deepEqual(tile.stops[l.plotId].slice(0,2),f.p);
 assert.equal(l.w,f.w);assert.equal(l.footprint,f.d);assert.equal(l.tower.floors,f.levels);assert.equal(l.tower.style,f.style);
 assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
 const solid=buildingSolid(tile,l),story=metre*storeyMetres(l),bottom=solid.y+solid.depth,centre=solid.x+solid.width/2;
 assert.ok(Math.abs(solid.height-f.levels*story)<1e-9);assert.equal(solid.width,f.w);assert.equal(solid.depth,f.d);
 assert.ok(blocker('street',centre,solid.y+solid.depth/2,world,true),'actual base remains solid');
 const heading=-Math.PI/2,q=projection(f.p,heading),rows=draw(world,f.p,heading),color=colors[l.id%5];
 assert.equal(exact(rows,color,south(solid.x,bottom,solid.width,0,solid.height).map(q)),0,'no invented full-width upper floors');
 assert.equal(exact(rows,color,south(solid.x,bottom,solid.width,0,2*story).map(q)),1,'original two-storey podium stays exact');
 let finalLevel=2;
 for(const [w,d,inset,base,n] of f.tiers){
  assert.equal(base,finalLevel);finalLevel+=n;
  const southEdge=bottom-inset,topEdge=southEdge-d;
  const x=centre-w/2;
  assert.equal(exact(rows,color,south(x,southEdge,w,base*story,(base+n)*story).map(q)),1);
  // Verify the tier's real depth as well, not only frontage. Since the
  // standing point faces the south facade, the cap is its back edge.
  const cap=[[x,topEdge,(base+n)*story],[x+w,topEdge,(base+n)*story],[x+w,southEdge,(base+n)*story],[x,southEdge,(base+n)*story]];
  const roofs=['#a55e44','#80634e','#5c8272','#957046','#a47161'];
  assert.equal(exact(rows,roofs[l.id%5],cap.map(q)),1,'actual tier depth, width and elevation match existing orbit mass');
 }
 assert.equal(finalLevel,f.levels);
});
test('signed six-storey measured housing stays an unmodified exact full footprint',()=>{
 const l=district.locate('xlb-yd-xl-xlc-satellite-0004-11');verifyLot(l);
 assert.equal(l.spec.levels,6);
 const [x,y,w,d]=l.rect,p=[7522404,8178332],heading=Math.PI/2,q=projection(p,heading);
 const seed=[...l.id].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,0);
 const h=l.spec.levels*metre*storeyMetres(l.spec);
 assert.ok(ground.clear(p));assert.equal(blocker('street',...p,world,true),undefined);
 const rows=draw(world,p,heading);
 assert.equal(exact(rows,colors[(l.source?.lotId??seed)%5],[[x,y,0],[x+w,y,0],[x+w,y,h],[x,y,h]].map(q)),1);
});
