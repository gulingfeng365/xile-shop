import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';

const id=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const natural=v=>Number.isSafeInteger(v)&&v>=0;
const actorOk=a=>id(a?.uid)&&id(a.cid)&&natural(a.generation)&&a.generation>0&&id(a.worldEpoch);
const same=(p,a)=>actorOk(p)&&p.uid===a.uid&&p.cid===a.cid&&p.generation===a.generation&&p.worldEpoch===a.worldEpoch;
const activeEpoch="(SELECT CASE WHEN command='initial-national-world' THEN request_id||':'||world_ms END FROM society_receipts WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)";
const current="w.singleton=1 AND w.version>0 AND json_extract(w.body,'$.format')=2 AND role.kind='people' AND role.entity_id=?1 AND role.revision<=w.version AND json_extract(role.body,'$.cid')=?2 AND json_type(role.body,'$.generation')='integer' AND json_extract(role.body,'$.generation')=?3 AND "+activeEpoch+"=?4";

// No request body is accepted. The private adapter reads the movement owner's
// newest committed frame by authenticated actor. Do not wire a presence feed
// or local client coordinates into readLatestCommittedFootFrame.
export function makeApricot6PrivateFootCursor({readLatestCommittedFootFrame,topologyVersion,enabled=false}={}){
 return async function update(db,actor,worldClock){
  if(enabled!==true||!id(topologyVersion)||!actorOk(actor)||!db?.prepare||
     typeof readLatestCommittedFootFrame!=='function')return {ok:false,code:'motion-source-disabled'};
  let clock;
  try{clock=admittedWorldClock(worldClock,{dual:true})}catch{return {ok:false,code:'clock-unavailable'}}
  if(clock.protocol!==dualPhaseV1)return {ok:false,code:'clock-unavailable'};
  const f=await readLatestCommittedFootFrame(actor);
  if(!same(f,actor)||f.source!=='authoritative-world63-motion'||
     f.topologyVersion!==topologyVersion||f.clockRevision!==clock.revision||
     !natural(f.frameRevision)||!natural(f.motionMs)||!natural(f.worldMs)||
     f.motionMs>clock.motionMs||f.worldMs>clock.worldMs||clock.motionMs-f.motionMs>500)
   return {ok:false,code:'stale-or-untrusted-frame'};
  const a=[actor.uid,actor.cid,actor.generation,actor.worldEpoch];
  // Keep a tombstone revision in the private cursor. Deleting the row would
  // let a slower response recreate proof after the player left foot travel.
  const onFoot=f.room==='street'&&f.locomotion==='foot';
  if(onFoot&&(clock.paused||!Number.isSafeInteger(f.x)||!Number.isSafeInteger(f.y)||f.x<0||f.y<0))
   return {ok:false,code:'not-a-live-street-foot-frame'};
  const x=onFoot?f.x:-1,y=onFoot?f.y:-1;
  const now=await db.prepare(`INSERT INTO world63_apricot6_boarding_feet
   (uid,cid,generation,world_epoch,topology_version,proof_id,foot_revision,clock_revision,world_ms,motion_ms,room,locomotion,x,y)
   SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,'street','foot',?11,?12
   FROM society_world w JOIN society_entities role ON role.entity_id=?1 WHERE ${current}
   ON CONFLICT(uid) DO UPDATE SET
     cid=excluded.cid,generation=excluded.generation,world_epoch=excluded.world_epoch,
     topology_version=excluded.topology_version,proof_id=excluded.proof_id,foot_revision=excluded.foot_revision,
     clock_revision=excluded.clock_revision,world_ms=excluded.world_ms,motion_ms=excluded.motion_ms,
     room=excluded.room,locomotion=excluded.locomotion,x=excluded.x,y=excluded.y
   WHERE world63_apricot6_boarding_feet.cid<>excluded.cid
      OR world63_apricot6_boarding_feet.generation<>excluded.generation
      OR world63_apricot6_boarding_feet.world_epoch<>excluded.world_epoch
      OR (world63_apricot6_boarding_feet.topology_version=excluded.topology_version
          AND world63_apricot6_boarding_feet.foot_revision<excluded.foot_revision
          AND world63_apricot6_boarding_feet.motion_ms<=excluded.motion_ms
          AND world63_apricot6_boarding_feet.world_ms<=excluded.world_ms)
   RETURNING proof_id,foot_revision`).bind(...a,topologyVersion,crypto.randomUUID(),f.frameRevision,
     f.clockRevision,f.worldMs,f.motionMs,x,y).first();
  return now?(onFoot?{ok:true,state:'current',proof:now.proof_id,frameRevision:now.foot_revision}:{ok:true,state:'retired',frameRevision:now.foot_revision}):
    {ok:true,state:'unchanged'};
 };
}
