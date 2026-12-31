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
import {sweptDriveGround,clearDriveHull} from '../site/city2d-drive-ground.js';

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
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const tile=world.at(x,y);return tile&&!tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a);
});

import {rail,express,section} from '../site/city2d-corridors.js';
import {models} from '../site/city2d-vehicles.js';
import {onRoad,parkingBays} from '../site/city2d-streets.js';
import {cameraAt,cameraFoot,cameraGroundFixtures,installation} from '../site/city2d-junction.js';
import {streetDriveBoxes,driveWater} from '../site/city2d-drive-ground.js';
import {curvedQueuePose} from '../site/city2d-traffic.js';
const expected=[[9397,11583,7],[9397,11596,4],[9468,11583,6],[9468,11596,4]];
function boxes(tile){return [...tile.streetLights.map(p=>p.base),...cameraGroundFixtures(tile)]}
const plate=(tile,[x,y,w,h])=>({x:tile.x+x+w/2,y:tile.y+y+h/2,c:1,s:0,halfLength:w/2,halfWidth:h/2});
for(const [i,j,count] of expected)test(`actual signed ${i}·${j} existing lamp/camera feet stay outside civil swept envelopes`,()=>{
 const tile=world.at(streetX(i),streetY(j)),road=tile.avenue;
 assert.ok(road&&road.edge===(i===9397?-1:1)&&!tile.rebuild);
 assert.equal(ground.lookup(i,j).changed,false);
 assert.equal(tile.streetLights.length,count,'actual generated lamp count retained');
 const node=installation(tile),cams=cameraGroundFixtures(tile);assert.equal(cams.length,4);
 for(const [dir,cam] of cams.entries()){
  const p=cameraAt(node,dir);assert.equal(p.id,node.key+'-'+dir);assert.equal(p.dir,dir);
  assert.deepEqual(cam,[p.x-tile.x+cameraFoot[0],p.y-tile.y+cameraFoot[1],cameraFoot[2],cameraFoot[3]]);
  assert.ok(instruction(node,0).lights.length===2,'same ordinary signal state');
  if(node.cameraMounts?.[dir]){
   const {mid,half}=section(road,cam[0]+cam[2]/2);
   assert.ok(Math.abs(cam[1]+cam[3]/2-mid)>=half+33,'new mount outside walking band');
  }
 }
 for(const p of tile.streetLights){const {mid,half}=section(road,p.x);assert.ok(Math.abs(Math.abs(p.y-mid)-(half+43))<1e-8);assert.deepEqual(p.base,[p.x-3,p.y-4,6,8])}
 for(const q of boxes(tile)){
  const b=plate(tile,q);assert.equal(onRoad(tile,b.x,b.y),false);assert.equal(driveWater(tile,b.x,b.y),false);
  for(const raw of tile.boxes)assert.ok(!stationaryRoadOverlap(b,plate(tile,raw)),'no building or existing ground fixture moved/covered');
  for(const bay of parkingBays(tile))assert.ok(!stationaryRoadOverlap(b,plate(tile,[bay.x-bay.length/2,bay.y-14,bay.length,28])),'parking bay retained');
  assert.ok(streetDriveBoxes(tile).some(a=>a.length===q.length&&a.every((v,k)=>v===q[k])),'actual solid collision plate retained');
 }
 const L=Math.max(...Object.values(models).map(q=>q[0])),W=Math.max(...Object.values(models).map(q=>q[1]));
 assert.equal(L,132);assert.equal(W,30);
 const fixtures=boxes(tile).map(q=>plate(tile,q)),seam=road.edge<0?0:840;
 for(const lane of road.tram?[rail.inner,rail.outer]:express.lanes)for(const d of [-1,1]){
  const y=x=>{const {mid,mix}=section(road,x);return mid+d*(36+(lane-36)*mix)};
  for(let step=-152;step<=512;step+=2){
   const x=seam-road.edge*step,a=Math.atan((y(x+2)-y(x-2))/4),b={x:tile.x+x,y:tile.y+y(x),c:Math.cos(a),s:Math.sin(a),halfLength:L,halfWidth:W};
   for(const f of fixtures)assert.ok(!stationaryRoadOverlap(b,f),`${i}·${j} body sweep at ${x}/${lane}/${d} intersects real plate ${f.x-tile.x},${f.y-tile.y}`)
  }
 }
});
// Captured from the existing native route's actual 18s replay, not a
// fabricated street. Before: lamp blocked a legal 8-unit forward step,
// then the original camera blocked the next 12-unit legal turn.
for(const [x,y,a,step] of [[376.3543769652024,-268,Math.PI,8],[283.88559679314494,-241.27270177099854,2.560,12]])test(`actual v-moon full hull proceeds past former real fixture at x=${x}`,()=>{
 const i=9397,j=11583,t=world.at(streetX(i),streetY(j)),v={x:t.x+x,y:streetY(j)+y,angle:a,axis:0,d:-1,lane:2,offset:express.lanes[2],route:'a11583/1/2/-1',shape:'v-moon'};
 const from={...v,...curvedQueuePose(world,v,v.x)},to={...v,...curvedQueuePose(world,v,v.x-step)},b=fp(from);
 assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],from.x,from.y,from.angle),'actual original pose safely occupied');
 assert.ok(sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)),'actual entire step is now physically clear');
});
