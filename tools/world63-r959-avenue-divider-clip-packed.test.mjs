import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY,overlaps,contains} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,junctionTraffic,ordinaryApproachGuard,createRoadClearance,
 stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {instruction,crossing} from '../site/city2d-junction.js';
import {sweptDriveGround,clearDriveHull,driveSurface,driveWater} from '../site/city2d-drive-ground.js';

const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9468-native-avenue-lane-seams.json',import.meta.url)));
const signedFootways=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9555-terminal-turns.json',import.meta.url)));
assert.equal(signedFootways.sourceDigest,fixture.sourceDigest);
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);assert.deepEqual(raw.footways,signedFootways.footways);
 for(const p of fixture.places){const matching=raw.places.find(q=>q.id===p.id);for(const b of p.blocks)
  assert.deepEqual(matching.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);}
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)
  assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:fixture.links??[],gates:new Map()},footways:signedFootways.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),
 ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k);
}});
import {rail,section,express} from '../site/city2d-corridors.js';
import {onRoad,parkingBays} from '../site/city2d-streets.js';
import {localLane} from '../site/city2d-grid.js';
import {parkLakeSurface} from '../site/city2d-geometry.js';
import {inland,project} from '../site/city2d-nation.js';
const packed=JSON.parse(await readFile(new URL('./fixtures/world63-r959-avenue-divider-clips.json',import.meta.url)));
assert.equal(packed.parts,71);assert.equal(packed.patches.length,5);
const coastAliases={
 'world63-initial-housing-runtime.mjs':['V4','v4'],
 'rescue-depot-bays-runtime.mjs':['U2','$2'],
 'vehicle-parking-runtime.mjs':['_4','b4'],
 'world63-map296-runtime.mjs':['f4','l1']
};
function compiled(entry,changed){
 const c=entry.config,helpers=entry.helpers.map(s=>s.startsWith('function ')?s:'const '+s),env={
  [c.lane]:localLane,[c.rail]:rail,[c.express]:express,[c.lake]:parkLakeSurface,[c.parking]:parkingBays};
 if(c.national)env[c.national]=true;
 if(coastAliases[entry.name]){const [a,b]=coastAliases[entry.name];env[a]=inland;env[b]=project;}
 const fn=entry.driveSurfaceFunction;
 assert.equal(fn.split(entry.old).length-1,1);
 const next=fn.replace(entry.old,entry.replacement);assert.equal(next.replace(entry.replacement,entry.old),fn);
 assert.equal(entry.reverse,entry.original,'whole module exact inverse was checked on live bytes');
 const declarations=[entry.section,entry.road,...helpers,'const '+entry.water].join(';');
 // These are the five small actual minified pure terrain functions and
 // their own native lane/ellipse/section helpers, not a rebuilt replacement
 // Worker or an execution of formal identity, housing, rescue or parking commands.
 return Function(...Object.keys(env),declarations+';return {surface:'+ (changed?next:fn)+',road:'+c.road+',water:'+c.water+'};')(...Object.values(env));
}
const lake=world.at(7843920,8347520);
assert.ok(lake?.lake);const [lc,ly]=lake.water??parkLakeSurface;
const wet=[lake.x+lc+130,lake.y+ly];
const ordinary=[];
for(let i=9394;i<=9398;i++)for(let j=11593;j<=11595;j++){
 const t=world.at(streetX(i),streetY(j));if(!t.avenue&&!t.network&&!t.fourLane&&!t.lake&&!t.rebuild&&t.zone==='urban'&&parkingBays(t).length)ordinary.push(t);
}
assert.ok(ordinary.length,'real retained urban road with ordinary curb parking');
for(const patch of packed.patches)test(patch.name+' actual inline terrain function only clears the unpainted divider, with original native road/water/parking guards preserved',()=>{
 const old=compiled(patch,false),next=compiled(patch,true);
 for(const i of [9397,9468])for(const j of [11583,11596]){
  const tile=world.at(streetX(i),streetY(j)),road=tile.avenue;assert.ok(road&&!tile.rebuild);
  const mid=tile.y+rail.mid,cut=tile.x+(road.edge<0?360:480),before=cut+road.edge*30,full=tile.x+(road.edge<0?620:220);
  assert.equal(old.road(tile,before,mid),false);assert.equal(next.road(tile,before,mid),false);
  assert.equal(old.water(tile,before,mid),false);assert.equal(next.water(tile,before,mid),false);
  assert.equal(old.surface(tile,before,mid),null);assert.ok(next.surface(tile,before,mid),'only clipped false divider clears');
  assert.equal(old.surface(tile,full,mid),null);assert.equal(next.surface(tile,full,mid),null,'real median still blocks');
  for(const d of [-1,1]){
   const lane=tile.y+section(road,full-tile.x).mid+d*(road.tram?rail.inner:express.lanes[0]);
   assert.equal(old.surface(tile,full,lane),'paved');assert.equal(next.surface(tile,full,lane),'paved');
  }
 }
 assert.equal(old.road(lake,...wet),false);assert.equal(next.road(lake,...wet),false);
 assert.equal(old.water(lake,...wet),true);assert.equal(next.water(lake,...wet),true);
 assert.equal(old.surface(lake,...wet),null);assert.equal(next.surface(lake,...wet),null,'actual wet ground still blocked');
 const road=ordinary[0];for(const bay of parkingBays(road)){
  const x=road.x+bay.x,y=road.y+bay.y;
  assert.equal(next.surface(road,x,y),old.surface(road,x,y),'actual native parking bay retains its original ground classification');
 }
 for(const point of [[road.x+420,streetY(streetRow(road.y))],[road.x+12,road.y+12]])
  assert.equal(next.surface(road,...point),old.surface(road,...point),'ordinary native surface unchanged');
});
