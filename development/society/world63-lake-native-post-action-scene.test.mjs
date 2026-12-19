import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {isolatedLakeMotionProducer,isolatedLakeProducerPolicy} from './world63-lake-committed-path-producer.mjs';
import {isolatedLakeSceneOperations,isolatedLakeScenePolicy} from './world63-lake-scene-operations.mjs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
if(!process.argv[2])throw Error('supply the reviewed Fleet 15fb worktree');
const fromFleet=n=>import(pathToFileURL(join(process.argv[2],'development','society',n)).href);
const {isolatedWorldMotionScene,isolatedWorldMotionSceneDDL}=await fromFleet('world63-isolated-motion-scene.mjs');
const {apricot6MotionHandoffIsolatedDDL}=await fromFleet('world63-apricot6-motion-handoff-schema.mjs');
const {makeApricot6PrivateFootCursor}=await fromFleet('world63-apricot6-private-foot-cursor.mjs');
import {encodeIsolatedLakeAuthority,isolatedLakeDurableDDL} from './world63-lake-durable-d1.mjs';
import {isolatedLakeNativeActionPolicy,isolatedLakeNativeActionService} from './world63-lake-native-action-service.mjs';
import {blocker,lakeReturnPoint,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';

const sql=new DatabaseSync(':memory:');
sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL);
CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
`+apricot6MotionHandoffIsolatedDDL+isolatedWorldMotionSceneDDL+isolatedLakeDurableDDL);
const owner={},slot='test:slot',streamId='test:stream',processKey='test:new';
const tile={key:174,lake:true,water:parkLakeSurface,x:0,y:0,boxes:[]};
const world={at:(x,y)=>x>=0&&x<=840&&y>=0&&y<=600?tile:null,w:840,h:600,top:0};
const epochId='national-initial-world.formal.v2',epochWorldMs=1000;
const authorityId='test:authority',entityId='test:entity';
let head={uid:'test:uid',cid:'test:cid',sessionBinding:'test:old-session',generation:3,worldEpoch:epochId+':'+epochWorldMs,
 epochWorldMs,topologyVersion:'test:map',version:2,processedWorldMs:2500,blockerRevision:1,controlRevision:1,frameRevision:1,
 authorityId,entityId,clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000}};
const initialFoot={...head,committed:true,room:'street',mode:'foot',commitId:'test:seed',x:645,y:343};
let heads=0,reads=0;
const initial={owner,streamId,officialWorld:world,readHead:async()=>{heads++;return {...head,initialFoot}}};
const old=isolatedLakeMotionProducer({...initial,policy:isolatedLakeProducerPolicy,
 captureBlockers:async(p,coverage)=>({...p,owner,committed:true,coverage,boxes:[]})});
assert.equal((await old.seed(owner)).ok,true);
const advance=n=>{head={...head,controlRevision:head.controlRevision+1,frameRevision:head.frameRevision+1,
 clock:{...head.clock,motionMs:head.clock.motionMs+n,worldMs:head.clock.worldMs+n*1.5}}};
let id;
for(let i=0;i<4;i++){advance(20);const v=await old.step(owner,{direction:'west'});assert.equal(v.ok,true);id=v.commitId;}
const f=old.readCommittedFoot(owner,{...head,commitId:id}),{owner:_,motion,...bodyFields}=f;
const [x,y]=motion.segments[0].end;
assert.equal(lakeFooting(tile,x,y).kind,'shore');
const stored={...bodyFields,source:'isolated-world63-durable-entity-v1',committed:true,
 authorityId,entityId,streamId,tileKey:tile.key,lastCommitId:id,x,y,room:'street',mode:'foot'};
sql.prepare('INSERT INTO isolated_lake_entity VALUES (?,?,?,?,?,?,?,?)').run(slot,id,f.frameRevision,'test:old',1,1,null,JSON.stringify(stored));
const db={prepare:s=>({bind:(...a)=>({first:async()=>sql.prepare(s).get(...a)??null})})};
const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD63_LAKE_DURABLE:'isolated-v1',WORLD63_LAKE_NATIVE_ACTION:'isolated-v1',XILE_DB:db};
advance(6500);head={...head,sessionBinding:'test:fresh'};
const {uid,cid,generation,worldEpoch,topologyVersion}=head;
const actor={uid,cid,generation,worldEpoch,topologyVersion};
sql.prepare('INSERT INTO users VALUES(?)').run(uid);
sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(head.sessionBinding,uid,'2030-01-01T00:00:00.000Z');
sql.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:head.processedWorldMs}));
sql.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,2,JSON.stringify({cid,generation}));
sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochWorldMs);
let feet=[x,y],obstacles=[],vehicles=[];
const mirror=makeApricot6PrivateFootCursor({enabled:true,topologyVersion,readLatestCommittedFootFrame:async()=>({
 ...actor,x:feet[0],y:feet[1],source:'authoritative-world63-motion',room:'street',locomotion:'foot',
 frameRevision:head.frameRevision,clockRevision:head.clock.revision,motionMs:head.clock.motionMs,worldMs:head.clock.worldMs
})});
const actual=isolatedWorldMotionScene({env,enabled:true,owner,topologyVersion,readIdentity:async()=>({
 ...actor,owner,version:head.version,sessionRef:head.sessionBinding}),now:()=>'2027-01-01T00:00:00.000Z',
 captureCommittedLocalScene:async(p,wanted)=>({...p,owner,source:'isolated-world63-local-physics-v1',complete:true,
 coverage:wanted,vehicles:vehicles.map(o=>({...o,motionMs:p.motionMs,frameRevision:p.frameRevision})),
 obstacles:obstacles.map(o=>({...o,motionMs:p.motionMs,frameRevision:p.frameRevision}))})});
const wanted={left:Math.floor(x)-50,right:Math.ceil(x)+50,top:Math.floor(y)-50,bottom:Math.ceil(y)+50};
async function publish(){
 sql.prepare('INSERT OR REPLACE INTO isolated_lake_authority VALUES(?,?)')
  .run(slot,encodeIsolatedLakeAuthority({authorityId,entityId,streamId,head}));
 sql.prepare(`INSERT INTO world63_apricot6_motion_control
 (uid,cid,generation,world_epoch,topology_version,locomotion,control_revision,frame_revision,blocker_revision,clock_revision,motion_ms,world_ms)
 VALUES(?,?,?,?,?,'street-foot',?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET
 control_revision=excluded.control_revision,frame_revision=excluded.frame_revision,blocker_revision=excluded.blocker_revision,
 clock_revision=excluded.clock_revision,motion_ms=excluded.motion_ms,world_ms=excluded.world_ms`).run(uid,cid,generation,worldEpoch,
 topologyVersion,head.controlRevision,head.frameRevision,head.blockerRevision,head.clock.revision,head.clock.motionMs,head.clock.worldMs);
 assert.ok(['current','unchanged'].includes((await mirror(db,actor,head.clock)).state));
 assert.equal(await actual.publish(owner,head.clock,wanted),true);
}



const issued=new WeakMap();
const opts={...initial,policy:isolatedLakeNativeActionPolicy,env,db,slot,processKey,lakeTileKey:tile.key,enabled:true,
 localScene:{read:(...a)=>actual.read(...a)},readNativeAdmission:async(caller,ticket)=>caller===owner?issued.get(ticket):null};
await publish();
const service=isolatedLakeNativeActionService(opts);
const restored=await service.restore(owner);assert.equal(restored.ok,true,restored.reason);
const fence=sql.prepare('SELECT fence FROM isolated_lake_entity').get().fence;
advance(20);await publish();
const ticket={};
issued.set(ticket,{...head,issuer:owner,kind:'isolated-live-native-action-v1',streamId,processKey,
 sceneFrameRevision:head.frameRevision,sceneControlRevision:head.controlRevision,
 actionId:'test:post-action',actionSequence:1,fence,direction:'west'});
const first=await service.commit(owner,ticket);
assert.equal(first.ok,true,first.reason);
const action=await service.readAtomicActionFrame(owner,first.commitId);
assert.equal(action.settledFoot.x,x-5);
assert.equal(lakeFooting(tile,action.settledFoot.x,action.settledFoot.y).kind,'shore');
assert.equal(await service.readPostActionScene(owner,first.commitId),null);
assert.equal((await service.observePostActionScene(owner,first.commitId)).reason,'post-scene-not-new');
advance(20);await publish();
assert.equal(await service.readAtomicActionFrame(owner,first.commitId),null,'must not fall back to old admission');
assert.equal((await service.observePostActionScene(owner,first.commitId)).reason,'post-scene-foot-not-covered',
 'editor cannot replace actual scene still at the previous x');
feet=[x-5,y];advance(20);head={...head,blockerRevision:head.blockerRevision+1};
obstacles=[{x:x-5,y,heading:0,level:'surface',halfWidth:3,halfLength:5}];await publish();
assert.equal((await service.observePostActionScene(owner,first.commitId)).reason,'post-scene-foot-not-covered',
 'new scene exists but a real current obstacle covers the foot');
assert.equal(await service.readPostActionScene(owner,first.commitId),null);
advance(20);head={...head,blockerRevision:head.blockerRevision+1};
obstacles=[{x:x+24,y,heading:Math.PI/3,level:'surface',halfWidth:2,halfLength:4}];await publish();
assert.equal((await service.observePostActionScene(owner,first.commitId)).ok,true);
const post=await service.readPostActionScene(owner,first.commitId);
assert.equal(post.source,'isolated-world63-post-action-scene-v1');
assert.equal(post.actionId,action.actionId);assert.equal(post.commitId,action.commitId);assert.equal(post.fence,action.fence);
assert.equal(post.actionSceneFrameRevision,action.sceneFrameRevision);
assert.equal(post.actionControlRevision,action.controlRevision);
assert.equal(post.sceneFrameRevision,head.frameRevision);assert.equal(post.controlRevision,head.controlRevision);
assert.equal(post.blockerRevision,head.blockerRevision);
assert.equal(post.clock.motionMs-post.actionClock.motionMs,60);
assert.equal(post.clock.worldMs-post.actionClock.worldMs,90);
assert.deepEqual(post.settledFoot,{x:x-5,y});
assert.equal(post.maySettle,false);
assert.equal((await service.observePostActionScene(owner,first.commitId)).ok,false,'cannot republish it');
const row=JSON.parse(sql.prepare('SELECT body FROM isolated_lake_entity').get().body);
assert.equal(row.postScene.frameRevision,head.frameRevision);assert.equal(row.nativeAction.actionId,action.actionId);
advance(20);await publish();
assert.equal(await service.readPostActionScene(owner,first.commitId),null,'persisted receipt is not current after scene advances');
sql.close();
console.log('PASS: old admission cannot pass; real new settled foot and updated clear blockers attest one post-action scene CAS');
