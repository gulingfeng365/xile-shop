// Independent joined positive owner proof reader candidate. Not an authority
// to move or skip original authorization. Exact live map owner injected;
// joined row replaces duplicate reads of the same immutable receipt only.
import {label,positive} from './protocol.mjs';
const cookie='__Host-xile_session=',age=2000,N=n=>Number.isSafeInteger(n)&&n>=0,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),S=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
const keys=['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'];
const fence=['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'];
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]);
const sameFence=(a,b)=>a===undefined&&b===undefined||same(a,b,fence);
const contextSame=(a,b)=>same(a,b,keys)&&a.clockRunning===true&&b.clockRunning===true&&sameFence(a.staticMotionFence,b.staticMotionFence)&&b.nowMs>=a.nowMs&&b.worldMs>=a.worldMs;
const rowSame=(a,b)=>!!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k]);
const sessionSQL="SELECT s.user_id uid,s.expires_at expiry FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>?";
export const joinedPositiveOwnerSQL=`SELECT p.alias,p.seen,p.x visualX,p.y visualY,h.cid,h.generation,h.seq revision,h.last_request receiptId,h.real_ms headReal,h.x,h.y,h.world_version headVersion,h.world_ms headWorldMs,
 r.real_ms receiptReal,r.x receiptX,r.y receiptY,r.expected_seq expectedSeq,r.payload_hash receiptHash,r.kind receiptKind,h.epoch_id epochId,h.epoch_at epochAt,h.topology_hash topologyHash,
 w.version worldVersion,json_extract(w.body,'$.now') processedMs,s.expires_at expiry
 FROM sessions s JOIN users u ON u.id=s.user_id JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 JOIN society_presence p ON p.actor=u.id AND p.room='street' AND p.vehicle=0
 JOIN world63_formal_motion_heads h ON h.subject_kind='player' AND h.subject_key=u.id
 JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request
 CROSS JOIN society_world w WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>? AND w.singleton=1 AND json_extract(w.body,'$.format')=2
 AND h.epoch_id=? AND h.epoch_at=? AND h.topology_hash=?
 AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=h.cid AND json_type(e.body,'$.generation')='integer' AND json_extract(e.body,'$.generation')=h.generation
 AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased'
 AND COALESCE(json_extract(e.body,'$.suspended'),0)=0 AND COALESCE(json_extract(e.body,'$.incident.stage'),'') NOT IN('dead','driving','intercept')
 AND COALESCE(json_extract(e.body,'$.armory.case.stage'),'') NOT IN('custody','criminalHold','sentence') AND COALESCE(json_extract(e.body,'$.tram'),0)=0 AND COALESCE(json_extract(e.body,'$.railJourney'),0)=0
 AND (r.cid,r.generation,r.topology_hash,r.expected_seq+1,r.x,r.y,r.real_ms,r.world_ms,r.world_version)=(h.cid,h.generation,h.topology_hash,h.seq,h.x,h.y,h.real_ms,h.world_ms,h.world_version)
 AND p.x=h.x AND p.y=h.y`;
