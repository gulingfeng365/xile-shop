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
import {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {clearDriveHull,driveWater,sweptDriveGround,waterHullClear} from '../site/city2d-drive-ground.js';
import {coastFerryStops,coastSea,coastDeck} from '../site/city2d-coast-ferry.js';
import {settlementStreets} from '../site/city2d-rebuild-links.js';
const dir=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const bytes=await readFile(new URL('districts/YD-CG-03-D01.json',dir));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'d208de26f97208faf41e3e1ebb0b614918ee8ea70eee4a884dd8faba503a761a');
const pin=JSON.parse(await readFile(new URL('pin.json',dir)));
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
const doors=new Set(JSON.parse(await readFile(new URL('directory.json',dir))).flatMap(d=>d.doors));
const native=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
function sourceWorld(area){
 const ground=streetGround(area,native),cache=new Map();
 return Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
  if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(k)}})
}
function pipeline(world,tiles,view){
 const crossings=tiles.map(crossing).filter(Boolean),fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});
 const move=createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance();
 return {fp,visible,step(t,filter=()=>true){const rules=new Map(crossings.map(node=>[node.key,{node,...instruction(node,t*50)}]));const nominal=tiles.flatMap(q=>flows(q,t,null,null,world)).filter(filter);return move(clear(mq(nominal,rules,t,world,visible),[],t,fp,null,world),t,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});}};
}
const coast=sourceWorld(combineRebuildDistricts([openDistrict(JSON.parse(bytes))]));
const stop=coastFerryStops[0],i=Math.floor(stop.x/840),j=streetRow(stop.landY),wrong='h2092/15916/-1';
const background=v=>v.bus===true&&!v.vehicleId&&!v.line&&/^h[0-9]+\/-?[0-9]+\/-?1$/.test(v.route);
function nearby(i0,i1,j0,j1){const tiles=[];for(let u=i0;u<=i1;u++)for(let v=j0;v<=j1;v++)tiles.push(coast.at(streetX(u),streetY(v)));return tiles;}
test('actual north harbor only excludes a new anonymous original slot whose own entire shore lane is proved wet ahead; real dry parallel slots still run',t=>{
 const tiles=nearby(i-2,i+2,j-2,j+3),view={left:stop.x-1500,right:stop.x+1500,top:stop.landY-1200,bottom:stop.landY+1800};
 const {fp,visible,step}=pipeline(coast,tiles,view),valid=new Map(),wrongSeen=new Set();let impossibleNominal=0,actualDry=0;
 for(let phase=0;phase<=65000;phase+=50){
  for(const q of tiles)for(const v of flows(q,phase,null,null,coast))if(v.route===wrong){const b=fp(v);if(!waterHullClear(coast,[b.halfLength,b.halfWidth],v.x,v.y,v.angle))impossibleNominal++;}
  const out=step(phase);for(const v of out){if(!background(v)||!visible(v))continue;
   const b=fp(v);assert.ok(waterHullClear(coast,[b.halfLength,b.halfWidth],v.x,v.y,v.angle));
   if(v.route===wrong)wrongSeen.add(phase);else{actualDry++;const r=valid.get(v.route)??{first:v.x,last:v.x};r.last=v.x;valid.set(v.route,r);}
  }
 }
 const parallel=[...valid.entries()].filter(([key,r])=>key.startsWith('h2093/')&&r.first-r.last>350).map(([key])=>key);
 t.diagnostic(JSON.stringify({impossibleNominal,wrongSeen:wrongSeen.size,actualDry,parallel}));
 assert.ok(impossibleNominal>0,'real original slot itself physically fails ahead, not a synthetic route');
 assert.equal(wrongSeen.size,0,'do not generate a new known wet-ended anonymous route in this viewport');
 assert.ok(actualDry>100&&parallel.length>0,'keep real ordinary dry bus movement on the existing parallel road');
});
test('the same original coach already visible before the impossible horizon is never withdrawn, teleported or allowed into water',t=>{
 const tiles=nearby(i-2,i+7,j-1,j+1),view={left:stop.x-1600,right:stop.x+5700,top:stop.landY-500,bottom:stop.landY+500};
 const {fp,step}=pipeline(coast,tiles,view);let first=null,last=null,frames=0;
 for(let phase=-5000;phase<=45000;phase+=50){
  const out=step(phase,v=>v.route===wrong),v=out.find(v=>v.route===wrong);
  assert.ok(v,'already-visible actual source coach remains the same rendered actor at '+phase);const b=fp(v);
  assert.ok(background(v));assert.ok(waterHullClear(coast,[b.halfLength,b.halfWidth],v.x,v.y,v.angle));
  first??=v;if(last){assert.ok(v.x<=last.x+.02,'no backwards eviction');assert.ok(Math.hypot(v.x-last.x,v.y-last.y)<=31,'no shore teleport');}
  last=v;frames++;
 }
 assert.ok(first.x-stop.x>4200&&last.x-stop.x<0,'an earlier true dry entry continues naturally to the existing shore boundary');
 assert.ok(!waterHullClear(coast,[120,30],last.x-20,last.y,last.angle),'existing body waits at its real dry limit rather than entering water');
 t.diagnostic(JSON.stringify({frames,first:first.x-stop.x,last:last.x-stop.x}));
});
