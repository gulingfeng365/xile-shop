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

const targets=['a11596/0/0/-1','h11596/9396/1'];
function run(start,full=true){
 const i=9397,j=11596,t=world.at(streetX(i),streetY(j)),x=t.x,y=streetY(j);
 assert.equal(t.avenue.road,'杏林大道');assert.equal(t.avenue.edge,-1);assert.ok(t.avenue.tram);
 assert.ok(!ground.lookup(i,j).changed&&!ground.lookup(i-1,j).changed,'both exact retained native blocks');
 const tiles=[];for(let u=i-2;u<=i+2;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const crossings=tiles.map(crossing).filter(Boolean),view={left:x-1400,right:x+1400,top:y-300,bottom:y+300};
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const bodyVisible=b=>b.x+Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth>view.left&&b.x-Math.abs(b.c)*b.halfLength-Math.abs(b.s)*b.halfWidth<view.right&&b.y+Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth>view.top&&b.y-Math.abs(b.s)*b.halfLength-Math.abs(b.c)*b.halfWidth<view.bottom;
 const move=createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance(),tracked=new Map();
 const interesting=v=>/^a11596\/[0-9]+\/[01]\/-1$/.test(v.route)||targets.includes(v.route);
 for(let phase=start;phase<=start+24000;phase+=50){
  const rules=new Map(crossings.map(node=>[node.key,{node,...instruction(node,phase*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,phase,null,null,world)).filter(v=>full||targets.includes(v.route));
  const output=move(clear(mq(nominal,rules,phase,world,visible),[],phase,fp,null,world),phase,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});
  for(const v of output.filter(interesting)){
   const b=fp(v),old=tracked.get(v.route);
   if(Math.abs(v.x-x)<500&&Math.abs(v.y-y)<350){
    for(const other of output)if(other.route!==v.route&&fp(other).level===b.level)
     assert.ok(!stationaryRoadOverlap(b,fp(other)),`${v.route} has no hard overlap at ${phase}`);
    if(targets.includes(v.route))assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle),`${v.route} clear hull at ${phase}`);
   }
   if(old?.last!==undefined){
    const dist=Math.hypot(v.x-old.last.x,v.y-old.last.y);
    assert.ok(dist<=31,`${v.route} does not jump between frames`);
    assert.ok((v.x-old.last.x)*v.d>=-.02,`${v.route} never backs up`);
    old.wait=dist<.01&&Math.abs(v.x-x)<500?old.wait+50:0;
    old.longest=Math.max(old.longest,old.wait);
   }
   const state=old??{wait:0,longest:0,seen:false};
   state.last=v;state.frame=phase;state.seen=true;
   state.crossed=state.crossed||((v.x-x)*v.d>240);tracked.set(v.route,state);
  }
  for(const [id,state] of tracked){
   if(state.frame===phase||!state.last||state.left)continue;
   if(bodyVisible(fp(state.last)))assert.fail(`${id} disappeared inside the viewport`);
   state.left=true;delete state.last
  }
 }
 return tracked
}
for(const start of [0,250,1000,5000])test(`actual signed tram avenue opposing traffic retains bodies and clears at phase ${start}`,()=>{
 const rows=run(start);
 if(start===0){for(const id of targets){const v=rows.get(id);assert.ok(v?.seen&&v.crossed,`${id} progresses beyond seam, not just removed`);assert.ok(v.longest<=6000,`${id} does not remain in opposing lock`)} }
 for(const [id,v] of rows)if(id.startsWith('a'))assert.ok(v.longest<=6000,`${id} does not block the taper for over six seconds`);
});
