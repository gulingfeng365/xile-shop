import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {encodeIsolatedLakeAuthority,isolatedLakeDurableD1,isolatedLakeDurablePolicy,isolatedLakeDurableDDL} from './world63-lake-durable-d1.mjs';
const sql=new DatabaseSync(':memory:'),owner={},slot='test:slot';
sql.exec(isolatedLakeDurableDDL);
const db={prepare:s=>({bind:(...a)=>({first:async()=>sql.prepare(s).get(...a)??null})})};
const h={uid:'test:uid',cid:'test:cid',sessionBinding:'test:old-session',generation:2,worldEpoch:'test:epoch',epochWorldMs:1000,
 topologyVersion:'test:map',version:3,processedWorldMs:2000,blockerRevision:9,
 clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:4,motionMs:1000,worldMs:3000}};
const old={authorityId:'test:authority',entityId:'test:entity',streamId:'test:stream',processKey:'test:old-process',head:h};
const fresh={...old,processKey:'test:new-process',head:{...h,sessionBinding:'test:new-session',
 clock:{...h.clock,worldMs:9000,motionMs:5000}}};
const identity={authorityId:fresh.authorityId,entityId:fresh.entityId,streamId:fresh.streamId};
function head(who){sql.prepare('INSERT OR REPLACE INTO isolated_lake_authority VALUES (?,?)')
 .run(slot,encodeIsolatedLakeAuthority(who));}
const body={...h,...identity,source:'isolated-world63-durable-entity-v1',committed:true,
 lastCommitId:'test:stream:18',x:21,y:41,tileKey:52,room:'street',mode:'foot'};
sql.prepare('INSERT INTO isolated_lake_entity VALUES (?,?,?,?,?,?,?,?)')
 .run(slot,body.lastCommitId,18,old.processKey,7,0,null,JSON.stringify(body));
head(fresh);
let f,readerHook,wet=true;
const opts={env:{SOCIETY:'sandbox',WORLD63_LAKE_DURABLE:'isolated-v1'},policy:isolatedLakeDurablePolicy,
 owner,slot,db,readCommittedFoot:async()=>{readerHook?.();return f;},readWetTile:()=>wet?52:null};
const port=isolatedLakeDurableD1(opts);
assert.throws(()=>isolatedLakeDurableD1({...opts,env:{SOCIETY:'enabled'}}));
assert.equal(await port.loadCommittedEntity(owner,fresh),null);
assert.equal(await port.claimCommittedEntity(owner,fresh,body.lastCommitId),false,'old owner has not been fenced');
sql.prepare('UPDATE isolated_lake_entity SET fenced=1').run();
assert.equal(await port.loadCommittedEntity({},fresh),null);
assert.equal(await port.claimCommittedEntity({},fresh,body.lastCommitId),false);
assert.equal((await port.loadCommittedEntity(owner,fresh)).ownerFenced,true);
const wrong={...fresh,head:{...fresh.head,generation:3}};
head(wrong);
assert.equal(await port.loadCommittedEntity(owner,wrong),null);
assert.equal(await port.claimCommittedEntity(owner,wrong,body.lastCommitId),false);
const rewind={...fresh,head:{...fresh.head,clock:{...fresh.head.clock,motionMs:999}}};
head(rewind);
assert.equal(await port.claimCommittedEntity(owner,rewind,body.lastCommitId),false);
head(fresh);
assert.equal(await port.claimCommittedEntity(owner,fresh,body.lastCommitId),true);
assert.equal(await port.claimCommittedEntity(owner,{...fresh,processKey:'test:competitor'},body.lastCommitId),false);
assert.equal(await port.activeFence(owner,{...fresh,processKey:old.processKey}),null);
assert.deepEqual(await port.activeFence(owner,fresh),{fence:8,revision:body.lastCommitId});

const after={...fresh,head:{...fresh.head,clock:{...fresh.head.clock,worldMs:9030,motionMs:5020}}};
head(after);
const id='test:stream:19';
f={...after.head,owner,source:'isolated-world63-committed-foot-v1',committed:true,commitId:id,frameRevision:19,
 motion:{kind:'continuous-footing',room:'street',from:5000,at:5020,
  segments:[{from:5000,to:5020,start:[21,41],end:[26,41],motion:'linear'}]}};
const real=f;
const commit=(fence=8)=>port.commitEntityFrame(owner,after,fence,body.lastCommitId,id);
assert.equal(await commit(7),null);
assert.equal(await port.commitEntityFrame(owner,{...after,processKey:old.processKey},7,body.lastCommitId,id),null);
f={...real,motion:{...real.motion,segments:null}};
assert.equal(await commit(),null,'malformed frame returns no proof');
f={...real,blockerRevision:8};
assert.equal(await commit(),null,'stale coverage does not write');
f={...real,motion:{...real.motion,segments:[{...real.motion.segments[0],start:[18,41]}]}};
assert.equal(await commit(),null,'cannot start from a different endpoint');
f=real;wet=false;assert.equal(await commit(),null);wet=true;
readerHook=()=>head({...after,head:{...after.head,sessionBinding:'test:later'}});
assert.equal(await commit(),null,'authoritative head changed after producer reading');
readerHook=null;head(after);
assert.deepEqual(await commit(),{revision:id,maySettle:false});
assert.equal(await commit(),null,'cannot commit same frame twice');
const result=JSON.parse(sql.prepare('SELECT body FROM isolated_lake_entity').get().body);
assert.equal(result.x,26);assert.equal(result.y,41);assert.equal(result.clock.motionMs,5020);
assert.equal(Object.hasOwn(result,'motion'),false);
sql.close();
console.log('PASS: D1-shaped private SQL pins current head, single claim, covered new endpoint only, old owner/race/no coverage fail');
