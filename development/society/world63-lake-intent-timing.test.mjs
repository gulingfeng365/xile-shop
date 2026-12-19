import {isolatedLakeMotionReadWithProvenance} from './world63-lake-dual-motion-read.mjs';
import {pathToFileURL} from 'node:url';
// Use the reviewed Sol 2585 detector from the same or a separate worktree.
if(!process.argv[2])throw Error('supply Sol 2585 detector path');
const {readWorld63LakeSafetyFooting}=await import(pathToFileURL(process.argv[2]).href);
import assert from 'node:assert/strict';
import {isolatedLakeFootIntentAdmission,isolatedLakeIntentPolicy} from './world63-lake-foot-intent-admission.mjs';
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
let head={...starting},capture=null,authCalls=0,collisionCalls=0;
const tickets=new WeakMap();
let seq=0;
function issue(){const ticket={};tickets.set(ticket,{...starting,actionSequence:++seq});return ticket;}
const admit=isolatedLakeFootIntentAdmission({policy:isolatedLakeIntentPolicy,owner,officialWorld:world,streamId:stream,
 authenticate:async t=>{authCalls++;return tickets.has(t)?{...tickets.get(t),authenticated:true}:null},
 readHead:async()=>({...head,initialFoot:{...starting,committed:true,commitId:'test:dry-seed',
  room:'street',mode:'foot',x:dry[0],y:dry[1]}}),
 captureBlockers:async(pin,coverage)=>{
  collisionCalls++;
  if(capture){capture.ready();await capture.pending;}
  return {...pin,owner,committed:true,boxes:[],coverage};
 }});
const observe=isolatedLakeMotionReadWithProvenance({owner,officialWorld:world,detectFooting:readWorld63LakeSafetyFooting,
 readLifeHead:async()=>head,readCommittedFoot:pin=>admit.readCommittedFoot(owner,pin),
 env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
  WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>head.clock})}}});
assert.equal((await admit.apply(owner,issue())).ok,true);
const advance=(n=20)=>{head={...head,clock:{...head.clock,motionMs:head.clock.motionMs+n,worldMs:head.clock.worldMs+n*1.5}}};
const attempt=ticket=>admit.apply(owner,ticket??issue(),{direction});
advance();
let unpause,entered;
const waiting=new Promise(r=>{entered=r});
capture={ready:entered,pending:new Promise(r=>{unpause=r})};
const firstPromise=attempt();
await waiting;
const before=authCalls;
const burst=await Promise.all(Array.from({length:12},()=>attempt()));
assert.ok(burst.every(x=>x.reason==='private-action-unavailable'));
assert.equal(authCalls,before,'none of the rejected burst was queued or authenticated');
unpause();
const one=await firstPromise;capture=null;
const first=await observe(owner,one.commitId);
assert.equal(first.observed,true);
assert.equal(first.provenance.frameRevision,1);
for(let i=0;i<5;i++)assert.equal((await attempt()).reason,'motion-gap-or-replay');
assert.equal(collisionCalls,1,'request count did not advance geometry');

advance();
const two=await attempt(),second=await observe(owner,two.commitId);
assert.equal(second.observed,true);
assert.equal(second.provenance.frameRevision,first.provenance.frameRevision+1);
assert.equal(second.provenance.motionFromMs,first.provenance.motionAtMs);
assert.equal(second.provenance.clock.worldMs-first.provenance.clock.worldMs,30);
assert.equal(second.provenance.clock.motionMs-first.provenance.clock.motionMs,20);
const frame=admit.readCommittedFoot(owner,{...head,commitId:two.commitId});
assert.equal(Math.hypot(frame.motion.segments[0].end[0]-dry[0],frame.motion.segments[0].end[1]-dry[1]),10);

const beforePause=collisionCalls;
head={...head,clock:{...head.clock,paused:true,rate:0,revision:head.clock.revision+1}};
const duringPause=issue();
assert.equal((await attempt(duringPause)).reason,'motion-stream-changed');
assert.equal((await observe(owner,two.commitId)).reason,'running-dual-clock-and-life-required');
head={...head,clock:{...head.clock,paused:false,rate:1.5,revision:head.clock.revision+1,
 motionMs:head.clock.motionMs+6000,worldMs:head.clock.worldMs+9000}};
assert.equal((await attempt(duringPause)).reason,'unconfirmed-action-admission');
assert.equal((await attempt()).reason,'motion-stream-changed');
assert.equal(collisionCalls,beforePause);
assert.equal((await observe(owner,stream+':3')).observed,false);
assert.equal((await observe(owner,two.commitId)).observed,false);
console.log('PASS: 2 real adjacent committed steps; in-flight burst and zero-delta repeats do not move; pause/resume cannot replay or fast-forward');
