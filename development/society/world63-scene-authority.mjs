import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority,checkAuthority} from './authority-read.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';

const fail=code=>Object.freeze({ok:false,code});
const validId=value=>typeof value==='string'&&value.length>0&&value.length<=128&&!/\s/.test(value);

// Never mix a newer actor, firm or initialization receipt into an older head.
// Keep the formal admission predicate (all 63 cities, 12 sectors each),
// but fetch only the requested actor, immutable epoch and head in one D1
// statement. Do not materialize every person or NPC for each physical frame.
const headSQL=`WITH RECURSIVE scene_head AS MATERIALIZED (
 SELECT version,body,json_extract(body,'$.format') AS format,
  json_extract(body,'$.now') AS processed
 FROM society_world WHERE singleton=1
), scene_slots(n) AS (SELECT 0 UNION ALL SELECT n+1 FROM scene_slots WHERE n<755), scene_epoch AS (
 SELECT request_id,command,world_ms,version FROM society_receipts
 WHERE actor='' AND delta=0 AND (
  (request_id='national-initial-world.formal.v1' AND version=1) OR
  (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
), scene_actor AS MATERIALIZED (
 SELECT CASE WHEN h.format=2 THEN
  (SELECT body FROM society_entities WHERE kind='people' AND entity_id=?
    AND revision BETWEEN 0 AND h.version)
 ELSE (SELECT value FROM json_each(h.body,'$.people') WHERE key=? AND type='object') END AS person
 FROM scene_head h
)
SELECT h.version,h.processed,e.request_id AS epoch_id,e.command AS epoch_command,
 e.world_ms AS epoch_at,e.version AS epoch_version,
 CASE WHEN h.format=2 THEN (
  SELECT count(*) FROM scene_slots s CROSS JOIN society_entities f
   ON f.kind='firms' AND f.entity_id=CAST(s.n AS TEXT)
  WHERE f.revision BETWEEN 0 AND h.version
   AND json_type(f.body,'$.city') IN ('integer','real')
   AND json_type(f.body,'$.sector') IN ('integer','real')
   AND json_extract(f.body,'$.city')=s.n/12
   AND json_extract(f.body,'$.sector')=s.n%12
 ) ELSE CASE WHEN json_type(h.body,'$.firms')='array' THEN (
  SELECT count(*) FROM json_each(h.body,'$.firms') f
  WHERE f.key BETWEEN 0 AND 755 AND f.type='object'
   AND json_type(f.value,'$.city') IN ('integer','real')
   AND json_type(f.value,'$.sector') IN ('integer','real')
   AND json_extract(f.value,'$.city')=CAST(f.key AS INTEGER)/12
   AND json_extract(f.value,'$.sector')=CAST(f.key AS INTEGER)%12
 ) ELSE 0 END END AS firm_count,
 json_type(a.person) AS person_type,
 json_type(a.person,'$.cid') AS cid_type,json_extract(a.person,'$.cid') AS cid,
 json_type(a.person,'$.generation') AS generation_type,
 json_extract(a.person,'$.generation') AS generation,
 json_type(a.person,'$.deceased') AS deceased_type,
 json_extract(a.person,'$.lifeStatus') AS life_status,
 json_extract(a.person,'$.incident.stage') AS incident_stage
FROM scene_head h CROSS JOIN scene_actor a LEFT JOIN scene_epoch e ON 1=1`;

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const sameHead=(a,b)=>a&&b&&Object.keys(a).every(k=>Object.is(a[k],b[k]))&&
 Object.keys(a).length===Object.keys(b).length;
const epochOf=head=>head?.epoch_command==='initial-national-world'&&
 validId(head.epoch_id)&&natural(head.epoch_at)&&head.epoch_at<=head.processed&&head.epoch_version<=head.version;
const readHead=(db,uid)=>db.prepare(headSQL).bind(uid,uid).first();

export async function readWorld63SceneAuthority(request,env){
 let uid;
 try{uid=await authorizeWorld63(request,env)}catch{return fail('identity-unavailable')}
 if(typeof uid!=='string')return fail(uid?.status===401?'sign-in-required':'identity-unavailable');
 let head,first;
 try{
  first=await readAuthority(env,uid);
  if(!first.ok)return fail(first.code);
  const permission=checkAuthority(first);
  if(!permission.ok)return fail(permission.code);
  if(!natural(first.clock.revision))return fail('clock-revision-required');
  head=await readHead(env.XILE_DB,uid);
  if(!head)return fail('state-changed');
  if(!epochOf(head))return fail('epoch-required');
  const current=await authorizeWorld63(request,env);
  if(current!==uid)return fail('session-changed');
  const last=await readAuthority(env,uid);
  if(!last.ok)return fail(last.code);
  if(last.clock.paused||last.clock.revision!==first.clock.revision||
     last.clock.protocol!==first.clock.protocol||last.clock.rate!==first.clock.rate||
     last.clock.worldMs<first.clock.worldMs||last.clock.motionMs<first.clock.motionMs)
   return fail('clock-changed');
  // Re-read just the same authority fields after the external clock check:
  // fail even if an actor record changes without an accompanying head revision.
  const finalHead=await readHead(env.XILE_DB,uid);
  if(await authorizeWorld63(request,env)!==uid)return fail('session-changed');
  if(!sameHead(head,finalHead)||last.world.version!==head.version||
     last.world.processedMs!==head.processed||first.world.version!==head.version||
     first.world.processedMs!==head.processed)return fail('state-changed');
 }catch{return fail('state-unavailable')}
 if(head.firm_count!==63*12)return fail('state-invalid');
 if(head.person_type!=='object')return fail('character-required');
 const generation=head.generation??1;
 if(head.cid_type!=='text'||!validId(head.cid)||
    ![null,'null','integer','real'].includes(head.generation_type)||
    !Number.isSafeInteger(generation)||generation<1)return fail('character-unbound');
 if(head.deceased_type==='true'||head.life_status==='deceased'||head.incident_stage==='dead')
  return fail('character-unavailable');
 return Object.freeze({ok:true,actor:Object.freeze({uid,cid:head.cid,generation}),
  epoch:Object.freeze({id:head.epoch_id,at:head.epoch_at}),
  clock:Object.freeze({worldMs:first.clock.worldMs,revision:first.clock.revision,rate:first.clock.rate,paused:false,
   ...(first.clock.protocol===dualPhaseV1?{protocol:dualPhaseV1,motionMs:first.clock.motionMs}:{})}),
  expectedVersion:first.world.version});
}

// Private boundary. Neither this result nor a browser position can issue a
// seat, move a parked car or establish a collision. Keep the record on server.
export async function readSceneFrame(request,env,previous=null){
 const frame=await readWorld63SceneAuthority(request,env);
 if(!frame.ok)return frame;
 if(frame.clock.protocol!==dualPhaseV1)return fail('motion-clock-required');
 if(previous){
  const {actor:a,epoch:e,clock:c}=previous;
  if(previous.ok!==true||a?.uid!==frame.actor.uid||a.cid!==frame.actor.cid||
     a.generation!==frame.actor.generation||e?.id!==frame.epoch.id||e.at!==frame.epoch.at)
   return fail('scene-changed');
  if(c?.protocol!==dualPhaseV1||c.revision!==frame.clock.revision||c.rate!==frame.clock.rate||
     !(frame.expectedVersion>=previous.expectedVersion)||!(frame.clock.worldMs>=c.worldMs)||
     !(frame.clock.motionMs>c.motionMs))return fail('scene-discontinuity')
 }
 return frame
}
