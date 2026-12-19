// CITY_NATIONAL=1 node development/society/world63-native-post-action-course-join.test.mjs <1fb4-worktree> <15fb-worktree>
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {width,region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {lakeFooting} from '../../site/city2d-geometry.js';
import {createIsolatedPostActionCourseShore,isolatedPostActionCourseShorePolicy} from './world63-post-action-course-shore.mjs';
import {world63SingleSwimShore} from './world63-single-swim-course-binding.mjs';

export async function openCase(movement,fleet,fixtureActor={uid:'test:uid',cid:'test:cid',generation:3}){
 const {isolatedLakeMotionProducer,isolatedLakeProducerPolicy,encodeIsolatedLakeAuthority,isolatedLakeDurableDDL,
  isolatedLakeNativeActionPolicy,isolatedLakeNativeActionService}=movement;
 const {isolatedWorldMotionScene,isolatedWorldMotionSceneDDL,apricot6MotionHandoffIsolatedDDL,makeApricot6PrivateFootCursor}=fleet;
 // Adapt the upstream native fixture setup to the verified actual east-bank
 // map. Its original SQLite row, restore, capture and publication use real
 // modules; only test identities and authoritative scene input are synthetic.
const sql=new DatabaseSync(':memory:');
sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL);
CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
`+apricot6MotionHandoffIsolatedDDL+isolatedWorldMotionSceneDDL+isolatedLakeDurableDDL);
const owner={},slot='test:slot',streamId='test:stream',processKey='test:new';
const world=expand(region(simulate(12)),12,()=>{});
const tile=world.at((coreI+1)*width+420,streetTop(coreJ+1)+343);
assert.equal(tile?.key,121);assert.equal(tile?.lake,true);
const epochId='national-initial-world.formal.v2',epochWorldMs=1000;
const authorityId='test:authority',entityId='test:entity';
let head={uid:fixtureActor.uid,cid:fixtureActor.cid,sessionBinding:'test:old-session',generation:fixtureActor.generation,worldEpoch:epochId+':'+epochWorldMs,
 epochWorldMs,topologyVersion:'test:map',version:2,processedWorldMs:2500,blockerRevision:1,controlRevision:1,frameRevision:1,
 authorityId,entityId,clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:1,worldMs:2600,motionMs:1000}};
const initialFoot={...head,committed:true,room:'street',mode:'foot',commitId:'test:seed',x:tile.x+645,y:tile.y+343};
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
let actor={uid,cid,generation,worldEpoch,topologyVersion};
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
 clock_revision=excluded.clock_revision,motion_ms=excluded.motion_ms,world_ms=excluded.world_ms`).run(uid,actor.cid,actor.generation,worldEpoch,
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

return {sql,owner,slot,first,service,wanted,actual,advance,publish,uid,cid,generation,topologyVersion,streamId,
 authorityId,entityId,env,db,world,tile,issued,x,y,opts,readHead:()=>head,readActor:()=>actor,
 assignHead:p=>{head=p},assignActor:p=>{actor=p},assignFeet:p=>{feet=p},assignObstacles:p=>{obstacles=p}};
}
export function registerNativePostActionCourseJoin({movement,fleet}){
 test('sealed SQLite action, genuine new Fleet scene and a7 capability; admission, off-shore, late and new role reject',async()=>{
 const {sql,owner,slot,first,service,wanted,actual,advance,publish,uid,cid,generation,topologyVersion,
  x,y,tile,world,readHead,readActor,assignHead,assignActor,assignFeet,assignObstacles}=await openCase(movement,fleet);
const course={courseId:'LocalCourseFixture',stageId:'LocalStageFixture',issuerId:'IsolatedTestIssuer',
 venueId:'LocalVenueFixture',lakeId:'LocalLakeFixture'};
let late=null,permissionReads=0;
async function currentScene(caller){
 if(caller!==owner)return null;
 const actualFoot=await actual.read(owner,readHead().clock,wanted);
 const row=sql.prepare('SELECT body,fence,revision FROM isolated_lake_entity WHERE slot=? AND fenced=0').get(slot);
 if(!actualFoot||!row)return null;
 const action=JSON.parse(row.body).nativeAction;
 if(!action)return null;
 // Current pose and frame come from independent Fleet scene/cursor reads.
 // Only actor session/fence and action association are taken from their
 // server-only current authority row and atomic action, never the late proof.
 return {...readHead(),uid:actualFoot.uid,cid:actualFoot.cid,generation:actualFoot.generation,
  worldEpoch:actualFoot.worldEpoch,topologyVersion:actualFoot.topologyVersion,version:actualFoot.version,
  active:true,room:'street',locomotion:'foot',commitId:row.revision,actionId:action.actionId,
  actionSequence:action.actionSequence,fence:row.fence,sceneFrameRevision:actualFoot.frameRevision,
  controlRevision:actualFoot.controlRevision,blockerRevision:actualFoot.blockerRevision,
  clock:{...readHead().clock,revision:actualFoot.clockRevision,motionMs:actualFoot.motionMs,worldMs:actualFoot.worldMs},
  settledFoot:{x:actualFoot.foot.x,y:actualFoot.foot.y}};
}
const consumer=createIsolatedPostActionCourseShore({policy:isolatedPostActionCourseShorePolicy,enabled:true,
 owner,officialWorld:world,course,readAtomicActionFrame:(...args)=>service.readAtomicActionFrame(...args),
 readPostActionScene:(caller,id)=>late??service.readPostActionScene(caller,id),readCurrentScene:currentScene,
 readIsolatedCoursePermit:async(caller,proof)=>{
  permissionReads++;
  if(caller!==owner||proof.uid!==uid||proof.cid!==cid||proof.generation!==generation)return null;
  return {...proof,...course,mapScope:world63SingleSwimShore,source:'isolated-course-opening-permit-v1',
   status:'approved',approvalRevision:2,courseRevision:3,permissionRevision:4,
   validFrom:proof.epochWorldMs,validThrough:readHead().clock.worldMs+200};
 }});
try{
 const marker=await consumer.arm(owner,first.commitId);
 assert.ok(marker,'capture the actual step before new scene is published');
 const atomic=await service.readAtomicActionFrame(owner,first.commitId);
 assert.equal(atomic.settledFoot.x,x-5);
 assert.equal((await consumer.read(owner,marker)).mayOfferPractice,false,'pre-action admission is not current scene');
 assert.equal(permissionReads,0);

 assignFeet([tile.x+651,y]);advance(20);await publish();
 assert.equal(lakeFooting(tile,tile.x+651,y),null);
 assert.equal((await service.observePostActionScene(owner,first.commitId)).ok,false,'the subject walked off this shore');
 assert.equal((await consumer.read(owner,marker)).available,false);assert.equal(permissionReads,0);

 assignFeet([atomic.settledFoot.x,atomic.settledFoot.y]);advance(20);
 assignHead({...readHead(),blockerRevision:readHead().blockerRevision+1});
 assignObstacles([{x:x+24,y,heading:Math.PI/3,level:'surface',halfWidth:2,halfLength:4}]);
 await publish();
 const stamped=await service.observePostActionScene(owner,first.commitId);
 assert.equal(stamped.ok,true,stamped.reason);
 const proof=await service.readPostActionScene(owner,first.commitId);
 assert.equal(proof.actionSceneFrameRevision,atomic.sceneFrameRevision);
 assert.equal(proof.sceneFrameRevision,readHead().frameRevision);
 const current=await currentScene(owner);
 assert.deepEqual(current.settledFoot,proof.settledFoot);
 const available=await consumer.read(owner,marker);
 assert.equal(available.available,true);assert.equal(available.mayOfferPractice,true);
 assert.equal(available.mayIssue,false);assert.equal(available.maySettle,false);
 assert.equal(available.frameRef,first.commitId);assert.equal(permissionReads,2);
 assert.doesNotMatch(JSON.stringify(available),/settledFoot|test:fresh|test:uid|fixture-authority/);

 late=proof; // delayed authentic receipt, not a forged or relabelled certificate
 advance(20);await publish();
 assert.equal(await service.readPostActionScene(owner,first.commitId),null);
 assert.equal((await consumer.read(owner,marker)).available,false,'a late old genuine frame cannot open');
 assert.equal(permissionReads,2);

 advance(20);
 const actor={...readActor(),cid:'test:new-life',generation:generation+1};assignActor(actor);
 assignHead({...readHead(),cid:actor.cid,generation:actor.generation,sessionBinding:'test:next-role-session'});
 sql.prepare('DELETE FROM sessions WHERE user_id=?').run(uid);
 sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(readHead().sessionBinding,uid,'2030-01-01T00:00:00.000Z');
 sql.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?")
  .run(JSON.stringify({cid:actor.cid,generation:actor.generation}),uid);
 sql.prepare('UPDATE world63_apricot6_motion_control SET cid=?,generation=? WHERE uid=?').run(actor.cid,actor.generation,uid);
 await publish();
 const switched=await actual.read(owner,readHead().clock,wanted);
 assert.equal(switched?.cid,actor.cid);assert.equal(switched?.generation,actor.generation);
 assert.equal((await consumer.read(owner,marker)).available,false,'new role can never inherit a late same-account frame');
 assert.equal(permissionReads,2);
}finally{sql.close()}

 });
 test('same role transfers to a new process fence before post scene: cannot lend old action to the new fence',async()=>{
 const f=await openCase(movement,fleet);
 const {sql,owner,slot,first,service,wanted,advance,publish,world,tile,readHead,assignFeet,env,db,streamId,opts}=f;
 try{
  const saved=await service.readAtomicActionFrame(owner,first.commitId);
  assert.ok(saved);
  assert.equal(await service.readPostActionScene(owner,first.commitId),null);
  const secondOwner={},nextProcess='test:new-process-for-same-role';
  const {isolatedWorldMotionScene}=fleet,{isolatedLakeNativeActionService}=movement;
  const scene=isolatedWorldMotionScene({env,enabled:true,owner:secondOwner,topologyVersion:readHead().topologyVersion,
   readIdentity:async()=>({...f.readActor(),owner:secondOwner,version:readHead().version,sessionRef:readHead().sessionBinding}),
   now:()=>'2027-01-01T00:00:00.000Z',
   captureCommittedLocalScene:async(p,wanted)=>({...p,owner:secondOwner,source:'isolated-world63-local-physics-v1',
    complete:true,coverage:wanted,vehicles:[],obstacles:[]})});
  const next=isolatedLakeNativeActionService({...opts,owner:secondOwner,processKey:nextProcess,
   db,slot,streamId,lakeTileKey:tile.key,officialWorld:world,readHead:async()=>readHead(),
   localScene:{read:(...args)=>scene.read(...args)},readNativeAdmission:async()=>null});
  // A permitted fixture-only process shutdown fences the old slot; it
  // does not rewrite old action identity, life, session or commit.
  const update=sql.prepare('UPDATE isolated_lake_entity SET fenced=1 WHERE slot=? AND fence=? AND revision=? AND process=?')
   .run(slot,saved.fence,first.commitId,opts.processKey);
  assert.equal(update.changes,1);
  assignFeet([saved.settledFoot.x,saved.settledFoot.y]);advance(20);await publish();
  assert.equal(await scene.publish(secondOwner,readHead().clock,wanted),true);
  const claimed=await next.restore(secondOwner);
  assert.equal(claimed.ok,true,claimed.reason);
  const row=sql.prepare('SELECT process,fence,revision FROM isolated_lake_entity WHERE slot=?').get(slot);
  assert.equal(row.process,nextProcess);assert.ok(row.fence>saved.fence);assert.equal(row.revision,first.commitId);
  assignFeet([saved.settledFoot.x,saved.settledFoot.y]);
  advance(20);await publish();
  assert.equal(await scene.publish(secondOwner,readHead().clock,wanted),true);
  const realScene=await scene.read(secondOwner,readHead().clock,wanted);
  assert.equal(realScene?.cid,saved.cid);assert.deepEqual([realScene.foot.x,realScene.foot.y],[saved.settledFoot.x,saved.settledFoot.y]);
  assert.equal((await next.observePostActionScene(secondOwner,first.commitId)).ok,false);
  assert.equal(await next.readPostActionScene(secondOwner,first.commitId),null);
  const retained=JSON.parse(sql.prepare('SELECT body FROM isolated_lake_entity WHERE slot=?').get(slot).body);
  assert.equal(retained.postScene,undefined,'cannot append an attestation to the old action under a successor fence');
 }finally{sql.close()}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [map,fleet]=process.argv.slice(2);
 if(!map||!fleet)throw Error('supply exact 1fb4 Mobility and 15fb Fleet worktrees');
 const pin=(dir,sha)=>assert.equal(execFileSync('git',['-C',dir,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),sha);
 pin(map,'1fb4e91967a897efecfbc672b3bcfd58e4b38ded');pin(fleet,'15fb5207f7d568708ac3a0c47b00f41cd587fb7e');
 const from=(dir,name)=>import(pathToFileURL(resolve(dir,'development/society',name)).href);
 registerNativePostActionCourseJoin({movement:{...await from(map,'world63-lake-committed-path-producer.mjs'),
  ...await from(map,'world63-lake-durable-d1.mjs'),...await from(map,'world63-lake-native-action-service.mjs')},
 fleet:{...await from(fleet,'world63-isolated-motion-scene.mjs'),...await from(fleet,'world63-apricot6-motion-handoff-schema.mjs'),
  ...await from(fleet,'world63-apricot6-private-foot-cursor.mjs')}});
}
