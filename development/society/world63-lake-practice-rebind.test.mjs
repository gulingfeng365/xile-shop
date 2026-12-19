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
import {isolatedScenePracticeShoreRead} from './world63-lake-scene-practice-shore.mjs';
import {isolatedPracticeShorePolicy} from './world63-lake-practice-shore.mjs';
import {isolatedLakePracticeRebind,isolatedLakePracticeRebindPolicy} from './world63-lake-practice-rebind.mjs';
import {lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';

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
for(let i=0;i<19;i++){advance(20);const v=await old.step(owner,{direction:'west'});assert.equal(v.ok,true);id=v.commitId;}
const f=old.readCommittedFoot(owner,{...head,commitId:id}),{owner:_,motion,...bodyFields}=f;
const [x,y]=motion.segments[0].end;
assert.equal(lakeFooting(tile,x,y).kind,'deep');
const stored={...bodyFields,source:'isolated-world63-durable-entity-v1',committed:true,
 authorityId,entityId,streamId,tileKey:tile.key,lastCommitId:id,x,y,room:'street',mode:'foot'};
sql.prepare('INSERT INTO isolated_lake_entity VALUES (?,?,?,?,?,?,?,?)').run(slot,id,f.frameRevision,'test:old',1,1,null,JSON.stringify(stored));
const db={prepare:s=>({bind:(...a)=>({first:async()=>sql.prepare(s).get(...a)??null})})};
const env={SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD63_LAKE_DURABLE:'isolated-v1',XILE_DB:db};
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
const wanted=()=>({left:Math.floor(feet[0])-50,right:Math.ceil(feet[0])+50,top:Math.floor(feet[1])-50,bottom:Math.ceil(feet[1])+50});
async function publish(){
 sql.prepare('INSERT OR REPLACE INTO isolated_lake_authority VALUES(?,?)')
  .run(slot,encodeIsolatedLakeAuthority({authorityId,entityId,streamId,head}));
 sql.prepare(`INSERT INTO world63_apricot6_motion_control
 (uid,cid,generation,world_epoch,topology_version,locomotion,control_revision,frame_revision,blocker_revision,clock_revision,motion_ms,world_ms)
 VALUES(?,?,?,?,?,'street-foot',?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET
 control_revision=excluded.control_revision,frame_revision=excluded.frame_revision,blocker_revision=excluded.blocker_revision,
 clock_revision=excluded.clock_revision,motion_ms=excluded.motion_ms,world_ms=excluded.world_ms`).run(uid,cid,generation,worldEpoch,
 topologyVersion,head.controlRevision,head.frameRevision,head.blockerRevision,head.clock.revision,head.clock.motionMs,head.clock.worldMs);
 assert.equal((await mirror(db,actor,head.clock)).state,'current');
 assert.equal(await actual.publish(owner,head.clock,wanted()),true);
}

const base={...initial,policy:isolatedLakeScenePolicy,env,db,slot,processKey,enabled:true,
 localScene:{read:(...a)=>actual.read(...a)}};
await publish();
const game=isolatedLakeSceneOperations(base);
const headForPractice=async()=>({...head,room:'street',locomotion:'foot'});
const practiceEnv={...env,WORLD63_LAKE_PRACTICE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>head.clock})}};
const inspect=isolatedScenePracticeShoreRead({owner,enabled:true,policy:isolatedPracticeShorePolicy,officialWorld:world,
 lakeVenue:'park-lake',lakeTileKey:tile.key,env:practiceEnv,readLifeHead:headForPractice,localScene:base.localScene,
 readCommittedFoot:p=>game.readCommittedFoot(owner,p)});
let inspections=0;
const entry=isolatedLakePracticeRebind({policy:isolatedLakePracticeRebindPolicy,enabled:true,env:practiceEnv,owner,
 lakeVenue:'park-lake',rebind:game.restore,readCurrentHead:headForPractice,readCommittedFoot:game.readCommittedFoot,
 inspectShore:async(...a)=>{inspections++;return inspect(...a);}});
assert.deepEqual(await entry.bind(owner),{ok:true,mode:'practice-awaiting-new-footstep',maySettle:false});
assert.equal((await entry.request(owner,id)).available,false);
assert.equal(inspections,0,'rebind is not a new game footstep');
async function move(){
 advance(20);await publish();
 const s=await game.step(owner,{direction:'east'});assert.equal(s.ok,true,s.reason);
 feet=game.readCommittedFoot(owner,{...head,commitId:s.commitId}).motion.segments[0].end;
 assert.equal(await entry.noteCommittedStep(owner,s.commitId),true);
 return s.commitId;
}
const newDeep=await move();
assert.equal(lakeFooting(tile,...feet).kind,'deep');
assert.equal((await entry.request(owner,newDeep)).available,false);
assert.equal(inspections,1,'explicit request is inspected once even when still deep');
assert.equal((await entry.request(owner,newDeep)).available,false);
assert.equal(inspections,1);
let shallow;
for(let i=0;i<14;i++)shallow=await move();
assert.equal(lakeFooting(tile,...feet).kind,'shore');
assert.equal((await entry.request(owner,shallow)).available,false,'native current scene still pins the pre-step foot');
advance(20);await publish();
const settled=await game.step(owner,{direction:'hold'});
assert.equal(settled.ok,true);
assert.equal(await entry.noteCommittedStep(owner,settled.commitId),false,'a hold is never a displacement');
const proof=await entry.request(owner,settled.commitId);
assert.equal(proof.available,true);
assert.equal(proof.frameRef,settled.commitId);
assert.equal(proof.lakeVenue,'park-lake');
assert.equal(proof.clock.motionMs,head.clock.motionMs);
assert.equal(inspections,3);
assert.equal((await entry.request(owner,settled.commitId)).available,false);
assert.equal(inspections,3);
for(let i=0;i<4;i++)await move();
const back=JSON.parse(sql.prepare('SELECT body FROM isolated_lake_entity').get().body);
assert.equal(lakeFooting(tile,back.x,back.y),null);
assert.deepEqual([back.x,back.y],feet);
sql.close();
console.log('PASS: rebind lacks proof; fresh deep denied; genuinely moved to configured shallow bank and requested one fact; original walk out still succeeds');
