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

const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9469-downstream-t.json',import.meta.url)));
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


const lead='v9469/11583/1',feeders=['h11586/9462/1','h11586/9463/1'];
const tail=['a11583/71/1/1','a11583/70/0/1','a11583/70/2/1'];
test('actual measured T below express terminal lets a long through body retain one complete exit gap, then serves the west turners',t=>{
 const i=9468,j=11583,x=streetX(i),y=streetY(j),tiles=[];
 const downstream=world.at(streetX(i+1),streetY(j+3)),node=[streetX(i+1),streetY(j+3)];
 const legs=downstream.rebuild.segments.filter(s=>s.points.some(p=>p.every((v,k)=>v===node[k])));
 assert.equal(legs.length,3);assert.ok(legs.every(s=>s.lanes.length===2&&s.lanes.every(l=>l.width===72)&&s.restrictions.length===0));
 assert.ok(legs.some(s=>s.points[0][0]<node[0]&&s.points.at(-1)[0]===node[0])&&
  legs.some(s=>s.points[0][1]<node[1]&&s.points.at(-1)[1]===node[1])&&legs.some(s=>s.points[0][1]===node[1]&&s.points.at(-1)[1]>node[1]));
 for(let u=i-2;u<=i+3;u++)for(let v=j-1;v<=j+5;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const crossings=tiles.map(crossing).filter(Boolean),view={left:x-560,right:x+2050,top:y-250,bottom:y+3500};
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const move=createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance(),tracked=new Map(),targets=new Set([lead,...feeders,...tail]);
 let leadClearedAt=null,feederClearedAfter=false;
 for(let phase=0;phase<=65000;phase+=50){
  const rules=new Map(crossings.map(n=>[n.key,{node:n,...instruction(n,phase*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,phase,null,null,world));
  const output=move(clear(mq(nominal,rules,phase,world,visible),[],phase,fp,null,world),phase,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});
  for(const v of output){if(!targets.has(v.route))continue;
   const b=fp(v),old=tracked.get(v.route);
   if(old?.last){const step=Math.hypot(v.x-old.last.x,v.y-old.last.y);assert.ok(step<=31,'bounded real 50ms displacement');assert.ok((v.x-old.last.x)*Math.cos(old.last.angle)+(v.y-old.last.y)*Math.sin(old.last.angle)>=-.02,'no backward or lateral eviction');}
   if(v.route===lead||Math.abs(v.y-node[1])<220){assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle),'actual physical ground');for(const o of output)if(o.route!==v.route&&fp(o).level===b.level)assert.ok(!stationaryRoadOverlap(b,fp(o)),'old hard contacts always apply');}
   const r=old??{maxY:-Infinity},cleared=v.axis===1&&v.d===1&&v.y-b.halfLength>node[1]+80;
   r.last=v;r.maxY=Math.max(r.maxY,v.y);r.frame=phase;tracked.set(v.route,r);
   if(v.route===lead&&cleared){assert.equal(b.halfLength,105);leadClearedAt??=phase;}
   if(feeders.includes(v.route)&&cleared&&leadClearedAt!=null&&phase>leadClearedAt)feederClearedAfter=true;
  }
  for(const [id,r] of tracked){if(!r.last||r.frame===phase)continue;const b=fp(r.last);assert.ok(b.y-b.halfLength>=view.bottom||b.x+b.halfLength<=view.left||b.x-b.halfLength>=view.right||b.y+b.halfLength<=view.top,id+' must not disappear while visible');r.last=null;}
 }
 t.diagnostic(JSON.stringify({leadClearedAt,feederClearedAfter,tail:Object.fromEntries(tail.map(k=>[k,tracked.get(k)?.maxY-y]))}));
 assert.ok(leadClearedAt!==null&&leadClearedAt<=65000,'actual 105-unit half-length through body clears the entire signed T, instead of remaining at its near bar indefinitely');
 assert.ok(feederClearedAfter,'same original receiving lane continues serving right turners after the through vehicle');
 for(const k of tail)assert.ok(tracked.get(k)?.maxY>y+1100,'the original terminal queue resumes along the legal street: '+k);
});
