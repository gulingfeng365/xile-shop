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



const row=11561;
const background=v=>v.bus===true&&!v.vehicleId&&!v.line&&/^h[0-9]+\/-?[0-9]+\/-?1$/.test(v.route);
function inView(r,b){
 const wx=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,wy=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
 if(b.x+wx<=r.left||b.x-wx>=r.right||b.y+wy<=r.top||b.y-wy>=r.bottom)return false;
 const a=(r.right-r.left)/2,e=(r.bottom-r.top)/2,dx=r.left+a-b.x,dy=r.top+e-b.y;
 return Math.abs(dx*b.c+dy*b.s)<b.halfLength+a*Math.abs(b.c)+e*Math.abs(b.s)&&Math.abs(-dx*b.s+dy*b.c)<b.halfWidth+a*Math.abs(b.s)+e*Math.abs(b.c)
}
function scene(i,span){
 const tiles=[];for(let u=i-span;u<=i+span;u++)for(let v=row-1;v<=row+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const nodes=tiles.map(crossing).filter(Boolean),x=streetX(i),y=streetY(row),view={left:x-1500,right:x+1500,top:y-700,bottom:y+700};
 const move=createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance();
 function frame(phase,r=view){
  const visible=v=>v.x>r.left-120&&v.x<r.right+120&&v.y>r.top-120&&v.y<r.bottom+120;
  const rules=new Map(nodes.map(node=>[node.key,{node,...instruction(node,phase*50)}]));
  const nominal=Number.isFinite(phase)?tiles.flatMap(t=>flows(t,phase,undefined,null,world)):[];
  return move(clear(mq(nominal,rules,phase,world,visible),[],phase,fp,null,world),phase,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:r,isVisible:visible});
 }
 return {view,frame}
}
function run(i,span){
 const {view,frame}=scene(i,span),seen=new Map(),births=[],deaths=[];
 for(let phase=0;phase<=40000;phase+=50){
  const output=frame(phase).filter(background),ids=new Set(output.map(v=>v.route));
  for(const v of output){const b=fp(v),prior=seen.get(v.route);
   if(!prior){
    const before={...b,x:b.x-b.c*12.25,y:b.y-b.s*12.25};
    if(phase>0&&inView(view,b)&&inView(view,before))births.push({phase,id:v.route});
   }else if(prior.frame===phase-50){
    assert.ok(Math.hypot(v.x-prior.last.x,v.y-prior.last.y)<=31,'retained physical bus has no jump');
    assert.ok((v.x-prior.last.x)*v.d>=-.02,'no reversed displacement to make room');
   }
   const state=prior??{first:phase,entered:false};state.frame=phase;state.last=v;state.body=b;state.entered=state.entered||inView(view,b);seen.set(v.route,state);
  }
  for(const [id,state] of seen){if(state.frame===phase-50&&!ids.has(id)&&inView(view,state.body))deaths.push({phase,id});}
 }
 return {seen,births,deaths,remaining:[...seen.values()].filter(s=>s.frame===40000&&inView(view,s.body)).length};
}
test('actual signed West Sand seam does not spawn background buses in an already exposed stationary viewport',()=>{
 assert.ok(!ground.lookup(9404,row).changed&&ground.lookup(9405,row).changed);
 const result=run(9406,2);
 assert.deepEqual(result.births,[],'old actual h11562/9410/-1 at14s and h11561/9409/-1 at18s were interior births');
 assert.deepEqual(result.deaths,[]);assert.ok(result.seen.size>0,'legal physical outside-viewport original slot is still retained');
});
test('actual adjacent native road still admits real outside-edge slots, cold buses and normal exits',()=>{
 const result=run(9402,3);
 assert.deepEqual(result.births,[]);assert.deepEqual(result.deaths,[]);
 assert.ok([...result.seen.values()].some(s=>s.first===0&&s.entered),'actual original cold scene bus retained');
 assert.ok([...result.seen.values()].filter(s=>s.first>0&&s.entered).length>=2,'actual legal new edge entrants become visible through motion');
 assert.ok(result.remaining>=2,'existing bodies remain visible; not artificially emptied');
});
test('actual existing analytic route cold camera reveal and temporary missing clock preserve the same background body',()=>{
 const id='h11561/9409/-1',cold=scene(9406,2),v=cold.frame(18000).find(v=>v.route===id);
 assert.ok(v&&background(v)&&inView(cold.view,fp(v)),'actual known current nominal background bus initially visible');
 const frozen=cold.frame(NaN).find(v=>v.route===id);assert.ok(frozen&&background(frozen));assert.equal(frozen.x,v.x);assert.equal(frozen.y,v.y);assert.ok(frozen.stopped);
 const resumed=cold.frame(18050).find(v=>v.route===id);assert.ok(resumed&&resumed.route===id);assert.equal(resumed.x,v.x);assert.equal(resumed.y,v.y);
 const pan=scene(9406,2),before={...pan.view,left:pan.view.left-3000,right:pan.view.right-3000};
 pan.frame(17950,before);
 const revealed=pan.frame(18000).find(v=>v.route===id);assert.ok(revealed&&background(revealed),'actual camera reveal not suppressed like interior spawn');
});
