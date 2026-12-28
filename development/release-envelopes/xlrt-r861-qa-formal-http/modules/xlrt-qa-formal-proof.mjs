// Dedicated formal-modal proof reader. This deliberately does NOT read
// society_presence: old ordinary HTTP/browser coordinates are not formal
// location authority and can remain at a different point while the existing
// protected modal performs its true server-owned movement. Only the exact
// existing QA role/scope wrapper may construct this reader.
import {label,positive,natural} from './xlrt-observed-protocol.mjs';
const cookie='__Host-xile_session=',age=2000,hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),id=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const sessionSQL=`SELECT s.user_id uid,s.expires_at expiry FROM sessions s JOIN users u ON u.id=s.user_id
 WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>?`;
export const qaFormalProofSQL=`SELECT h.cid,h.generation,h.seq revision,h.last_request receiptId,h.real_ms headReal,h.x,h.y,h.world_version headWorldVersion,h.world_ms headWorldMs,
 r.real_ms receiptReal,r.x receiptX,r.y receiptY,r.expected_seq expectedSeq,r.payload_hash payloadHash,
 h.epoch_id epochId,h.epoch_at epochAt,h.topology_hash topologyHash,w.version worldVersion,json_extract(w.body,'$.now') processedMs,s.expires_at expiry
 FROM sessions s JOIN users u ON u.id=s.user_id
 JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 JOIN world63_formal_motion_heads h ON h.subject_kind='player' AND h.subject_key=u.id
 JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request
 CROSS JOIN society_world w
 WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>? AND w.singleton=1 AND json_extract(w.body,'$.format')=2
 AND h.epoch_id=? AND h.epoch_at=? AND h.topology_hash=?
 AND json_extract(e.body,'$.cid')=h.cid AND json_extract(e.body,'$.generation')=h.generation
 AND COALESCE(json_extract(e.body,'$.deceased'),0)=0 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased'
 AND COALESCE(json_extract(e.body,'$.suspended'),0)=0 AND COALESCE(json_extract(e.body,'$.incident.stage'),'') NOT IN ('dead','driving','intercept')
 AND COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN ('custody','criminalHold','sentence')
 AND json_extract(e.body,'$.tram') IS NULL AND json_extract(e.body,'$.railJourney') IS NULL
 AND r.cid=h.cid AND r.generation=h.generation AND r.topology_hash=h.topology_hash AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y
 AND r.world_version=h.world_version AND r.world_ms=h.world_ms AND r.real_ms=h.real_ms`;
