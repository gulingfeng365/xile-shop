import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {isolatedCommittedLakeObservation} from './world63-lake-observation-preview.mjs';
// Load the reviewed Sol worktree's detector (2585ec9) without copying or changing its files.
// Use: CITY_NATIONAL=1 node --experimental-default-type=module <this file> /path/to/2585/development/society/world63-lake-exposure-candidate.mjs
import {pathToFileURL} from 'node:url';
if(!process.argv[2])throw Error('supply the reviewed Sol worktree detector path');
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
const loop=await fixture(),paints=[];
let detectorCalls=0;
const opts={owner,officialWorld:world,render:p=>paints.push(p),readLifeHead:loop.head,
 detectFooting:(...a)=>{detectorCalls++;return readWorld63LakeSafetyFooting(...a)},
 env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',
  WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>loop.head().clock})}}};
const observe=isolatedCommittedLakeObservation({...opts,producer:loop.producer});
let previous,seen=new Set(),live;
for(let i=0;i<19;i++){
 const id=await loop.step(),p=await observe(owner,id);
 assert.equal((await loop.journal.publish(owner,id,previous)).ok,true);
 assert.equal(p.maySettle,false);assert.equal(p.recoveryConfirmed,false);assert.equal(p.canAsk,false);
 seen.add(p.mode);previous=id;live=p;
}
assert.ok(seen.has('observed-shallows'));
assert.equal(live.mode,'observed-deep');assert.equal(live.visible,true);
assert.match(live.text,/深水/);assert.ok(detectorCalls>0);
const last=loop.makeJournal(()=>assert.fail('history should not call the movement producer')).readLast(owner);
assert.equal(last.source,'isolated-last-foot-history');assert.equal(last.commitId,previous);
assert.equal(last.maySettle,false);
const before=detectorCalls;
for(const present of [
 isolatedCommittedLakeObservation({...opts,producer:{readCommittedFoot:()=>last}}),
 isolatedCommittedLakeObservation(opts),
]){
 const p=await present(owner,previous);
 assert.equal(p.mode,'pending-proof');assert.equal(p.visible,false);assert.equal(p.text,'');
 assert.equal(p.maySettle,false);assert.equal(p.recoveryConfirmed,false);
 assert.strictEqual(paints.at(-1),p);
}
assert.equal(detectorCalls,before,'reconnection history/absence never reaches the geometry detector');
assert.equal((await observe(owner,'test:stale')).mode,'pending-proof');
assert.equal(detectorCalls,before);
loop.db.close();
console.log('PASS: real Sol geometry shallow/deep, SQLite history after reader restart and absent/stale submissions remain unknown');
