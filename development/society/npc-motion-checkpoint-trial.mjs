// Local SQLite transaction model only. Never imported by the official Worker.
export const schema = `CREATE TABLE IF NOT EXISTS npc_motion_checkpoint_trial (
 actor_key TEXT NOT NULL,
 cid TEXT NOT NULL,
 generation INTEGER NOT NULL,
 epoch_id TEXT NOT NULL,
 epoch_at INTEGER NOT NULL,
 checkpoint_version INTEGER NOT NULL,
 event_id TEXT NOT NULL,
 motion_ms INTEGER NOT NULL,
 observation TEXT NOT NULL,
 PRIMARY KEY (actor_key,cid,generation,epoch_id,epoch_at)
)`;
const key = v => typeof v === 'string' && v.length > 0 && v.length <= 160;
const tick = v => Number.isSafeInteger(v) && v >= 0;
const point = v => Number.isFinite(v);
const fail = reason => ({ok:false,reason});
const identity = v => v && key(v.actorKey) && key(v.cid) && tick(v.generation) &&
 key(v.epochId) && tick(v.epochAt);
const fields = ['actorKey','cid','generation','epochId','epochAt'];
const sameIdentity = (a,b) => fields.every(f => a[f] === b[f]);
const versionFields = ['worldVersion','clockRevision','terrainRevision'];
const args = a => fields.map(f => a[f]);
const select = 'SELECT * FROM npc_motion_checkpoint_trial WHERE actor_key=? AND cid=? AND generation=? AND epoch_id=? AND epoch_at=?';

// readAuthority and readServerObservation are synchronous readers fixed by the caller
// at construction, using the same locked database snapshot. They are not request input.
// Without an actual server producer or a verified stable CID binding, don't wire this.
export function motionCheckpointTrial(db,{readAuthority,readServerObservation}={}){
 return {record(eventId){
  if(!key(eventId) || typeof readAuthority !== 'function' || typeof readServerObservation !== 'function')
   return fail('source-unavailable');
  db.exec('BEGIN IMMEDIATE');
  try{
   const result = recordLocked(eventId);
   db.exec(result.ok ? 'COMMIT' : 'ROLLBACK');
   return result;
  } catch(err){
   db.exec('ROLLBACK');
   throw err;
  }
 }};
 function recordLocked(eventId){
  const p = readServerObservation(db,eventId);
  if(!p || p.eventId !== eventId || !identity(p) || !tick(p.expectedCheckpointVersion) ||
     !tick(p.motionMs) || !point(p.x) || !point(p.y) || !key(p.routeId) || p.layer !== 'street')
   return fail('observation-unavailable');
  const a = readAuthority(db,p.actorKey);
  if(!identity(a) || a.retired !== false || a.paused !== false || !sameIdentity(a,p))
   return fail('authority-unavailable');
  const old = db.prepare(select).get(...args(a));
  const body = JSON.stringify({routeId:p.routeId,layer:'street',x:p.x,y:p.y,motionMs:p.motionMs,
   ...Object.fromEntries(versionFields.map(f=>[f,p[f]]))});
  if(old?.event_id === eventId){
   return old.observation === body ? {ok:true,changed:false,version:old.checkpoint_version} : fail('event-conflict');
  }
  if(!versionFields.every(f=>tick(a[f]) && a[f] === p[f]) ||
     !tick(a.motionMs) || p.motionMs > a.motionMs ||
     (old && p.motionMs <= old.motion_ms))
   return fail('stale-observation');
  if((old?.checkpoint_version ?? 0) !== p.expectedCheckpointVersion)
   return fail('checkpoint-conflict');
  const next = p.expectedCheckpointVersion+1;
  if(!tick(next))return fail('checkpoint-overflow');
  if(!old)db.prepare('INSERT INTO npc_motion_checkpoint_trial VALUES(?,?,?,?,?,?,?,?,?)')
   .run(...args(a),next,eventId,p.motionMs,body);
  else if(db.prepare('UPDATE npc_motion_checkpoint_trial SET checkpoint_version=?,event_id=?,motion_ms=?,observation=? WHERE actor_key=? AND cid=? AND generation=? AND epoch_id=? AND epoch_at=? AND checkpoint_version=?')
    .run(next,eventId,p.motionMs,body,...args(a),old.checkpoint_version).changes !== 1)
   return fail('checkpoint-conflict');
  return {ok:true,changed:true,version:next};
 }
}
