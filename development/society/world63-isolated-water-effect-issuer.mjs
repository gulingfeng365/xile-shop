import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';

const failure=code=>({ok:false,code});
const id=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,100}$/.test(x);
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const count=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const scope=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const used=new WeakSet();
const sourceDDL=`
CREATE TABLE fixture_committed_game_event (
 world_epoch TEXT NOT NULL,nonce TEXT NOT NULL,source_ref TEXT NOT NULL,commit_id TEXT NOT NULL,
 uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,scope TEXT NOT NULL,opaque_session TEXT NOT NULL,
 topology TEXT NOT NULL,qualification_rev INTEGER NOT NULL,actor_revision INTEGER NOT NULL,
 clock_revision INTEGER NOT NULL,world_ms INTEGER NOT NULL,motion_from INTEGER NOT NULL,motion_at INTEGER NOT NULL,
 frame_revision INTEGER NOT NULL,blocker_revision INTEGER NOT NULL,
 stage TEXT NOT NULL,authority_kind TEXT NOT NULL,event_class TEXT NOT NULL,coverage TEXT NOT NULL,
 PRIMARY KEY(world_epoch,nonce),UNIQUE(world_epoch,source_ref),UNIQUE(world_epoch,commit_id));
CREATE TRIGGER fixture_committed_game_event_no_update BEFORE UPDATE ON fixture_committed_game_event
 BEGIN SELECT RAISE(ABORT,'fixture sealed event'); END;
CREATE TRIGGER fixture_committed_game_event_no_delete BEFORE DELETE ON fixture_committed_game_event
 BEGIN SELECT RAISE(ABORT,'fixture sealed event'); END;
`;

// Standalone sandbox producer onto the existing 71a/61c fixture ledger. A
// separate internal game owner first commits a completed event in the sealed
// source; this code has no ingest/approval endpoint and its only input is a
// nonce. Observation, animation and swim certification are not source events.
export function initializeIsolatedWaterEffectIssuer({db,enabled=false,owner,active}={}){
 const {uid,cid,generation,worldEpoch,scope:boundScope,session}=active??{};
 const closed=()=>({issue:()=>failure('authority-unavailable')});
 if(!db||enabled!==true||!owner||typeof owner!=='object'||used.has(db)||
    ![uid,cid,worldEpoch,session].every(key)||!scope(boundScope)||!count(generation,1))return closed();
 used.add(db);
 try{db.exec(sourceDDL)}catch{return closed()}
 return {issue(caller,nonce){
  if(caller!==owner||!id(nonce))return failure('authority-unavailable');
  let opened=false;
  const finish=answer=>{db.exec('ROLLBACK');opened=false;return answer};
  try{
   db.exec('BEGIN IMMEDIATE');opened=true;
   const actor=db.prepare('SELECT cid,generation,world_epoch,scope,revision,snapshot FROM fixture_vital_actor WHERE uid=?').get(uid);
   if(actor?.cid!==cid||actor.generation!==generation||actor.world_epoch!==worldEpoch||actor.scope!==boundScope||
      db.prepare('SELECT fixture_pinned_water_session() session').get().session!==session)
    return finish(failure('changed-role'));
   const life=JSON.parse(actor.snapshot);
   if(life.cid!==cid||life.generation!==generation||life.health===0||life.deceased===true||
      life.lifeStatus==='deceased'||life.incident?.stage==='dead'||life.suspended)return finish(failure('changed-role'));
   const e=db.prepare('SELECT * FROM fixture_committed_game_event WHERE world_epoch=? AND nonce=?').get(worldEpoch,nonce);
   if(!e||e.uid!==uid||e.cid!==cid||e.generation!==generation||e.scope!==boundScope||e.opaque_session!==session||
      e.stage!=='committed'||e.authority_kind!=='isolated-game-scene-owner-v1'||
      e.event_class!=='fictional-water-effect-completed-v1'||e.coverage!=='continuous-complete-deep')
    return finish(failure('no-approved-completion'));
   if(![e.source_ref,e.commit_id].every(id)||!key(e.topology)||
      ![e.qualification_rev,e.actor_revision,e.frame_revision,e.blocker_revision].every(x=>count(x,1))||
      ![e.clock_revision,e.world_ms,e.motion_from,e.motion_at].every(x=>count(x))||e.motion_at<=e.motion_from)
    return finish(failure('invalid-committed-evidence'));
   const q=db.prepare('SELECT * FROM fixture_water_qualification WHERE uid=?').get(uid);
   if(q?.cid!==cid||q.generation!==generation||q.world_epoch!==worldEpoch||q.scope!==boundScope||
     q.opaque_session!==session||q.topology!==e.topology||q.revision!==e.qualification_rev||q.status!=='current')
    return finish(failure('changed-qualification'));
   const done=db.prepare('SELECT source_ref FROM fixture_water_completed WHERE world_epoch=? AND nonce=?').get(worldEpoch,nonce);
   const witnessed=db.prepare('SELECT source_ref,commit_id FROM fixture_lake_effect_witness WHERE world_epoch=? AND nonce=?').get(worldEpoch,nonce);
   if(done||witnessed)return finish(done?.source_ref===e.source_ref&&witnessed?.source_ref===e.source_ref&&
    witnessed?.commit_id===e.commit_id?{ok:true,replay:true}:failure('conflicting-completion'));
   let clock;
   try{
    const row=db.prepare('SELECT packet FROM fixture_vital_clock WHERE world_epoch=?').get(worldEpoch);
    clock=admittedWorldClock(JSON.parse(row?.packet??'null'),{dual:true});
   }catch{return finish(failure('stale-dual-clock'))}
   if(actor.revision!==e.actor_revision||clock.rate!==1.5||clock.paused||clock.protocol!==dualPhaseV1||
     clock.revision!==e.clock_revision||clock.worldMs!==e.world_ms||clock.motionMs!==e.motion_at)
    return finish(failure('stale-dual-clock'));
   db.prepare('INSERT INTO fixture_water_completed VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    worldEpoch,nonce,e.source_ref,uid,cid,generation,boundScope,session,e.topology,e.qualification_rev,
    e.actor_revision,e.clock_revision,e.world_ms,e.motion_from,e.motion_at,'isolated-completed-water-effect-v1','committed',1);
   db.prepare('INSERT INTO fixture_lake_effect_witness VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    worldEpoch,nonce,e.source_ref,uid,cid,generation,boundScope,session,e.topology,e.qualification_rev,
    e.actor_revision,e.commit_id,'isolated-water-effect-witness-v1','committed',dualPhaseV1,1,1.5,e.clock_revision,
    e.world_ms,e.motion_from,e.motion_at,e.frame_revision,e.blocker_revision,1,1);
   db.exec('COMMIT');opened=false;
   return {ok:true,replay:false};
  }catch{
   if(opened)try{db.exec('ROLLBACK')}catch{}
   return failure('fixture-issuance-failed');
  }
 }};
}
