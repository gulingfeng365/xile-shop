import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetRow} from '../site/city2d-grid.js';
import {rail,express} from '../site/city2d-corridors.js';
import {arterialHalf} from '../site/city2d-network.js';
import {flows,roadVehicleFootprint,stationaryRoadOverlap,ordinaryApproachGuard,createRoadClearance} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {installation} from '../site/city2d-junction.js';
import {signalPhase} from '../site/city2d-streets.js';

// Same nine retained grade-separated road queries as the existing
// expressway verification, now vertical instead of horizontal.
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const signedFile=process.env.XILE_ACTUAL_YX_DISTRICT;
let world=native;
if(signedFile){
 const bytes=await readFile(signedFile);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const raw=JSON.parse(bytes),area=openDistrict(raw),ground=streetGround(area,native),cache=new Map();
 assert.equal(raw.district,'YD-XL-XLC-YX');
 world=Object.assign(Object.create(native),{at(x,y){
  const i=Math.floor(x/840),j=streetRow(y),key=i+','+j;
  if(!cache.has(key)){
   const q=ground.lookup(i,j);
   cache.set(key,q.changed?measuredTile(ground,area,i,j):q.tile)
  }
  return cache.get(key)
 }});
}
const src=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const bodyFn=src.match(/function inTunnel\([^}]+?\}/)?.[0];assert.ok(bodyFn,'same production deck classifier');
const inTunnel=Function('arterialHalf','rail','express',bodyFn+';return inTunnel')(arterialHalf,rail,express);
const fp=v=>({...roadVehicleFootprint(v),route:v.route,kind:'car',
 level:inTunnel(world.at(v.x,v.y),v.x,v.y,v.angle)?'underpass':'surface'});
const row=11583,cols=[9405,9429,9456],tile=(i,j=row)=>world.at(streetX(i),streetY(j));
const sample=(tile,t,w=world)=>flows(tile,t,null,null,w);
const local=(i)=>[tile(i,row-1),tile(i,row),tile(i,row+1)];

for(const i of cols)test('actual grade-separated spine '+i+' keeps one physical north/south slot through all three tiles and both signed time directions',()=>{
 const tiles=local(i),middle=tiles[1],previous=new Map(),trips=new Map();
 assert.equal(middle.avenue.road,'文昌快速路');assert.ok(middle.network.tunnel&&middle.network.spine);
 assert.ok(tiles.every(t=>!t.rebuild&&t.network.spine.number===middle.network.spine.number));
 let samples=0;
 for(let t=-8000;t<=16000;t+=40){
  const current=new Map();
  for(const a of tiles)for(const v of sample(a,t)){
   if(v.axis!==1)continue;
   assert.equal(current.has(v.route),false,'same route assigned two poses');current.set(v.route,v);
   const b=fp(v),last=previous.get(v.route);
   if(a===middle){
    assert.equal(v.underpassSlot,true);
    assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle),'real full vehicle hull must clear all native road props and banks');
    samples++;
   }
   if(last){
    assert.ok((v.y-last.y)*v.d>=-.001,'never reverse due to portal tile');
    assert.ok(Math.hypot(v.x-last.x,v.y-last.y)<=30,'no frame jump');
    assert.ok(Math.abs(v.x-last.x)<1e-6,'same physical inner/outer lane across both edges');
    assert.equal(v.shape,last.shape);assert.deepEqual(v.owner,last.owner);assert.equal(v.d,last.d);
   }
   const trip=trips.get(v.route)??{d:v.d,tiles:new Set()};
   trip.tiles.add(streetRow(v.y));trips.set(v.route,trip);
  }
  previous.clear();for(const [k,v] of current)previous.set(k,v);
 }
 assert.ok(samples>200,'no missing nominal car positions in the real underpass');
 for(const d of [-1,1])assert.ok([...trips.values()].some(r=>r.d===d&&r.tiles.size===3),'same route across all blocks in both directions');
});

