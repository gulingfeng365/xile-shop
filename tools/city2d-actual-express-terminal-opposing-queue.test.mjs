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


import {roadVehicleContact,curvedQueuePose} from '../site/city2d-traffic.js';
const target=['a11583/2/1/-1','h11583/9386/1'];
function run(start=0,end=65000){
 const i=9397,j=11583,t=world.at(streetX(i),streetY(j)),x=t.x,y=streetY(j),tiles=[];
 assert.equal(t.avenue.road,'文昌快速路');assert.equal(t.avenue.tram,false);assert.equal(t.avenue.edge,-1);
 assert.ok(!ground.lookup(i,j).changed&&!ground.lookup(i-1,j).changed,'actual retained native taper and its adjacent road');
 for(let u=i-2;u<=i+2;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const crossings=tiles.map(crossing).filter(Boolean),view={left:x-1400,right:x+1400,top:y-300,bottom:y+300};
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const bodyVisible=b=>b.x+Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth>view.left&&b.x-Math.abs(b.c)*b.halfLength-Math.abs(b.s)*b.halfWidth<view.right&&b.y+Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth>view.top&&b.y-Math.abs(b.s)*b.halfLength-Math.abs(b.c)*b.halfWidth<view.bottom;
 const move=createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance(),tracked=new Map(),through=new Set();
 let lock=0,maxLock=0;
 for(let phase=start;phase<=start+end;phase+=50){
  const rules=new Map(crossings.map(node=>[node.key,{node,...instruction(node,phase*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,phase,null,null,world));
  const output=move(clear(mq(nominal,rules,phase,world,visible),[],phase,fp,null,world),phase,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});
  const pair=target.map(id=>output.find(v=>v.route===id));
  if(pair.every(Boolean)&&pair.every(v=>Math.abs(v.x-x)<360&&v.stopped)){
   const tryStep=(v,o)=>{const from=fp(v),next={...v,...curvedQueuePose(world,v,v.x+v.d*.675)??{x:v.x+v.d*.675,angle:v.d<0?Math.PI:0}},to=fp(next);
    return clearDriveHull(world,[from.halfLength,from.halfWidth],to.x,to.y,next.angle)&&!!roadVehicleContact([fp(o)],from,to)};
   lock=tryStep(pair[0],pair[1])&&tryStep(pair[1],pair[0])?lock+50:0;
  }else lock=0;
  maxLock=Math.max(maxLock,lock);
  for(const v of output.filter(v=>/^a11583\/[0-9]+\/[0-2]\/-1$/.test(v.route)||target.includes(v.route))){
   const b=fp(v),old=tracked.get(v.route);
   if(v.x<x-240&&v.d<0)through.add(v.lane);
   if(target.includes(v.route)&&Math.abs(v.x-x)<500){
    assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle));
    for(const o of output)if(o.route!==v.route&&fp(o).level===b.level)assert.ok(!stationaryRoadOverlap(b,fp(o)),'actual hard collision stays in force');
   }
   if(old?.last){assert.ok(Math.hypot(v.x-old.last.x,v.y-old.last.y)<=31,'no nominal jump or forced lateral leap');assert.ok((v.x-old.last.x)*v.d>=-.02,'no reversing body to clear a queue')}
   const r=old??{crossed:false};r.last=v;r.frame=phase;r.crossed=r.crossed||(v.x-x)*v.d>240;tracked.set(v.route,r);
  }
  for(const [id,r] of tracked){if(!r.last||r.frame===phase||r.left)continue;assert.ok(!bodyVisible(fp(r.last)),id+' did not disappear while body visible');r.left=true;delete r.last}
 }
 return {tracked,through,maxLock}
}
test('actual west express outer approach and long outgoing coach pass the same physical seam without opposite body interlock',()=>{
 const {tracked,through,maxLock}=run();
 for(const id of target)assert.ok(tracked.get(id)?.crossed,`${id} must actually pass seam by more than full body length`);
 assert.deepEqual([...through].sort(),[0,1,2],'all original three lane cohorts pass; no starvation/suppression as a shortcut');
 assert.ok(maxLock<1000,'no mutually stuck opposing hard-body pair in the taper');
});