function proper(q,uid){return q?.uid===uid&&q.clockRunning===true&&S(q.actorCid)&&positive(q.actorGeneration)&&S(q.epochId)&&N(q.epochAt)&&positive(q.worldVersion)&&N(q.nowMs)&&N(q.worldMs)&&N(q.processedMs)&&q.worldMs>=q.processedMs&&H(q.topologyHash)&&q.map?.at}
export function createJoinedOwnerProofReader({authorize,hash,readContext,legalPoint,wall=Date.now}={}){
 if([authorize,hash,readContext,legalPoint,wall].some(f=>typeof f!=='function'))throw Error('original owner required');
 const fixed=(r,e)=>{const u=new URL(r.url);return e?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&e.SOCIETY==='enabled'&&e.WORLD63_REALTIME_ACTIVE==='owner-approved-realtime-v1'&&e.XILE_DB?.prepare&&u.protocol==='https:'&&u.origin===e.WORLD63_REALTIME_ORIGIN&&r.headers.get('Origin')===u.origin&&!['cross-site','same-site'].includes(r.headers.get('Sec-Fetch-Site'))};
 async function auth(r,e){
  if(!fixed(r,e))return null;const token=r.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(cookie))?.slice(cookie.length);if(!token||token.length>2048)return null;
  const uid=await authorize(r,e);if(!S(uid))return null;const tokenHash=await hash(token);if(!H(tokenHash))return null;
  return {uid,tokenHash,actorKey:await hash(JSON.stringify(['xlrt-owner-actor-v1',uid])),sessionKey:await hash(JSON.stringify(['xlrt-owner-session-v1',uid,tokenHash]))}
 }
 const row=(e,a,q)=>e.XILE_DB.prepare(joinedPositiveOwnerSQL).bind(a.tokenHash,a.uid,new Date(wall()).toISOString(),q.epochId,q.epochAt,q.topologyHash).first();
 function valid(r,q){const now=wall(),until=Date.parse(r?.expiry);return r&&label(r.alias)&&positive(r.revision)&&S(r.receiptId)&&r.cid===q.actorCid&&r.generation===q.actorGeneration&&r.epochId===q.epochId&&r.epochAt===q.epochAt&&r.topologyHash===q.topologyHash&&r.worldVersion===q.worldVersion&&r.processedMs===q.processedMs&&N(r.headVersion)&&r.headVersion<=q.worldVersion&&N(r.headWorldMs)&&r.headWorldMs<=q.worldMs&&Number.isSafeInteger(r.x)&&Number.isSafeInteger(r.y)&&r.visualX===r.x&&r.visualY===r.y&&N(r.headReal)&&r.receiptReal===r.headReal&&now>=r.headReal&&now-r.headReal<age&&N(r.seen)&&now>=r.seen&&now-r.seen<=7000&&H(r.receiptHash)&&['approved-test-anchor','verified-arrival-anchor','walk','hold'].includes(r.receiptKind)&&N(until)&&until>now&&legalPoint(q,[r.x,r.y])===true}
 async function read(r,e){
  try{const a=await auth(r,e);if(!a||!H(a.actorKey)||!H(a.sessionKey))return null;const q=await readContext(e,a.uid);if(!proper(q,a.uid))return null;const before=await row(e,a,q);if(!valid(before,q))return null;
   const q2=await readContext(e,a.uid),a2=await auth(r,e);if(!proper(q2,a.uid)||!contextSame(q,q2)||!same(a,a2,['uid','tokenHash','actorKey','sessionKey']))return null;
   const after=await row(e,a2,q2);if(!rowSame(before,after)||!valid(after,q2))return null;
   const expires=Math.min(Date.parse(after.expiry),after.receiptReal+age),epoch=await hash(JSON.stringify(['xlrt-world-topology-v1',q.epochId,q.epochAt,q.topologyHash,q.topologyRevision,q.staticMotionFence??null])),roleKey=await hash(JSON.stringify(['xlrt-owner-role-v1',a.actorKey,q.actorCid,q.actorGeneration,epoch]));
   if(expires<=wall()||!H(epoch)||!H(roleKey))return null;return {actorKey:a.actorKey,sessionKey:a.sessionKey,roleKey,world:'world63',epoch,life:q.actorGeneration,alias:after.alias,version:after.revision,x:after.x,y:after.y,room:'street',expires,active:true,allowed:true,vehicle:false};
  }catch{return null}
 }
 async function revokeProof(r,e){try{const a=await auth(r,e);if(!a)return null;const s=await e.XILE_DB.prepare(sessionSQL).bind(a.tokenHash,a.uid,new Date(wall()).toISOString()).first();return s?.uid===a.uid&&Date.parse(s.expiry)>wall()?{actorKey:a.actorKey,sessionKey:a.sessionKey}:null}catch{return null}}
 return {read,revokeProof}
}
