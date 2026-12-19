import assert from 'node:assert/strict';
import {isolatedPracticeShoreRead,isolatedPracticeShorePolicy} from './world63-lake-practice-shore.mjs';
import {isolatedLakeMotionProducer,isolatedLakeProducerPolicy} from './world63-lake-committed-path-producer.mjs';
import {lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
const owner={},tile={key:151,lake:true,water:parkLakeSurface,x:0,y:0,boxes:[]};
const world={at:(x,y)=>x>=0&&x<=840&&y>=0&&y<=600?tile:null,w:840,h:600,top:0};
const h={uid:'test:uid',cid:'test:cid',sessionBinding:'test:session',generation:3,worldEpoch:'test:epoch',
 epochWorldMs:1000,topologyVersion:'test:map',version:4,processedWorldMs:2500,blockerRevision:1,room:'street',locomotion:'foot',
 clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000}};
let current={...h},headReads=0,proofReads=0,timeReads=0,future=0,mutate=()=>{};
const engine=isolatedLakeMotionProducer({policy:isolatedLakeProducerPolicy,owner,officialWorld:world,streamId:'test:stream',
 readHead:async()=>({...current,initialFoot:{...h,committed:true,room:'street',mode:'foot',commitId:'test:seed',x:645,y:343}}),
 captureBlockers:async(p,coverage)=>({...p,owner,committed:true,coverage,boxes:[]})});
assert.equal((await engine.seed(owner)).ok,true);
const advance=()=>{current={...current,clock:{...current.clock,motionMs:current.clock.motionMs+20,worldMs:current.clock.worldMs+30}}};
let id;
async function steps(n){for(let i=0;i<n;i++){advance();const p=await engine.step(owner,{direction:'west'});assert.equal(p.ok,true);id=p.commitId;}}
const opts={policy:isolatedPracticeShorePolicy,owner,officialWorld:world,lakeVenue:'park-lake',lakeTileKey:tile.key,
 env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD63_LAKE_PRACTICE:'isolated-v1',WORLD_CLOCK:{
  fetch:async()=>{timeReads++;const d=timeReads===3?future:0;return {ok:true,json:async()=>({...current.clock,
   motionMs:current.clock.motionMs+d,worldMs:current.clock.worldMs+d*1.5})};}
 }},readLifeHead:async()=>{headReads++;return current;},
 readCommittedFoot:async p=>{proofReads++;const f=engine.readCommittedFoot(owner,p);mutate();return f;}};
const off=isolatedPracticeShoreRead(opts);
assert.deepEqual(await off(owner,'test:none'),{available:false,maySettle:false});
assert.deepEqual([headReads,proofReads,timeReads],[0,0,0]);
const read=isolatedPracticeShoreRead({...opts,enabled:true});
await steps(4);
const shallow=engine.readCommittedFoot(owner,{...current,commitId:id});
assert.equal(lakeFooting(tile,...shallow.motion.segments[0].end).kind,'shore');
const p=await read(owner,id);
assert.deepEqual(p,{available:true,source:'isolated-world63-shallow-shore-v1',lakeVenue:'park-lake',frameRef:id,
 clock:{worldMs:current.clock.worldMs,motionMs:current.clock.motionMs,revision:current.clock.revision},shore:'shallow',maySettle:false});
assert.equal(Object.hasOwn(p,'uid')||Object.hasOwn(p,'sessionBinding')||Object.hasOwn(p,'x'),false);
assert.equal((await isolatedPracticeShoreRead({...opts,enabled:true,lakeTileKey:tile.key+1})(owner,id)).available,false);
const trusted=current;
current={...trusted,room:'gym:1'};assert.equal((await read(owner,id)).available,false);
current={...trusted,generation:4};assert.equal((await read(owner,id)).available,false);
current=trusted;mutate=()=>{current={...trusted,generation:4}};assert.equal((await read(owner,id)).available,false);
current=trusted;mutate=()=>{};timeReads=0;future=62;assert.equal((await read(owner,id)).available,false);
future=0;const past=id;
await steps(7);
assert.equal(lakeFooting(tile,...engine.readCommittedFoot(owner,{...current,commitId:id}).motion.segments[0].end).kind,'shore');
assert.equal((await read(owner,id)).available,false,'legitimate shallow water far from bank is not an invitation shore');
assert.equal((await read(owner,past)).available,false,'cannot use earlier shallow proof');
await steps(8);
assert.equal(lakeFooting(tile,...engine.readCommittedFoot(owner,{...current,commitId:id}).motion.segments[0].end).kind,'deep');
assert.equal((await read(owner,id)).available,false);
console.log('PASS: exact covered shallow shore proof; disabled no reads; old/deep/far/indoors/switched generations/expired unavailable');
