import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,ordinaryApproachGuard,createRoadClearance} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {installation} from '../site/city2d-junction.js';
import {signalPhase} from '../site/city2d-streets.js';

// Actual R929 sealed YX district asset 8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4.
// All nine surveyed queries retain their original roads: Wenchang expressway,
// three grade-separated intersections and each directly adjacent segment.
// Full precise district may be supplied independently for verification.
const base=expand(region(simulate(0)),0,()=>{}),j=11583,crossings=[9405,9429,9456];
const neighbors=i=>[i-1,i,i+1].map(k=>base.at(streetX(k),streetY(j)));
test('actual sealed YX district retains the nine road tiles exercised below',{skip:!process.env.XILE_ACTUAL_YX_DISTRICT},async()=>{
 const bytes=await readFile(process.env.XILE_ACTUAL_YX_DISTRICT);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const raw=JSON.parse(bytes),area=openDistrict(raw),ground=streetGround(area,nativeProjection({isLegacy:()=>false}).streets(base));
 assert.equal(raw.district,'YD-XL-XLC-YX');
 for(const i of crossings)for(const k of [i-1,i,i+1]){
  const q=ground.lookup(k,j);assert.equal(q.changed,false);assert.equal(q.tile.avenue.road,'文昌快速路');assert.equal(!!q.tile.network?.tunnel,k===i);
 }
});
for(const i of crossings)test('actual expressway crossing '+i+': one immutable route clock, no duplicate or backward seam jumps',()=>{
 const tiles=neighbors(i);assert.equal(tiles[1].avenue.road,'文昌快速路');
 assert.deepEqual(tiles.map(t=>!!t.network?.tunnel),[false,true,false]);
 const previous=new Map();let duplicate=0,jumps=0,backwards=0,through=0;
 for(let t=0;t<=16000;t+=40){
  const current=new Map();
  for(const tile of tiles)for(const v of flows(tile,t)){
   assert.ok(v.route.startsWith('a'+j+'/'));
   if(current.has(v.route)){duplicate++;continue}
   current.set(v.route,{...v,tile:tile.x});const p=previous.get(v.route);if(!p)continue;
   const dx=(v.x-p.x)*v.d;
   if(dx<-.001)backwards++;
   if(Math.hypot(v.x-p.x,v.y-p.y)>60)jumps++;
   if(tile.x!==p.tile)through++;
  }
  previous.clear();for(const [k,v] of current)previous.set(k,v);
 }
 assert.equal(duplicate,0,'same route in two distinct street blocks');
 assert.equal(backwards,0,'a route cannot reverse merely because the next block is a tunnel');
 assert.equal(jumps,0,'same route cannot jump several hundred units across a block seam');
 assert.ok(through>12,'real route crosses the street boundaries')
});
test('the actual physical solver retains real routes on both sides of the expressway portal',()=>{
 const tiles=neighbors(9405),keep=createRoadClearance(),move=createAmbientMotion();
 const footprint=v=>({...roadVehicleFootprint(v),level:'surface',kind:'car',route:v.route});
 const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(u,v,a)=>{
  const tile=base.at(u,v);return !tile?.place?.bend&&!tile?.avenue&&!tile?.network?.tunnel&&!tile?.lake&&clearDriveHull(base,[b.halfLength,b.halfWidth],u,v,a)
 });
 const previous=new Map();let crossed=0,tracked=0;
 for(let t=0;t<=18000;t+=50){
  const phase=signalPhase(t),rules=new Map(tiles.flatMap(tile=>{const node=installation(tile);return node?.signal?[[tile,{node,lights:phase,mode:'自动'}]]:[]}));
  const wanted=tiles.flatMap(tile=>flows(tile,t)),output=move(keep(wanted,[],t,footprint,null,base,[]),t,{world:base,footprint,
   isVisible:v=>v.x>=tiles[0].x&&v.x<tiles[2].x+840,resumeGround,canAdvance:ordinaryApproachGuard(rules)});
  assert.equal(new Set(output.map(v=>v.route)).size,output.length);
  for(const v of output){
   const p=previous.get(v.route);if(!p)continue;tracked++;
   const forward=(v.x-p.x)*v.d;
   assert.ok(forward>=-.001,'rendered route unexpectedly reversed');
   assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=504*.05+.001,'one physical frame cannot teleport');
   if(Math.floor(v.x/840)!==Math.floor(p.x/840))crossed++;
  }
  previous.clear();for(const v of output)previous.set(v.route,v);
 }
 assert.ok(tracked>100,'actual accepted physical frames');
 assert.ok(crossed>0,'real vehicle clears an expressway seam without changing route ID')
});