const hfields=['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'];
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),sameFence=(a,b)=>a===undefined&&b===undefined||same(a,b,hfields);
const contextKeys=['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'];
const observerKeys=['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','topologyHash','room','receiptRevision','receiptId'];
const matches=(q,o)=>q&&o&&q.clockRunning===true&&o.source==='server-owned-motion-receipt'&&same(q,o,observerKeys.slice(0,7))&&sameFence(q.staticMotionFence,o.staticMotionFence)&&o.room==='street'&&Array.isArray(o.position)&&o.position.length===2&&o.position.every(Number.isSafeInteger)&&positive(o.receiptRevision)&&id(o.receiptId);
export function createQAFormalProofReader({authorize,hash,readContext,readObserver,privateAlias,wall=Date.now}={}){
 if([authorize,hash,readContext,readObserver,privateAlias,wall].some(f=>typeof f!=='function'))throw Error('actual QA formal owner required');
 const fixed=(request,env)=>{
  if(env?.WORLD63_REALTIME_OBSERVED_READ!=='owner-reviewed-observed-qa-v1'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env.WORLD63_REALTIME_ACTIVE!=='owner-approved-realtime-v1'||env.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1'||!env.XILE_DB?.prepare)return false;
  const u=new URL(request.url),origin=env.WORLD63_REALTIME_ORIGIN;
  return typeof origin==='string'&&u.protocol==='https:'&&u.origin===origin&&request.headers.get('Origin')===origin&&!['cross-site','same-site'].includes(request.headers.get('Sec-Fetch-Site'));
 };
 async function session(request,env){
  try{
   if(!fixed(request,env))return null;
   const raw=request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(cookie))?.slice(cookie.length);
   if(!raw||raw.length>2048)return null;
   const uid=await authorize(request,env);if(!id(uid))return null;
   const tokenHash=await hash(raw);if(!hex(tokenHash))return null;
   const r=await env.XILE_DB.prepare(sessionSQL).bind(tokenHash,uid,new Date(wall()).toISOString()).first(),until=Date.parse(r?.expiry);
   if(r?.uid!==uid||!natural(until)||until<=wall())return null;
   const actorKey=await hash(JSON.stringify(['xlrt-owner-actor-v1',uid])),sessionKey=await hash(JSON.stringify(['xlrt-owner-session-v1',uid,tokenHash]));
   if(!hex(actorKey)||!hex(sessionKey))return null;
   return {uid,tokenHash,actorKey,sessionKey,until}
  }catch{return null}
 }
 async function read(request,env){
  try{
   const a=await session(request,env);if(!a)return null;
   const q=await readContext(env,a.uid),o=q?await readObserver(env,a.uid,q):null;
   if(!matches(q,o)||q.uid!==a.uid||!id(q.actorCid)||!positive(q.actorGeneration)||!hex(q.topologyHash)||!natural(q.epochAt)||!natural(q.nowMs))return null;
   const row=()=>env.XILE_DB.prepare(qaFormalProofSQL).bind(a.tokenHash,a.uid,new Date(wall()).toISOString(),q.epochId,q.epochAt,q.topologyHash).first();
   const r=await row();
   if(!r||r.cid!==q.actorCid||r.generation!==q.actorGeneration||r.revision!==o.receiptRevision||r.receiptId!==o.receiptId||
     !same(r,q,['worldVersion','processedMs','epochId','epochAt','topologyHash'])||r.x!==o.position[0]||r.y!==o.position[1]||
     !hex(r.payloadHash)||!natural(r.headReal)||r.headReal!==r.receiptReal||r.headReal>wall()||wall()-r.headReal>=age||!positive(r.headWorldVersion)||r.headWorldVersion>q.worldVersion||!natural(r.headWorldMs)||r.headWorldMs>q.worldMs)return null;
   const q2=await readContext(env,a.uid),o2=q2?await readObserver(env,a.uid,q2):null,b=await session(request,env),r2=await row();
   if(!q2||!same(q,q2,contextKeys)||q2.clockRunning!==true||!sameFence(q.staticMotionFence,q2.staticMotionFence)||q2.nowMs<q.nowMs||q2.worldMs<q.worldMs||!matches(q2,o2)||!same(o,o2,observerKeys)||!sameFence(o.staticMotionFence,o2.staticMotionFence)||o.position[0]!==o2.position[0]||o.position[1]!==o2.position[1]||!same(a,b,['uid','sessionKey','actorKey','until'])||JSON.stringify(r)!==JSON.stringify(r2))return null;
   const epoch=await hash(JSON.stringify(['xlrt-world-topology-v1',q.epochId,q.epochAt,q.topologyHash,q.topologyRevision,q.staticMotionFence??null])),roleKey=await hash(JSON.stringify(['xlrt-owner-role-v1',a.actorKey,q.actorCid,q.actorGeneration,epoch]));
   const alias=await privateAlias(q.epochId,q.epochAt,q.actorCid,q.actorGeneration),expires=Math.min(a.until,r.headReal+age);
   if(!hex(epoch)||!hex(roleKey)||!label(alias)||expires<=wall())return null;
   return {actorKey:a.actorKey,sessionKey:a.sessionKey,roleKey,world:'world63',epoch,life:q.actorGeneration,alias,version:o.receiptRevision,x:r.x,y:r.y,room:'street',expires,active:true,allowed:true,vehicle:false};
  }catch{return null}
 }
 async function revokeProof(request,env){const a=await session(request,env);return a?{actorKey:a.actorKey,sessionKey:a.sessionKey}:null}
 return {read,revokeProof}
}
