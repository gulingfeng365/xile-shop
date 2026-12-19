import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {isolatedLakeMotionProducer,isolatedLakeProducerPolicy} from './world63-lake-committed-path-producer.mjs';
import {isolatedLakeDurableBridge,isolatedLakeDurableBridgePolicy} from './world63-lake-durable-bridge.mjs';
import {encodeIsolatedLakeAuthority,isolatedLakeDurableDDL} from './world63-lake-durable-d1.mjs';
import {lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
const sql=new DatabaseSync(':memory:');
sql.exec(isolatedLakeDurableDDL);
const owner={},slot='test:slot',streamId='test:stream',processKey='test:new';
const tile={key:174,lake:true,water:parkLakeSurface,x:0,y:0,boxes:[]};
const world={at:(x,y)=>x>=0&&x<=840&&y>=0&&y<=600?tile:null,w:840,h:600,top:0};
let head={uid:'test:uid',cid:'test:cid',sessionBinding:'test:old-session',generation:3,worldEpoch:'test:epoch',
 epochWorldMs:1000,topologyVersion:'test:map',version:3,processedWorldMs:2500,blockerRevision:1,
 authorityId:'test:authority',entityId:'test:entity',
 clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000}};
const initialFoot={...head,committed:true,room:'street',mode:'foot',commitId:'test:seed',x:645,y:343};
const [authorityId,entityId]=[head.authorityId,head.entityId];
const initial={owner,streamId,officialWorld:world,readHead:async()=>({...head,initialFoot}),
 captureBlockers:async(p,coverage)=>({...p,owner,committed:true,coverage,boxes:[]})};
const old=isolatedLakeMotionProducer({...initial,policy:isolatedLakeProducerPolicy});
assert.equal((await old.seed(owner)).ok,true);
const advance=n=>{head={...head,clock:{...head.clock,motionMs:head.clock.motionMs+n,worldMs:head.clock.worldMs+n*1.5}}};
let id;
for(let i=0;i<19;i++){advance(20);const v=await old.step(owner,{direction:'west'});assert.equal(v.ok,true);id=v.commitId;}
const f=old.readCommittedFoot(owner,{...head,commitId:id}),{owner:_,motion,...bodyFields}=f;
const [x,y]=motion.segments[0].end;
assert.equal(lakeFooting(tile,x,y).kind,'deep');
const stored={...bodyFields,source:'isolated-world63-durable-entity-v1',committed:true,
 authorityId,entityId,streamId,tileKey:tile.key,lastCommitId:id,x,y,room:'street',mode:'foot'};
sql.prepare('INSERT INTO isolated_lake_entity VALUES (?,?,?,?,?,?,?,?)').run(slot,id,f.frameRevision,'test:old',1,1,null,JSON.stringify(stored));
let corruptCommit=false;
const db={prepare:s=>({bind:(...a)=>({first:async()=>{
 if(corruptCommit&&s.includes('SET revision=')){corruptCommit=false;publish({...head,sessionBinding:'test:changed'});}
 return sql.prepare(s).get(...a)??null;
}})})};
function publish(h=head){sql.prepare('INSERT OR REPLACE INTO isolated_lake_authority VALUES (?,?)')
 .run(slot,encodeIsolatedLakeAuthority({authorityId,entityId,streamId,head:h}));}
advance(6500);head={...head,sessionBinding:'test:fresh'};publish();
const newBridge=p=>isolatedLakeDurableBridge({...initial,policy:isolatedLakeDurableBridgePolicy,
 env:{SOCIETY:'sandbox',WORLD63_LAKE_DURABLE:'isolated-v1'},slot,processKey:p,db});
const bridge=newBridge(processKey);
const baseline=head.clock;
assert.equal((await bridge.restore(owner)).ok,true);
assert.equal(bridge.readCommittedFoot(owner,{...head,commitId:id}),null);
for(let i=0;i<19;i++){
 advance(20);publish();
 const step=await bridge.step(owner,{direction:'east'});
 assert.equal(step.ok,true,step.reason);
 const stepRecord=bridge.readCommittedFoot(owner,{...head,commitId:step.commitId});
 assert.equal(stepRecord.frameRevision,f.frameRevision+i+1);
 if(i===0){assert.equal(stepRecord.motion.from,baseline.motionMs);assert.equal(stepRecord.clock.worldMs-baseline.worldMs,30);}
}
const dry=JSON.parse(sql.prepare('SELECT body FROM isolated_lake_entity').get().body);
assert.equal(lakeFooting(tile,dry.x,dry.y),null,'durable current endpoint really left the lake; old deep foot did not remain');
advance(20);publish();corruptCommit=true;
const failed=await bridge.step(owner,{direction:'hold'});
assert.equal(failed.reason,'durable-motion-pending');assert.equal(Object.hasOwn(failed,'commitId'),false);
assert.equal(bridge.readCommittedFoot(owner,{...head,commitId:'test:stream:39'}),null);
publish();
assert.equal((await bridge.step(owner,{direction:'hold'})).reason,'durable-motion-unavailable');
assert.deepEqual(JSON.parse(sql.prepare('SELECT body FROM isolated_lake_entity').get().body),dry);
sql.prepare('UPDATE isolated_lake_entity SET fenced=1').run();
head={...head,sessionBinding:'test:next'};publish();
assert.equal((await newBridge('test:next').restore(owner)).reason,'durable-water-foot-not-verified');
sql.close();
console.log('PASS: real cold-restore/producer accepted by private D1 shape, same current sequence and clocks, dry persists, lost CAS never publishes');
