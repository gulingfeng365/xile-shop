import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {isolatedLakeMotionReadWithProvenance} from './world63-lake-dual-motion-read.mjs';
import {isolatedCommittedLakeObservation} from './world63-lake-observation-preview.mjs';
import {pathToFileURL} from 'node:url';
if(!process.argv[2])throw Error('supply Sol 2585 detector path');
const {readWorld63LakeSafetyFooting}=await import(pathToFileURL(process.argv[2]).href);
import {isolatedLakeProducerPolicy,isolatedLakeMotionProducer} from './world63-lake-committed-path-producer.mjs';
import {isolatedLakePointJournal,isolatedLakePointJournalPolicy,isolatedLakePointJournalDDL} from './world63-lake-point-journal.mjs';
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
async function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(isolatedLakePointJournalDDL);
 let current={...starting,clock:{...startClock}};
 function publishHead(x=current,clock=x.clock){
  db.prepare('INSERT INTO isolated_lake_head_fixture VALUES (?,?) ON CONFLICT(slot) DO UPDATE SET pin=excluded.pin')
   .run(slot,JSON.stringify({...x,clock}));
 }
 publishHead();
 const opts={policy:isolatedLakeProducerPolicy,owner,streamId:stream,officialWorld:world,
  readHead:async()=>({...current,initialFoot:{...starting,committed:true,commitId:'test:dry-foot',
   room:'street',mode:'foot',x:dry[0],y:dry[1]}}),
  captureBlockers:async(h,coverage)=>({...h,owner,committed:true,coverage,boxes:[]})};
 const producer=isolatedLakeMotionProducer(opts);
 assert.equal((await producer.seed(owner)).ok,true);
 const makeJournal=(reader=pin=>producer.readCommittedFoot(owner,pin))=>isolatedLakePointJournal({
  policy:isolatedLakePointJournalPolicy,db,owner,slot,stream,readExactCommitted:reader});
 const journal=makeJournal();
 const step=async()=>{
  current={...current,clock:{...current.clock,motionMs:current.clock.motionMs+20,worldMs:current.clock.worldMs+30}};
  publishHead();
  const action=await producer.step(owner,{direction});
  assert.equal(action.ok,true);
  return action.commitId;
 };
 const getFrame=id=>producer.readCommittedFoot(owner,{...current,commitId:id});
 return {db,journal,step,makeJournal,publishHead,getFrame,producer,head:()=>current};
}
const loop=await fixture();
for(let i=0;i<17;i++)await loop.step();
const olderId=await loop.step(),older=loop.getFrame(olderId);
const latestId=await loop.step(),newer=loop.getFrame(latestId);
let head=newer,frame=newer,clockReads=0,frameReads=0,pauseOnFence=false;
const args={owner,officialWorld:world,detectFooting:readWorld63LakeSafetyFooting,readLifeHead:async()=>head,
 env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>{
  const paused=pauseOnFence&&++clockReads===2;
  return {ok:true,json:async()=>({...head.clock,...(paused?{paused:true}:{})})};
 }}},readCommittedFoot:async pin=>{frameReads++;assert.equal(pin.clock.motionMs,head.clock.motionMs);return frame}};
const observe=isolatedLakeMotionReadWithProvenance(args);
const deep=await observe(owner,latestId);
assert.deepEqual(deep,{
 observed:true,region:'deep',completeDeep:true,maySettle:false,
 provenance:{source:'isolated-world63-committed-foot-v1',commitId:latestId,
  frameRevision:newer.frameRevision,blockerRevision:newer.blockerRevision,clock:newer.clock,
  motionFromMs:newer.motion.from,motionAtMs:newer.motion.at},
});
assert.equal(deep.provenance.clock.motionMs,deep.provenance.motionAtMs);
assert.notEqual(deep.provenance.clock.worldMs,deep.provenance.motionAtMs);
assert.ok(Object.isFrozen(deep.provenance)&&Object.isFrozen(deep.provenance.clock));
assert.deepEqual(await observe(owner,latestId),deep,'same frame is an idempotent read');
head=older;frame=older;
assert.deepEqual(await observe(owner,olderId),{observed:false,reason:'committed-motion-out-of-order',maySettle:false});
head={...newer,clock:{...newer.clock,paused:true}};
const pausedReads=frameReads;
assert.equal((await observe(owner,latestId)).reason,'running-dual-clock-and-life-required');
assert.equal(frameReads,pausedReads);
head=newer;frame=newer;clockReads=0;pauseOnFence=true;
assert.equal((await observe(owner,latestId)).reason,'motion-head-changed');
pauseOnFence=false;
frame={...newer,motion:{...newer.motion,at:newer.clock.worldMs}};
assert.equal((await observe(owner,latestId)).reason,'no-current-committed-foot-path');
frame=newer;
const paints=[];
const present=isolatedCommittedLakeObservation({...args,producer:loop.producer,render:p=>paints.push(p)});
const ui=await present(owner,latestId);
assert.equal(ui.mode,'observed-deep');
assert.equal(Object.hasOwn(ui,'provenance'),false,'private sequence and clocks are not projected to the visible HUD');
assert.equal(paints[0].recoveryConfirmed,false);
loop.db.close();
console.log('PASS: live deep sample carries two original clock domains, old sample is rejected, pause before/during read is unknown, wrong-domain data refused');
