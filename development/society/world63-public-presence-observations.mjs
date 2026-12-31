// Public player presence is authenticated VISUAL telemetry. Existing
// society_presence has client room/x/y + wall-clock seen, but no authoritatively
// accepted foot receipt, epoch, CID, generation or world-clock revision.
// Never feed these positions into collision, seat, drowning or legal writes.
import {readClock} from './worker.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {width,height,offset} from '../../site/city2d-region.js';
import {national,across,deep,north} from '../../site/city2d-grid.js';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const freshMs=5000,maxRows=128;
function validKey(k){
 return k&&id(k.epoch)&&nat(k.revision)&&nat(k.worldVersion)&&k.worldVersion>0&&nat(k.motionMs)&&nat(k.worldMs)
}
function validBounds(b){
 return b&&['left','top','right','bottom'].every(k=>Number.isSafeInteger(b[k]))&&
  b.left>=0&&b.right<width*across&&b.top>=-north*height&&b.bottom<deep*height-offset&&
  b.left<=b.right&&b.top<=b.bottom&&b.right-b.left<=10*width&&b.bottom-b.top<=10*height
}
async function current(env,k){
 const c=await readClock(env),dt=c.motionMs-k.motionMs;
 if(c.protocol!==dualPhaseV1||c.paused||c.revision!==k.revision||dt<0||dt>250||
   Math.abs(c.worldMs-k.worldMs-dt*c.rate)>c.rate+1)return null;
 const epoch=await readWorld63Epoch(env.XILE_DB);
 if(!epoch||epoch.request_id+':'+epoch.world_ms!==k.epoch||epoch.world_ms>k.worldMs)return null;
 return {rate:c.rate,epochAt:epoch.world_ms,worldMs:c.worldMs,motionMs:c.motionMs}
}
// Query only exact reviewed region bounds, normalized head, eligible current
// lives and fresh samples. Inputs are not public query parameters. Presence
// from any life after generation 1 is omitted entirely, since old/new life
// ownership cannot be distinguished with this existing schema. Generation
// 1 rows are STILL unbound; a recycled first-generation CID is not proof.
// The live-session test is only account eligibility, not evidence the same
// cookie wrote the previous position. No UID/alias/raw profile leaves SQL.
const sql=`WITH head AS MATERIALIZED (
 SELECT version,json_extract(body,'$.now') AS processed FROM society_world
 WHERE singleton=1 AND version=?1 AND json_extract(body,'$.format')=2
 AND json_type(body,'$.now')='integer'
), epoch AS (
 SELECT command,request_id||':'||world_ms AS id,world_ms AS at FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
 OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
), obs AS MATERIALIZED (
 SELECT p.x,p.y,p.seen FROM head h CROSS JOIN epoch e
 JOIN society_presence p ON p.room='street' AND p.vehicle=0 AND p.seen>?4 AND p.seen<=?5
  AND p.x BETWEEN ?6 AND ?7 AND p.y BETWEEN ?8 AND ?9
 JOIN users u ON u.id=p.actor
 JOIN society_entities person ON person.kind='people' AND person.entity_id=u.id AND person.revision<=h.version
 JOIN society_outfits o ON o.actor=p.actor
 WHERE e.command='initial-national-world' AND e.id=?2 AND h.processed<=?3 AND e.at<=h.processed
 AND json_type(person.body,'$.cid')='text' AND length(json_extract(person.body,'$.cid')) BETWEEN 1 AND 128
 AND COALESCE(json_type(person.body,'$.generation'),'null') IN ('null','integer','real')
 AND COALESCE(json_extract(person.body,'$.generation'),1)=1
 AND COALESCE(json_type(person.body,'$.deceased'),'null')<>'true'
 AND COALESCE(json_extract(person.body,'$.lifeStatus'),'')<>'deceased'
 AND COALESCE(json_extract(person.body,'$.incident.stage'),'')<>'dead'
 AND COALESCE(json_extract(person.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND COALESCE(json_type(person.body,'$.ride'),'null')='null'
 AND COALESCE(json_type(person.body,'$.railJourney'),'null')='null'
 AND COALESCE(json_type(person.body,'$.metro2Journey'),'null')='null'
 AND COALESCE(json_type(person.body,'$.busRide'),'null')='null'
 AND COALESCE(json_type(person.body,'$.tram'),'null')='null'
 AND COALESCE(json_type(person.body,'$.serverDrive'),'null')='null'
 AND COALESCE(json_type(person.body,'$.coastRide'),'null')='null'
 AND json_type(o.detail,'$.onlineSince')='integer'
 AND json_extract(o.detail,'$.onlineSince') BETWEEN e.at AND ?3
 AND EXISTS(SELECT 1 FROM sessions s WHERE s.user_id=u.id AND s.expires_at>?10)
 ORDER BY p.x,p.y,p.seen LIMIT 129
)
SELECT h.version,h.processed,e.id AS epoch_id,obs.x,obs.y,obs.seen
 FROM head h CROSS JOIN epoch e LEFT JOIN obs ON 1=1
 WHERE e.command='initial-national-world' AND e.id=?2 AND h.processed<=?3 AND e.at<=h.processed`;

