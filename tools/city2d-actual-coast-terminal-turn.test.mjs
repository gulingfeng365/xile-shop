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
import {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance,stationaryRoadOverlap} from '../site/city2d-traffic.js';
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
for(const stop of coastFerryStops)test('actual '+stop.name+' existing northbound road bodies take the real dry terminal turn without blocking the two-way shore road',t=>{
 const i=Math.floor(stop.x/840),j=streetRow(stop.landY),tiles=[];
 for(let u=i-2;u<=i+2;u++)for(let v=j-2;v<=j+3;v++)tiles.push(coast.at(streetX(u),streetY(v)));
 const view={left:stop.x-1500,right:stop.x+1500,top:stop.landY-1200,bottom:stop.landY+1800};
 const {fp,visible,step}=pipeline(coast,tiles,view),known=new Map(),turns=new Map(),main=new Map(),shoreStalls=[];
 const roadY=streetY(j),bodyVisible=b=>{const wx=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,wy=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
  if(b.x+wx<=view.left||b.x-wx>=view.right||b.y+wy<=view.top||b.y-wy>=view.bottom)return false;
  const a=(view.right-view.left)/2,e=(view.bottom-view.top)/2,dx=view.left+a-b.x,dy=view.top+e-b.y;
  return Math.abs(dx*b.c+dy*b.s)<b.halfLength+a*Math.abs(b.c)+e*Math.abs(b.s)&&Math.abs(-dx*b.s+dy*b.c)<b.halfWidth+a*Math.abs(b.s)+e*Math.abs(b.c);};
 let wet=0;
 for(let phase=0;phase<=65000;phase+=50){
  const out=step(phase),bodies=out.map(fp);
  for(const [k,v] of out.entries()){
   const b=bodies[k],prev=known.get(v.route);if(!visible(v)&&!bodyVisible(b)&&!prev?.last)continue;
   const id=v.route,m=/^v(\d+)\/-?\d+\/-1$/.exec(id),col=m&&Number(m[1]);
   const target=m&&Math.abs(col-i)<=2;
   const dist=prev?.last?Math.hypot(v.x-prev.last.x,v.y-prev.last.y):Infinity;
   if(prev?.last){assert.ok(dist<=31,'same original actor path uses bounded continuous steps: '+id);assert.ok((v.x-prev.last.x)*Math.cos(prev.last.angle)+(v.y-prev.last.y)*Math.sin(prev.last.angle)>=-.02,'do not reverse to make traffic disappear: '+id)}
   let dwell=dist<.01?(prev?.dwell??0)+50:0;known.set(id,{last:v,frame:phase,dwell});
   if(!waterHullClear(coast,[b.halfLength,b.halfWidth],v.x,v.y,v.angle))wet++;
   if(target){
    const nodeX=streetX(col);
    if(v.axis===1&&v.d===-1&&dwell===15000&&Math.abs(v.y-roadY)<300&&!waterHullClear(coast,[b.halfLength,b.halfWidth],v.x,v.y-1,v.angle))shoreStalls.push(id);
    if(v.axis===0&&v.d===1&&Math.abs(v.y-roadY-36)<3&&v.x-b.halfLength>nodeX+124){const r=turns.get(id)??{col,at:phase,firstX:v.x};r.lastX=v.x;turns.set(id,r);}
    if(Math.abs(v.x-nodeX)<240&&Math.abs(v.y-roadY)<260){assert.ok(clearDriveHull(coast,[b.halfLength,b.halfWidth],v.x,v.y,v.angle));for(let n=0;n<bodies.length;n++)if(n!==k&&bodies[n].level===b.level)assert.ok(!stationaryRoadOverlap(b,bodies[n]),'real whole-body contact remains enabled');}
   }
   if(id.startsWith('h'+j+'/')&&v.axis===0&&Math.abs(v.y-roadY)<100){const r=main.get(id)??{first:v.x,d:v.d};r.last=v.x;main.set(id,r);}
  }
  for(const [id,r] of known){if(!r.last||r.frame===phase)continue;assert.ok(!bodyVisible(fp(r.last)),'no visible vehicle deletion at '+phase+' '+id);r.last=null;}
 }
 const originalColumns=[...new Set([...turns.values()].map(r=>r.col))].sort((a,b)=>a-b),both=[-1,1].map(d=>[...main.values()].filter(r=>r.d===d&&(r.last-r.first)*d>350).length);
 const first=[...turns.entries()].sort((a,b)=>a[1].at-b[1].at).slice(0,8).map(([id,r])=>({id,at:r.at,travel:r.lastX-r.firstX}));
 t.diagnostic(JSON.stringify({wet,shoreStalls,turns:turns.size,originalColumns,throughBoth:both,first}));
 assert.equal(wet,0,'preserve previous exact no-water automatic guard');assert.deepEqual(shoreStalls,[],'do not leave those original northbound bodies forever at the wrong sea-directed end');
 assert.ok(originalColumns.length>=3&&turns.size>=5,'at least three actual existing coastal approaches produce their same-id dry legal right turns');
 assert.ok(both.every(n=>n>=3),'real original horizontal main-road traffic serves both directions');
});
