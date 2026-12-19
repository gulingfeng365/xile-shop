import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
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
 return {db,journal,step,makeJournal,publishHead,getFrame,head:()=>current};
}
const loop=await fixture(),one=await loop.step();
assert.equal((await loop.journal.publish(owner,one)).ok,true);
const two=await loop.step();
assert.equal((await loop.journal.publish(owner,two,one)).ok,true);
const real=loop.getFrame(two);
const expected={source:'isolated-last-foot-history',commitId:two,frame:2,
 foot:{x:real.motion.segments[0].end[0],y:real.motion.segments[0].end[1]},motionMs:real.motion.at,maySettle:false};
assert.notDeepEqual(real.motion.segments[0].end,dry);
const restarted=loop.makeJournal(()=>assert.fail('historical read cannot invoke position authority or synthesize a trajectory'));
assert.deepEqual(restarted.readLast(owner),expected);
assert.equal(restarted.readLast({}),null);
assert.equal((await loop.journal.publish(owner,two,one)).ok,false);
assert.deepEqual(restarted.readLast(owner),expected);
await loop.step();const four=await loop.step(); // missing frame 3, even though frame 4 is genuine
assert.equal((await loop.journal.publish(owner,four,two)).ok,false);
assert.deepEqual(restarted.readLast(owner),expected);
for(const slip of [{cid:'test:new-cid'},{generation:4},{sessionBinding:'test:new-session'},
 {worldEpoch:'test:other-world'},{topologyVersion:'test:new-topo'},{clock:{...loop.head().clock,revision:2}},
 {clock:{...loop.head().clock,motionMs:1001}}]){
 loop.publishHead({...loop.head(),...slip});assert.equal(restarted.readLast(owner),null);
}
loop.publishHead();assert.deepEqual(restarted.readLast(owner),expected);
// Reopening an empty DB never falls back to the live visual map.
const fresh=await fixture();assert.equal(fresh.journal.readLast(owner),null);fresh.db.close();

const race=await fixture(),a=await race.step();assert.equal((await race.journal.publish(owner,a)).ok,true);
const b=await race.step(),proof=race.getFrame(b);
const spoofedStart=race.makeJournal(async()=>({...proof,motion:{...proof.motion,segments:[
 {...proof.motion.segments[0],start:[proof.motion.segments[0].start[0]+1,proof.motion.segments[0].start[1]]}]}}));
assert.equal((await spoofedStart.publish(owner,b,a)).ok,false);
const late=race.makeJournal(async()=>{
 race.publishHead({...race.head(),version:race.head().version+1});
 return proof; // valid old record returns after the SQLite head has advanced
});
assert.equal((await late.publish(owner,b,a)).ok,false);
assert.equal(race.journal.readLast(owner).commitId,a);
assert.equal(race.db.prepare('SELECT COUNT(*) AS n FROM isolated_lake_last_foot').get().n,1);
race.db.close();loop.db.close();
console.log('Lake point journal: true producer, memory SQLite CAS, same-life restart, rejected stale/gap');