const cold=[
 [9405,560,3440],[9429,560,3600],[9456,4320,7200]
];
for(const [i,south,north] of cold)test('actual cold enter/reload at '+i+' restores legal lower traffic without intersecting surface traffic or another lower car',()=>{
 const middle=tile(i);
 for(const [d,t] of [[1,south],[-1,north]]){
  const nominal=sample(middle,t),below=nominal.find(v=>v.axis===1&&v.d===d&&fp(v).level==='underpass');
  assert.ok(below,'current actual route slot is missing on a cold view');
  const above=nominal.find(v=>v.axis===0&&stationaryRoadOverlap(fp(v),{...fp(below),level:'surface'}));
  assert.ok(above,'actual upper/lower projection overlap at this recorded phase');
  const a=fp(above),b=fp(below);assert.equal(a.level,'surface');assert.equal(b.level,'underpass');
  assert.equal(stationaryRoadOverlap(a,b),false);
  // Separate new motion instances model a cold view and a reload at the
  // same actual time. They must not depend on an earlier camera approach.
  for(let reload=0;reload<2;reload++){
   const move=createAmbientMotion();
   const out=move([above,below],t,{world,footprint:fp,isVisible:()=>true});
   assert.equal(out.length,2);
   assert.deepEqual(out.map(v=>[v.route,v.x,v.y]).sort(),[above,below].map(v=>[v.route,v.x,v.y]).sort());
  }
  // Another genuine slot four cycles later follows this exact lane.
  // Reuse its full body as a stopped lower-deck collision fixture in this
  // isolated real location; no real actor/vehicle data is written.
  const other=[16000,32000,48000,64000,80000,96000].flatMap(offset=>sample(middle,t+offset))
   .find(v=>v.axis===1&&v.d===d&&v.route!==below.route&&stationaryRoadOverlap(fp(v),b));
  assert.ok(other,'independent actual lower route occupying the same lane');
  const blocked=createAmbientMotion()([above,below],t,{world,footprint:fp,solid:[fp(other)],isVisible:()=>true});
  assert.equal(blocked.some(v=>v.route===below.route),false,'do not bypass lower deck collision');
  assert.equal(blocked.some(v=>v.route===above.route),true,'lower queue is not an upper deck obstruction');
 }
});
test('no extra second road through a tram avenue, non-spine express segment, disconnected or unavailable live map',()=>{
 const tram=tile(9405,11596),segment=tile(9406),grade=tile(9405);
 assert.ok(tram.avenue.tram&&!tram.network.tunnel);
 assert.ok(segment.avenue&&!segment.network?.spine);
 for(let t=0;t<8000;t+=200){
  assert.ok(sample(tram,t).every(v=>v.axis===0));
  assert.ok(sample(segment,t).every(v=>v.axis===0));
  assert.ok(sample(grade,t,{at:()=>null}).every(v=>v.axis===0));
  const wrong={at:(x,y)=>y<grade.y?tile(9429,row-1):world.at(x,y)};
  assert.ok(sample(grade,t,wrong).every(v=>v.axis===0));
  const staleCentre={at:(x,y)=>streetRow(y)===row?tile(9406):world.at(x,y)};
  assert.ok(sample(grade,t,staleCentre).every(v=>v.axis===0));
 }
});

// Run the existing swept, collision-aware actual ambient solver rather than
// only asserting nominal route positions. Both directions must enter and
// leave the actual grade-separated street. No upper road is blocked by an
// underground moving vehicle, and lower hulls remain hard obstacles.
for(const i of cols)test('actual portal solver clears both lanes continuously '+i,()=>{
 const tiles=[tile(i,row-2),...local(i),tile(i,row+2)],middle=tiles[2];
 const keep=createRoadClearance(),move=createAmbientMotion(),previous=new Map(),trips=new Map();
 const view={left:middle.x,right:middle.x+840,top:tiles[0].y,bottom:tiles.at(-1).y+720};
 const visible=v=>v.x>=view.left&&v.x<view.right&&v.y>=view.top&&v.y<view.bottom;
 const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
  const q=world.at(x,y);return q&&!q.place?.bend&&!q.avenue&&!q.network?.tunnel&&!q.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)
 });
 let movements=0;
 for(let t=0;t<=25000;t+=50){
  const nominal=tiles.flatMap(q=>sample(q,t)),rules=new Map(tiles.flatMap(a=>{const node=installation(a);return node?.signal?[[a,{node,lights:signalPhase(t)}]]:[]}));
  const now=move(keep(nominal,[],t,fp,null,world),t,{world,footprint:fp,isVisible:visible,viewport:view,resumeGround,canAdvance:ordinaryApproachGuard(rules)});
  assert.equal(new Set(now.map(v=>v.route)).size,now.length);
  const vertical=now.filter(v=>v.axis===1&&v.route.startsWith('v'+i+'/'));
  for(let a=0;a<vertical.length;a++)for(let b=a+1;b<vertical.length;b++)
   assert.equal(stationaryRoadOverlap({...fp(vertical[a]),level:'surface'},{...fp(vertical[b]),level:'surface'}),false,'same vertical road must not interpenetrate during portal handoff');
  for(const v of vertical){
   const p=previous.get(v.route);if(p){
    assert.ok((v.y-p.y)*v.d>=-.001);assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=245*.05+.001);
    if(Math.hypot(v.x-p.x,v.y-p.y)>1e-4)movements++;
   }
   if(streetRow(v.y)===row){const b=fp(v);assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle));}
   const trip=trips.get(v.route)??{d:v.d,rows:new Set()};trip.rows.add(streetRow(v.y));trips.set(v.route,trip);
  }
  previous.clear();for(const v of vertical)previous.set(v.route,v);
 }
 assert.ok(movements>100);
 for(const d of [-1,1])assert.ok([...trips.values()].some(q=>q.d===d&&[row-1,row,row+1].every(r=>q.rows.has(r))),'actual accepted body must traverse both portals in both directions');
});