function follows(first,next){
 return !!next&&next.rate===first.rate&&next.epochAt===first.epochAt&&
  next.motionMs>=first.motionMs&&next.worldMs>=first.worldMs;
}

export async function readPublicPresenceObservations(env,request,region){
 try{
  if(!national||env?.WORLD63_PUBLIC_PRESENCE_OBSERVATIONS!=='read-only-diagnostic-v1'||
   env.SOCIETY!=='enabled'||env.WORLD63_DUAL_PHASE!=='cutover-v1')return null;
  // Copy only scalar query inputs before yielding. Reusing the caller's
  // mutable view across reads could relabel earlier samples with a later key.
  const {epoch,revision,worldVersion,motionMs,worldMs}=request;
  const {left,right,top,bottom}=region;
  const key={epoch,revision,worldVersion,motionMs,worldMs};
  const bounds={left,right,top,bottom};
  if(!validKey(key)||!validBounds(bounds))return null;
  const first=await current(env,key);if(!first)return null;
  const readAt=Date.now();
  if(!nat(readAt))return null;
  // Keep the observation window fixed, but check session expiry at each read.
  const query=at=>env.XILE_DB.prepare(sql).bind(worldVersion,epoch,worldMs,readAt-freshMs,readAt,
   left,right,top,bottom,new Date(at).toISOString()).all();
  const rows=(await query(readAt)).results;
  if(!Array.isArray(rows)||!rows.length||rows.length>maxRows)return null;
  const middle=await current(env,key);
  if(!follows(first,middle))return null;
  const recheckAt=Date.now();
  if(!nat(recheckAt)||recheckAt<readAt)return null;
  // Compare only anonymous observations. Equal coordinates and seen times
  // cannot establish that the same character produced both observations.
  const again=(await query(recheckAt)).results;
  if(JSON.stringify(again)!==JSON.stringify(rows))return null;
  if(!follows(middle,await current(env,key)))return null;
  const finalHead=await env.XILE_DB.prepare("SELECT version,json_extract(body,'$.now') AS processed FROM society_world WHERE singleton=1 AND version=?").bind(worldVersion).first();
  if(finalHead?.version!==worldVersion||!nat(finalHead.processed)||finalHead.processed!==rows[0].processed)return null;
  const now=Date.now(),observations=[];
  if(!nat(now)||now<recheckAt)return null;
  for(const r of rows){
   if(r.epoch_id!==key.epoch||r.version!==key.worldVersion||r.processed!==finalHead.processed)return null;
   if(r.x===null&&r.y===null&&r.seen===null)continue;
   if(!Number.isSafeInteger(r.x)||!Number.isSafeInteger(r.y)||!nat(r.seen)||r.seen>readAt||r.seen>now||
    r.x<bounds.left||r.x>bounds.right||r.y<bounds.top||r.y>bounds.bottom)return null;
   if(now-r.seen>=freshMs)continue;
   observations.push({x:r.x,y:r.y,observedAt:r.seen,authority:'client-heartbeat-only'})
  }
  return {partition:'public-player-presence-observations-v1',currentKey:key,
   // Do not emit an empty authoritative vector: unknown is NOT no bodies.
   coverage:{pedestrians:false},complete:false,pedestrians:null,observations,
   reason:'missing-server-owned-public-foot-cursor-and-life-frame'};
 }catch{return null}
}
