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
import {homes} from '../site/city2d-orbit.js';
import {storeyMetres} from '../site/city2d-towers.js';
import {verifyLot} from '../site/city2d-map-contract.js';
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
const world={at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??original.at(x,y));
  return cache.get(k);
}};
const fixtures=[
 {id:'road-965959729',rect:[7836996,8346322,596,1276],door:[7836972,8346960],point:[7836696,8346122],levels:4},
 {id:'xlb-yd-xl-xlc-satellite-0004-11',rect:[7522036,8178416,736,584],door:[7522404,8178392],point:[7521836,8179300],levels:6},
 {id:'xlb-yd-xl-xlc-dispersed-0005-1',rect:[7887474,8097056,1092,692],door:[7888020,8097032],point:[7887174,8097948],levels:3},
];
const W=400,H=800,horizon=H*.45,lens=Math.min(W*.91,H*1.28);
globalThis.devicePixelRatio=1;
function draw(world,p,heading){
 const polygons=[];let path=[],color;
 const ctx={
  set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...p){path.push(p)},
  fill(){polygons.push({color,points:path.slice()})},stroke(){},
 };
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function expectedWalls(rect,levels,use,p,heading,height=levels*metre*storeyMetres({use})){
 const [x,y,w,h]=rect,points=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],c=Math.cos(heading),s=Math.sin(heading);
 const project=([u,v],z)=>{
  const d=c*(u-p[0])+s*(v-p[1]);
  assert.ok(d>5);
  return [W*.5+(-s*(u-p[0])+c*(v-p[1]))*lens/d,horizon-(z-1.56*metre)*lens/d];
 };
 return points.flatMap((a,i)=>{
  if(i===0&&p[1]>y||i===1&&p[0]<x+w||i===2&&p[1]<y+h||i===3&&p[0]>x)return [];
  const b=points[(i+1)%4];
  return [[project(a,0),project(b,0),project(b,height),project(a,height)]];
 });
}
const matches=(polygons,q)=>polygons.filter(({points:p})=>p.length===4&&p.every((v,i)=>v.every((n,j)=>Math.abs(n-q[i][j])<1e-7))).length;
function scanned(p){
 const out=[];
 for(let j=row(p[1]-820);j<=row(p[1]+820);j++)for(let i=column(p[0]-820);i<=column(p[0]+820);i++)
  out.push(world.at(i*width,originY(j)));
 return out;
}
for(const f of fixtures)test('signed measured footprint in first person: '+f.id,()=>{
 const lot=district.locate(f.id);assert.ok(lot);verifyLot(lot);
 assert.ok(ground.clear(lot.point));assert.ok(ground.anchors(lot.point).length>0);
 assert.deepEqual(lot.rect,f.rect);assert.deepEqual(lot.point,f.door);assert.equal(lot.spec.levels,f.levels);
 assert.ok(Math.abs(lot.spec.grossM2-f.rect[2]*f.rect[3]*f.levels/metre**2)<1e-6);
 assert.ok(ground.clear(f.point),'the camera is reachable on signed ground');
 assert.equal(ground.clear([f.rect[0]+f.rect[2]/2,f.rect[1]+f.rect[3]/2]),false,'physical building remains solid');
 const tiles=scanned(f.point);
 assert.ok(tiles.every(t=>!t.lots.some(q=>q.measured?.id===f.id)),'door-owner tile is genuinely outside the first-person scan');
 assert.ok(tiles.filter(t=>t.rebuild?.blocks.some(b=>b.lots.some(q=>q.id===f.id))).length>1,'same verified building comes from multiple loaded blocks/tiles');
 const heading=Math.atan2(f.rect[1]+f.rect[3]/2-f.point[1],f.rect[0]+f.rect[2]/2-f.point[0]);
 const polygons=draw(world,f.point,heading);
 const expected=expectedWalls(f.rect,f.levels,lot.spec.use,f.point,heading);
 assert.ok(expected.length>=1);
 assert.ok(expected.some(q=>matches(polygons,q)===1),'physical wall missing or duplicated in first-person projection');
 assert.ok(expected.every(q=>matches(polygons,q)<=1),'duplicate geometry in one frame');
 // When the active verified measured tiles no longer exist, the same
 // perspective render must not continue to paint their previous parcels.
 const unloaded=draw(original,f.point,heading);
 assert.ok(expected.every(q=>matches(unloaded,q)===0),'stale measured building survives unload');
});
test('measured owner and multiple touching tiles still project one real facade, with the exact signed width and level height',()=>{
 const f=fixtures[0],lot=district.locate(f.id),[x,y,w,h]=lot.rect;
 const p=[f.door[0]-16,f.door[1]+5];
 assert.ok(ground.clear(p));
 assert.ok(scanned(p).some(t=>t.lots.some(q=>q.measured?.id===f.id)));
 const heading=Math.atan2(y+h/2-p[1],x+w/2-p[0]),polygons=draw(world,p,heading);
 const expected=expectedWalls(lot.rect,lot.spec.levels,lot.spec.use,p,heading);
 assert.equal(expected.length,1);
 assert.equal(matches(polygons,expected[0]),1);
});
test('an unchanged native building still renders its original physical facade',()=>{
 // The retained historic core is physical artwork even when its old
 // marker links elsewhere. Its previously existing silhouette is not
 // recreated by the measured-block collector.
 const tile=original.at(coreX+100,coreY+100),lot=homes.find(q=>q.plotId==='school');
 assert.equal(tile.key,0);assert.ok(lot.original);
 const solid=buildingSolid(tile,lot),r=[solid.x,solid.y,solid.width,solid.depth];
 const p=[tile.x+lot.u,tile.y+lot.v+90],heading=-Math.PI/2;
 const expected=expectedWalls(r,solid.levels,lot.use,p,heading,solid.height);
 assert.equal(expected.length,1);
 assert.equal(matches(draw(original,p,heading),expected[0]),1);
});
