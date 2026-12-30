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


const target='v9397/11585/-1';
test('actual west express merge queues stay outside the original signal crossing so cross traffic can pass',()=>{
 const i=9397,j=11583,t=world.at(streetX(i),streetY(j)),x=t.x,y=streetY(j),tiles=[];
 assert.equal(t.avenue.road,'文昌快速路');assert.equal(t.avenue.edge,-1);assert.equal(t.avenue.tram,false);
 assert.ok(!ground.lookup(i,j).changed&&!ground.lookup(i-1,j).changed);
 for(let u=i-2;u<=i+2;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const node=crossing(t);assert.ok(node?.signal);assert.equal(node.x-x,420);assert.equal(node.bars[0],109);
 const crossings=tiles.map(crossing).filter(Boolean),view={left:x-1400,right:x+1400,top:y-300,bottom:y+300};
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const move=createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance(),through=new Set();
 let first=null,last=null,passed=false,redHeld=0;
 for(let phase=0;phase<=60000;phase+=50){
  const rules=new Map(crossings.map(n=>[n.key,{node:n,...instruction(n,phase*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,phase,null,null,world));
  const output=move(clear(mq(nominal,rules,phase,world,visible),[],phase,fp,null,world),phase,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});
  const v=output.find(v=>v.route===target),b=v&&fp(v);
  if(v){
   first??=v;
   if(last){assert.ok(Math.hypot(v.x-last.x,v.y-last.y)<=31,'no snap');assert.ok(v.y<=last.y+.02,'no backward displacement');}
   if(Math.abs(v.y-y)<600){
    assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle));
    for(const o of output)if(o.route!==v.route&&fp(o).level===b.level)assert.ok(!stationaryRoadOverlap(b,fp(o)),'hard collision stays in force');
    const front=v.y-Math.abs(b.s)*b.halfLength-Math.abs(b.c)*b.halfWidth;
    if(last&&rules.get(node.key).lights[1]!==2&&front>node.y+node.bars[1]+2&&Math.abs(v.y-last.y)<.01)redHeld++;
   }
   if(v.y<y-350)passed=true;
   last=v;
  }
  for(const q of output)if(/^a11583\/[0-9]+\/[0-2]\/-1$/.test(q.route)&&q.x<x-240)through.add(q.lane);
  if(last&&!v&&!passed)assert.ok(!visible(last),'no visible deletion before cross traffic passes');
 }
 assert.ok(first&&first.y>y+200,'existing truck approaches from original southern route');
 assert.ok(passed,'existing truck must traverse and clear entire live intersection');
 assert.ok(redHeld>0,'actual vehicle still waits for red');
 assert.deepEqual([...through].sort(),[0,1,2],'all original merging lanes retain actual throughput');
});
