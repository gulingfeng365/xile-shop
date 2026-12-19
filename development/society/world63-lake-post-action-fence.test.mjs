import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {encodeIsolatedLakeAuthority,isolatedLakeDurableDDL,isolatedLakeDurableD1,isolatedLakeDurablePolicy} from './world63-lake-durable-d1.mjs';
const db=new DatabaseSync(':memory:'),sql={prepare:s=>({bind:(...a)=>({first:async()=>db.prepare(s).get(...a)??null})})};
db.exec(isolatedLakeDurableDDL);
const owner={},slot='test:slot';
let head={uid:'test:uid',cid:'test:cid',sessionBinding:'test:unchanged',generation:3,worldEpoch:'test:epoch',epochWorldMs:1000,
 topologyVersion:'test:map',version:2,processedWorldMs:2500,blockerRevision:4,frameRevision:12,controlRevision:8,
 clock:{protocol:'world63-dual-phase-v1',rate:1.5,paused:false,revision:1,worldMs:2900,motionMs:1100}};
const old={authorityId:'test:authority',entityId:'test:ent',streamId:'test:stream',processKey:'test:old',head};
const venue={...old};delete venue.head;delete venue.processKey;
const prev={...head,...venue,source:'isolated-world63-durable-entity-v1',committed:true,lastCommitId:'test:stream:4',
 x:625,y:343,tileKey:141,room:'street',mode:'foot'};
db.prepare('INSERT INTO isolated_lake_entity VALUES (?,?,?,?,?,?,?,?)')
 .run(slot,prev.lastCommitId,4,old.processKey,7,0,null,JSON.stringify(prev));
const publish=w=>db.prepare('INSERT OR REPLACE INTO isolated_lake_authority VALUES(?,?)').run(slot,encodeIsolatedLakeAuthority(w));
const bump=h=>({...h,frameRevision:h.frameRevision+1,controlRevision:h.controlRevision+1,
 clock:{...h.clock,motionMs:h.clock.motionMs+20,worldMs:h.clock.worldMs+30}});
head=bump(head);old.head=head;publish(old);
const commitId='test:stream:5',ticket={};
const accepted={...head,...venue,issuer:owner,processKey:old.processKey,kind:'isolated-live-native-action-v1',
 actionId:'test:action',actionSequence:9,fence:7,direction:'west',
 sceneFrameRevision:head.frameRevision,sceneControlRevision:head.controlRevision};
const frame={...head,owner,source:'isolated-world63-committed-foot-v1',committed:true,commitId,frameRevision:5,
 sceneFrameRevision:head.frameRevision,sceneControlRevision:head.controlRevision,
 motion:{kind:'continuous-footing',room:'street',from:1100,at:1120,
 segments:[{from:1100,to:1120,start:[625,343],end:[620,343],motion:'linear'}]}};
const port=isolatedLakeDurableD1({policy:isolatedLakeDurablePolicy,env:{SOCIETY:'sandbox',WORLD63_LAKE_DURABLE:'isolated-v1'},
 db:sql,owner,slot,readCommittedFoot:async()=>frame,readWetTile:()=>141,
 readNativeAdmission:async(_owner,k)=>k===ticket?accepted:null});
await port.commitEntityFrame(owner,old,7,prev.lastCommitId,commitId,ticket);
head=bump(head);old.head=head;publish(old);
const known=await port.readActionForPostScene(owner,old,7,commitId);
assert.equal(known.actionId,'test:action');
const witness={...head,issuer:owner,source:'isolated-scene-post-action-v1',commitId,
 x:620,y:343,actionId:known.actionId,actionSequence:known.actionSequence};
db.prepare('UPDATE isolated_lake_entity SET fenced=1').run();
const next={...old,processKey:'test:next'};
assert.equal(await port.claimCommittedEntity(owner,next,commitId),true);
assert.equal((await port.activeFence(owner,next)).fence,8,'old session stays the same but the native owner fence has changed');
const stale=await port.readActionForPostScene(owner,next,8,commitId);
if(process.env.LOCAL_PROVE_OLD==='1'){
 assert.equal(stale?.actionId,'test:action');
 assert.equal(await port.commitPostActionScene(owner,next,8,commitId,witness),true);
 console.log('BASELINE REPRODUCED: successor fence could attest the predecessor action');
}else{
 assert.equal(stale,null);
 assert.equal(await port.commitPostActionScene(owner,next,8,commitId,witness),false);
 assert.equal(await port.readPostActionScene(owner,next,8,commitId),null);
 const data=JSON.parse(db.prepare('SELECT body FROM isolated_lake_entity').get().body);
 assert.equal(data.nativeAction.fence,7);assert.equal(data.nativeAction.processKey,'test:old');
 assert.equal(Object.hasOwn(data,'postScene'),false);
 console.log('PASS: authorized successor in same live session cannot certify predecessor action or write any post scene');
}
db.close();
