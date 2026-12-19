import assert from 'node:assert/strict';
import {isolatedLakeProducerPolicy,isolatedLakeMotionProducer} from './world63-lake-committed-path-producer.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';

const world=expand(region(simulate(12)),12,()=>{});
const [u,v,rx,ry]=parkLakeSurface,mid=[(coreI+1)*width+u,streetTop(coreJ+1)+v],tile=world.at(...mid);
const edge=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]].find(([,dx,dy])=>{
 const a=mid[0]+dx*(rx+13),b=mid[1]+dy*(ry+13);
 return world.at(a,b)===tile&&!lakeFooting(tile,a,b)&&!blocker('street',a,b,world,true)&&
  Array.from({length:20},(_,i)=>i).every(k=>!blocker('street',a-k*dx,b-k*dy,world,true,true));
});
assert.ok(edge);
const [direction,dx,dy]=edge,dry=[mid[0]+dx*(rx+13),mid[1]+dy*(ry+13)];
const owner={},slot='test:slot',stream='test:stream';
const startClock={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000};
const starting={uid:'test:uid',cid:'test:cid',sessionBinding:'test:session',generation:3,worldEpoch:'test:epoch',
 epochWorldMs:1000,topologyVersion:'test:topo',version:3,processedWorldMs:2500,blockerRevision:1,clock:startClock};
let current={...starting,clock:{...startClock}},badCoverage=false,flip=false;
const initialFoot={...starting,committed:true,commitId:'test:dry-foot',room:'street',mode:'foot',x:dry[0],y:dry[1]};
const options={owner,officialWorld:world,streamId:stream,policy:isolatedLakeProducerPolicy,
 readHead:async()=>({...current,initialFoot}),
 captureBlockers:async(pin,coverage)=>{
  if(flip)current={...current,sessionBinding:'test:swapped-mid-refresh'};
  return {...pin,owner,committed:true,coverage:badCoverage?{left:1,right:2,top:1,bottom:2}:coverage,boxes:[]};
 }};
const producer=isolatedLakeMotionProducer(options);
assert.equal((await producer.seed(owner)).ok,true);
const advance=n=>{current={...current,clock:{...current.clock,motionMs:current.clock.motionMs+n,worldMs:current.clock.worldMs+n*1.5}}};
const byId=(engine,commitId,head=current)=>engine.readCommittedFoot(owner,{...head,commitId});
let id;
for(let i=0;i<19;i++){advance(20);const a=await producer.step(owner,{direction});assert.equal(a.ok,true);id=a.commitId;}
const last=byId(producer,id),at=last.motion.segments[0].end;
assert.equal(lakeFooting(tile,...at).kind,'deep');
const before=current;
assert.equal((await producer.reconnect(owner)).reason,'new-session-for-same-live-entity-required');
advance(6000);current={...current,sessionBinding:'test:reconnect'};
const legit=current;
assert.equal((await producer.reconnect({})).reason,'live-water-entity-required');
for(const change of [{cid:'test:someone'},{generation:4},{topologyVersion:'test:other-map'},{worldEpoch:'test:new-world'}]){
 current={...legit,...change};
 assert.equal((await producer.reconnect(owner)).reason,'new-session-for-same-live-entity-required');
}
current=legit;badCoverage=true;
assert.equal((await producer.reconnect(owner)).reason,'reconnect-foot-not-covered');
badCoverage=false;flip=true;
assert.equal((await producer.reconnect(owner)).reason,'reconnect-authority-changed');
flip=false;current=legit;
const restart=isolatedLakeMotionProducer({...options,readHead:async()=>({...current,initialFoot:{
 ...current,source:'isolated-last-foot-history',x:at[0],y:at[1],room:'street',mode:'foot',commitId:id}})});
assert.equal((await restart.reconnect(owner)).reason,'live-water-entity-required');
assert.equal((await restart.seed(owner)).reason,'no-authorized-initial-foot');
assert.deepEqual(await producer.reconnect(owner),{ok:true,mode:'current-foot-rebound',maySettle:false});
assert.equal(byId(producer,id,before),null);
assert.equal(byId(producer,id,legit),null);
assert.equal((await producer.step(owner,{direction:'hold'})).reason,'motion-gap-or-replay');
advance(20);
const resumed=await producer.step(owner,{direction:'hold'}),fresh=byId(producer,resumed.commitId);
assert.equal(resumed.ok,true);assert.equal(fresh.sessionBinding,'test:reconnect');
assert.equal(fresh.motion.from,legit.clock.motionMs);
assert.equal(fresh.motion.at-fresh.motion.from,20);
assert.equal(fresh.clock.worldMs-legit.clock.worldMs,30);
assert.notEqual(fresh.motion.from,last.motion.at);
assert.deepEqual(fresh.motion.segments[0].start,at);
assert.deepEqual(fresh.motion.segments[0].end,at);
assert.equal(fresh.motion.segments[0].motion,'held');
console.log('PASS: server live deep entity rebinds fresh wet footing with no old span; stale history, identity/topology, coverage and mid-flight session changes rejected');
