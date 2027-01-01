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
for(const stop of coastFerryStops)test('actual '+stop.name+' background road traffic stays wholly dry and continues the real land lanes',t=>{
 const i=Math.floor(stop.x/840),j=streetRow(stop.landY),tiles=[];
 for(let u=i-2;u<=i+2;u++)for(let v=j-2;v<=j+2;v++)tiles.push(coast.at(streetX(u),streetY(v)));
 const view={left:stop.x-1500,right:stop.x+1500,top:stop.landY-1200,bottom:stop.landY+750};
 const {fp,visible,step}=pipeline(coast,tiles,view),known=new Map(),moving=new Set(),outside=new Set();
 const bodyVisible=b=>{const wx=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,wy=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
  if(b.x+wx<=view.left||b.x-wx>=view.right||b.y+wy<=view.top||b.y-wy>=view.bottom)return false;
  const a=(view.right-view.left)/2,e=(view.bottom-view.top)/2,dx=view.left+a-b.x,dy=view.top+e-b.y;
  return Math.abs(dx*b.c+dy*b.s)<b.halfLength+a*Math.abs(b.c)+e*Math.abs(b.s)&&Math.abs(-dx*b.s+dy*b.c)<b.halfWidth+a*Math.abs(b.s)+e*Math.abs(b.c);};
 let wet=0,dry=0,sea=0,nominalSea=0;
 for(let phase=0;phase<=15000;phase+=50){
  const nominal=tiles.flatMap(q=>flows(q,phase,null,null,coast));
  nominalSea+=nominal.filter(v=>visible(v)&&coastSea(v.x,v.y)&&!coastDeck(v.x,v.y)).length;
  const out=step(phase);
  for(const v of out){const b=fp(v),prev=known.get(v.route);
   if(!visible(v)&&!bodyVisible(b)&&!prev?.last)continue;
   if(!waterHullClear(coast,[b.halfLength,b.halfWidth],v.x,v.y,v.angle)){wet++;if(coastSea(v.x,v.y)&&!coastDeck(v.x,v.y))sea++;}else dry++;
   if(prev?.last){const d=Math.hypot(v.x-prev.last.x,v.y-prev.last.y);assert.ok(d<=31,'same original entity moves continuously');if(d>.1)moving.add(v.route);}
   known.set(v.route,{last:v,frame:phase});
  }
  for(const [id,r] of known){if(!r.last||r.frame===phase)continue;assert.ok(!bodyVisible(fp(r.last)),'no existing road actor disappears in view: '+id+' at '+phase+' position '+r.last.x+','+r.last.y);outside.add(id);r.last=null;}
 }
 t.diagnostic(JSON.stringify({nominalSea,wet,sea,dry,moving:moving.size,outside:outside.size}));
 assert.ok(nominalSea>100,'real old native background slot candidates exist over sea');
 assert.equal(wet,0,'no automatic background chassis touches actual sea or wet road');
 assert.ok(dry>4000&&moving.size>15&&outside.size>0,'preserve real dry traffic, continuous exits and existing movement');
});
// This is the signed measured bridge fixture already used by the manual
// water-owner acceptance; the two real nominal h slots are on actual decks.
const surveyed=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9560-11561-water.json',import.meta.url)));
const blocks=surveyed.places.flatMap(p=>p.blocks.map(b=>readBlock(surveyed,p,b)));
const bridgeWorld=sourceWorld({around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()},footways:surveyed.footways});
test('real measured vehicle slots traverse both actual dry bridge lanes without withdrawing the manual water incident rule',()=>{
 const j=11561,tiles=[9559,9560,9561,9562].map(i=>bridgeWorld.at(streetX(i),streetY(j))),feature=settlementStreets(surveyed.footways),targets=['h11561/9560/-1','h11561/9561/1'];
 const decks=[...feature.surface(9560,j).decks,...feature.surface(9561,j).decks];
 const {fp,step}=pipeline(bridgeWorld,tiles,{left:8029500,right:8032500,top:8323950,bottom:8324700});
 const first=new Map(),last=new Map();
 for(let phase=0;phase<=650;phase+=50)for(const v of step(phase,v=>targets.includes(v.route))){const b=fp(v);assert.ok(decks.some(([x,y,w,h])=>v.x>=x&&v.x<=x+w&&v.y>=y&&v.y<=y+h));assert.ok(waterHullClear(bridgeWorld,[b.halfLength,b.halfWidth],v.x,v.y,v.angle));assert.ok(!driveWater(bridgeWorld.at(v.x,v.y),v.x,v.y));if(!first.has(v.route))first.set(v.route,v);last.set(v.route,v);}
 for(const id of targets){assert.ok(first.has(id)&&last.has(id));assert.ok((last.get(id).x-first.get(id).x)*first.get(id).d>50,'the original bridge actor still drives forward rather than being suppressed');}
});
