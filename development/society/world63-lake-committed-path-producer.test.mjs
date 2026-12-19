import assert from 'node:assert/strict';
import {isolatedLakeProducerPolicy,isolatedLakeMotionProducer} from './world63-lake-committed-path-producer.mjs';
import {isolatedLakeMotionRead} from './world63-lake-dual-motion-read.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';

export async function verifyLakeProducer(detectFooting){
 const world=expand(region(simulate(12)),12,()=>{});
 const [u,v,rx,ry]=parkLakeSurface,center=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...center);
 assert.equal(tile.lake,true);assert.equal(lakeFooting(tile,...center)?.kind,'deep');
 const path=(start,end)=>({kind:'continuous-footing',room:'street',from:1,at:60,segments:[{from:1,to:60,start,end,motion:'linear'}]});
 const axis=[['east','west',1,0],['west','east',-1,0],['south','north',0,1],['north','south',0,-1]].find(([, ,dx,dy])=>{
  const edge=[center[0]+dx*(rx+13),center[1]+dy*(ry+13)];
  return detectFooting(world,path(center,edge))?.region==='dry';
 });
 assert.ok(axis,'find actual walkable wet-to-dry radius on the formal map');
 const [out,into,dx,dy]=axis;
 const dry=[center[0]+dx*(rx+13),center[1]+dy*(ry+13)];
 const owner={},role={uid:'fixture:uid',cid:'fixture:cid',sessionBinding:'fixture:session',generation:2,worldEpoch:'fixture:epoch',
  topologyVersion:'fixture:topo',epochWorldMs:1000,version:3,processedWorldMs:2500,blockerRevision:5};
 const initial={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000};
 function fixture(opts={}){
  let clock={...initial},head={...role},reads=0,blocks=0;
  const initialFoot=opts.noSeed?null:{...role,clock:{...initial},committed:true,commitId:'fixture:prior-dry',
   room:'street',mode:'foot',x:dry[0],y:dry[1]};
  const readHead=async()=>{reads++;return {...head,clock:{...clock},initialFoot}};
  const engine=isolatedLakeMotionProducer({policy:isolatedLakeProducerPolicy,owner,streamId:'fixture:stream',officialWorld:world,readHead,
   captureBlockers:async(pin,coverage)=>{
    blocks++;
    if(opts.changeBlocker)head.blockerRevision++;
    if(opts.changeRole)head.sessionBinding='fixture:other-session';
    const b=[dry[0]-dx*12,dry[1]-dy*12];
    return {...pin,owner,committed:true,coverage:opts.badCoverage?{left:1,right:2,top:1,bottom:2}:coverage,
     boxes:opts.blocked?[{left:b[0]-1,right:b[0]+1,top:b[1]-1,bottom:b[1]+1}]:[]};
   }});
  const observe=isolatedLakeMotionRead({owner,officialWorld:world,detectFooting,
   env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>({ok:true,json:()=>clock})}},
   readLifeHead:readHead,readCommittedFoot:async pin=>engine.readCommittedFoot(owner,pin)});
  const advance=n=>{clock={...clock,motionMs:clock.motionMs+n,worldMs:clock.worldMs+Math.floor(n*1.5)}};
  const pin=commitId=>({...head,clock,commitId});
  return {seed:()=>engine.seed(owner),step:d=>engine.step(owner,d),observe:id=>observe(owner,id),pin,
   record:id=>engine.readCommittedFoot(owner,pin(id)),outsider:id=>engine.readCommittedFoot({},pin(id)),advance,
   reads:()=>({reads,blocks}),replaceHead:(patch)=>{head={...head,...patch}},replaceClock:(data)=>{clock={...clock,...data}}};
 }
 const f=fixture();assert.equal((await f.seed()).ok,true);
 const phases=[],records=[];
 for(const direction of Array(13).fill(into).concat(Array(13).fill(out))){
  f.advance(30);
  const r=await f.step({direction});
  assert.equal(r.ok,true);assert.equal(r.maySettle,false);
  const record=f.record(r.commitId);assert.ok(record);
  if(records.length){
   const last=records.at(-1);
   assert.equal(record.frameRevision,last.frameRevision+1);
   assert.equal(record.motion.from,last.motion.at);
   assert.deepEqual(record.motion.segments[0].start,last.motion.segments[0].end);
  }
  assert.equal(record.clock.rate,1.5);assert.equal(record.clock.motionMs,record.motion.at);
  assert.equal(f.outsider(r.commitId),null);records.push(record);
  const state=await f.observe(r.commitId);assert.equal(state.observed,true);assert.equal(state.maySettle,false);
  phases.push(state.region);
 }
 assert.ok(phases.indexOf('shore')>=0&&phases.indexOf('deep')>phases.indexOf('shore'));
 assert.ok(phases.lastIndexOf('shore')>phases.indexOf('deep'));assert.equal(phases.at(-1),'dry');
 assert.equal(f.record(records[0].commitId),null,'previous committed frame no longer current');
 const noSeed=fixture({noSeed:true});assert.equal((await noSeed.seed()).ok,false);
 const bad=fixture();assert.equal((await bad.seed()).ok,true);
 const readsBefore=bad.reads();
 for(const invalid of [{direction:into,x:400},{direction:into,y:404,elapsed:50},{direction:[into]},{direction:'teleport'}]){
  assert.equal((await bad.step(invalid)).reason,'unsupported-movement-intent');
 }
 assert.deepEqual(bad.reads(),readsBefore);
 assert.equal((await bad.step({direction:into})).reason,'motion-gap-or-replay');
 bad.advance(1000);assert.equal((await bad.step({direction:into})).reason,'motion-gap-or-replay');
 for(const [opts,reason] of [[{badCoverage:true},'missing-current-blocker-coverage'],
  [{changeRole:true},'authority-changed-during-step'],[{changeBlocker:true},'authority-changed-during-step']]){
  const b=fixture(opts);await b.seed();b.advance(60);assert.equal((await b.step({direction:into})).reason,reason);
 }
 const rewind=fixture();await rewind.seed();rewind.advance(30);
 rewind.replaceHead({blockerRevision:4});assert.equal((await rewind.step({direction:into})).reason,'motion-stream-changed');
 const jam=fixture({blocked:true});await jam.seed();jam.advance(60);
 const halted=await jam.step({direction:into});assert.equal(halted.ok,true);
 const stationary=jam.record(halted.commitId).motion.segments[0];
 assert.equal(stationary.motion,'held');assert.deepEqual(stationary.start,stationary.end);
}

if(process.argv.length!==3)throw Error('Supply existing b662 lake-exposure module path; this test uses the original detector');
const {pathToFileURL}=await import('node:url');
const {resolve}=await import('node:path');
const existing=await import(pathToFileURL(resolve(process.argv[2])));
await verifyLakeProducer(existing.readWorld63LakeSafetyFooting);
console.log('True lake bank → shallows → deep → shallows → bank; producer proof gates passed');
