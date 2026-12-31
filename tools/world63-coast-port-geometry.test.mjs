import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coastFerryStops,coastDeck,coastFerryWater,createCoastFerry} from '../site/city2d-coast-ferry.js';
import {coastPortLand,coastPortApproach,coastPortAccess,coastCrossingAt,paintCoastCrossings} from '../site/city2d-coast-port-access.js';
import {pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';
import {streetRow} from '../site/city2d-grid.js';
import {createRoadClearance} from '../site/city2d-traffic.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const read=f=>JSON.parse(readFileSync(new URL('../development/map-versioning/rebuild/rail-map/'+f,import.meta.url),'utf8'));
const pin=read('pin.json'),district=openDistrict(read('districts/YD-CG-03-D01.json'));
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
const ids=new Set(read('directory.json').flatMap(d=>d.doors));
const world=nativeProjection({isLegacy:id=>ids.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const code=readFileSync(new URL('../site/city2d-rebuild-world.js',import.meta.url),'utf8');
const combineName=code.includes('function combineRebuildDistricts(')?'combineRebuildDistricts':'combine';
const i=code.indexOf('function '+combineName+'('),end=code.indexOf('function nativeLot(',i);
assert.ok(i>=0&&end>i);
const combine=new Function(code.slice(i,end)+';return '+combineName)();
const ground=streetGround(combine([district]),world),ferry=createCoastFerry(world);
assert.ok(ferry);
const originals=[
 [[13366560,1506728],[13366560,1506483],[13366560,1506453]],
 [[13370323,1506679],[13370323,1506434],[13370323,1506404]]
];
test('actual signed CG03: both original public terminals and unchanged old berths retain deterministic service',()=>{
 assert.equal(ferry.result.id,'north-bay-ferry:coast-pilot-v1');
 assert.ok(Math.abs(ferry.result.period-46134.15981839823)<1e-6);
 for(const [i,s] of coastFerryStops.entries()){
  assert.deepEqual(ferry.portAccess(s.name)[0],originals[i][0]);
  assert.deepEqual(ferry.portAccess(s.name).at(-1),originals[i][1]);
  assert.deepEqual(ferry.result.portData[i].terminal,originals[i][0]);
  assert.deepEqual(ferry.result.portData[i].foot,originals[i][1]);
  assert.deepEqual(i?ferry.result.legs[0].at(-1).b:ferry.result.legs[0][0].a,originals[i][2]);
  assert.equal(ground.lookup(Math.floor(s.x/840),streetRow(s.landY)).changed,false);
  assert.equal(onRoad(world.at(s.x,s.landY),s.x,s.landY),true);
  assert.equal(pedestrianRoadPlace(world.at(s.x,s.landY),s.x,s.landY),'zebra');
 }
});
test('actual signed land graph connects exact existing corner, public terminal and physical dock; no whole body intersects road without crossing or falls off the deck',()=>{
 for(const s of coastFerryStops){
  const approach=ferry.portApproach(s.name),access=ferry.portAccess(s.name),terminal=access[0];
  assert.deepEqual(approach.at(-1),terminal);
  assert.equal(ground.anchors(approach[0]).length,1);
  assert.equal(ground.anchors(terminal).length,1);
  assert.deepEqual(ground.walk(approach[0],terminal).points,approach);
  assert.deepEqual(ground.walk(terminal,approach[0]).points,approach.slice().reverse());
  assert.ok(approach.every((q,n)=>!n||ground.clear(approach[n-1],q)));
  const path=[...approach,...access.slice(1)];let land=0,sea=0;
  for(let k=1;k<path.length;k++){
   const [a,b]=[path[k-1],path[k]],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/2);let previous=null;
   for(let j=0;j<=n;j++){
    const p=a.map((v,d)=>v+(b[d]-v)*j/n);
    if(coastPortLand(...p)){
     assert.ok(ground.clear(p));assert.ok(!blocker('street',...p,world,true));
     assert.notEqual(pedestrianRoadPlace(world.at(...p),...p),'road');
     if(previous)assert.ok(ground.clear(previous,p));previous=p;land++;
    }else{
     assert.ok([[0,0],[-8,0],[8,0],[0,-8],[0,8]].every(([x,y])=>coastDeck(p[0]+x,p[1]+y)));
     previous=null;sea++;
    }
   }
  }
  assert.ok(land>100&&sea>50);
 }
});
test('unloaded district, ordinary carriageways, sea outside pier and unsafe deck edge are never admitted as new land approach',()=>{
 const empty=streetGround(combine([]),world);
 for(const s of coastFerryStops){
  assert.equal(empty.anchors([s.x,s.landY]).length,0);
  const off=[s.x+100,s.landY];
  assert.equal(onRoad(world.at(...off),...off),true);
  assert.equal(pedestrianRoadPlace(world.at(...off),...off),'road');
  assert.equal(ground.clear(off),false);
  assert.equal(coastFerryWater(s.x,s.berthY),true);
  assert.equal(ferry.walkable(s.x,s.berthY),false);
 }
 const e=coastFerryStops[1];
 assert.equal(coastDeck(e.x-31,e.endY+30),true);
 assert.equal(ferry.walkable(e.x-31,e.endY+30),false);
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(src,/if\(coastSea\(x,y\)\)return coastService\.walkable\(x,y\);/);
});
test('painted zebra uses the same surveyed rectangle as road classification, and actual vehicle clearance yields instead of pushing a pedestrian',()=>{
 for(const s of coastFerryStops){
  const tile=world.at(s.x,s.landY),painted=[],ctx={save(){},restore(){},fillStyle:'',fillRect(x,y,w,h){painted.push([x+tile.x,y+tile.y,w,h,this.fillStyle])}};
  paintCoastCrossings(ctx,tile,onRoad);
  const white=painted.filter(p=>p[4]==='#f9efd0');
  assert.ok(white.length>20);
  for(const [x,y,w,h] of white){
   assert.ok(coastCrossingAt(tile,x+w/2,y+h/2));
   assert.ok(onRoad(tile,x+w/2,y+h/2));
  }
  const [x,y]=[s.x,s.landY],foot={x,y,c:1,s:0,halfLength:8,halfWidth:8,kind:'pedestrian',level:'surface',roadPlace:pedestrianRoadPlace(tile,x,y)};
  const car={x,y,route:'port-car',angle:0,spin:0};
  const footprint=v=>({x:v.x,y:v.y,c:1,s:0,halfLength:20,halfWidth:12,kind:'vehicle',level:'surface'});
  const [actual]=createRoadClearance()([car],foot,1000,footprint);
  assert.equal(actual.brake,true);assert.equal(actual.yieldPrompt,'您先过');assert.ok(actual.x<x);
 }
});