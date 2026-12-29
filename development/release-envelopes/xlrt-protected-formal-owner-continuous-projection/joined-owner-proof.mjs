// Independent joined positive owner proof reader candidate. Not an authority
// to move or skip original authorization. Exact live map owner injected;
// joined row replaces duplicate reads of the same immutable receipt only.
import {label,positive} from './protocol.mjs';
import {formalCurrentOrPriorVisualSQL,pairedVisualRow} from './formal-prior-visual-pair.mjs';
import {readProtectedFormalOwnerScope,protectedFormalEpochInput} from './protected-formal-owner-scope.mjs';
const cookie='__Host-xile_session=',age=2000,N=n=>Number.isSafeInteger(n)&&n>=0,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),S=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
const keys=['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'];
const fence=['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'];
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]);
const sameFence=(a,b)=>a===undefined&&b===undefined||same(a,b,fence);
const contextSame=(a,b)=>same(a,b,keys)&&a.clockRunning===true&&b.clockRunning===true&&sameFence(a.staticMotionFence,b.staticMotionFence)&&b.nowMs>=a.nowMs&&b.worldMs>=a.worldMs;
const rowSame=(a,b)=>!!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k]);
const sessionSQL="SELECT s.user_id uid,s.expires_at expiry FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>?";
export const committedOwnerEventAuthority=Symbol('private-original-motion-commit-v1');
export const joinedPositiveOwnerSQL=`SELECT p.alias,p.seen,p.x visualX,p.y visualY,h.cid,h.generation,h.seq revision,h.last_request receiptId,h.real_ms headReal,h.x,h.y,h.world_version headVersion,h.world_ms headWorldMs,
 r.real_ms receiptReal,r.x receiptX,r.y receiptY,r.x0 receiptFromX,r.y0 receiptFromY,r.source_receipt receiptSource,r.expected_seq expectedSeq,r.payload_hash receiptHash,r.kind receiptKind,h.epoch_id epochId,h.epoch_at epochAt,h.topology_hash topologyHash,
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
 AND json_extract(e.body,'$.ride') IS NULL AND json_extract(e.body,'$.metro2Journey') IS NULL AND json_extract(e.body,'$.highwayJourney') IS NULL AND json_extract(e.body,'$.busRide') IS NULL AND json_extract(e.body,'$.coastRide') IS NULL AND json_extract(e.body,'$.serverDrive') IS NULL AND json_extract(e.body,'$.flight') IS NULL AND COALESCE(json_extract(e.body,'$.caravan.vehicleParking.status'),'')<>'driving'
 AND (r.cid,r.generation,r.topology_hash,r.expected_seq+1,r.x,r.y,r.real_ms,r.world_ms,r.world_version)=(h.cid,h.generation,h.topology_hash,h.seq,h.x,h.y,h.real_ms,h.world_ms,h.world_version)
 AND ${formalCurrentOrPriorVisualSQL}`;
function proper(q,uid){return q?.uid===uid&&q.clockRunning===true&&S(q.actorCid)&&positive(q.actorGeneration)&&S(q.epochId)&&N(q.epochAt)&&positive(q.worldVersion)&&N(q.nowMs)&&N(q.worldMs)&&N(q.processedMs)&&q.worldMs>=q.processedMs&&H(q.topologyHash)&&q.map?.at}
export function createJoinedOwnerProofReader({authorize,hash,readContext,legalPoint,staticContextFence=null,wall=Date.now}={}){
 if([authorize,hash,readContext,legalPoint,wall].some(f=>typeof f!=='function'))throw Error('original owner required');
 const fixed=(r,e)=>{const u=new URL(r.url);return e?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&e.SOCIETY==='enabled'&&e.WORLD63_REALTIME_ACTIVE==='owner-approved-realtime-v1'&&e.XILE_DB?.prepare&&u.protocol==='https:'&&u.origin===e.WORLD63_REALTIME_ORIGIN&&r.headers.get('Origin')===u.origin&&!['cross-site','same-site'].includes(r.headers.get('Sec-Fetch-Site'))};
 async function auth(r,e){
  if(!fixed(r,e))return null;const token=r.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(cookie))?.slice(cookie.length);if(!token||token.length>2048)return null;
  const uid=await authorize(r,e);if(!S(uid))return null;const tokenHash=await hash(token);if(!H(tokenHash))return null;
  return {uid,tokenHash,actorKey:await hash(JSON.stringify(['xlrt-owner-actor-v1',uid])),sessionKey:await hash(JSON.stringify(['xlrt-owner-session-v1',uid,tokenHash]))}
 }
 const row=(e,a,q,scope,geometry=null)=>{let sql=scope.ownerProjection===true?joinedPositiveOwnerSQL.replace(formalCurrentOrPriorVisualSQL,'1=1'):joinedPositiveOwnerSQL,args=[a.tokenHash,a.uid,new Date(wall()).toISOString(),q.epochId,q.epochAt,q.topologyHash];if(q.source==='formal-motion-context-v2'){const z=q.staticMotionFence;if(!z||z.phase!=='active'||z.epochId!==q.epochId||z.epochAt!==q.epochAt||z.topologyHash!==q.topologyHash||!positive(z.revision)||!H(z.releaseProof)||!H(z.staticMapRevision))return Promise.resolve(null);sql+=" AND EXISTS(SELECT 1 FROM world63_formal_motion_static_revision_v1 a WHERE a.epoch_id=h.epoch_id AND a.epoch_at=h.epoch_at AND a.revision=? AND a.topology_hash=h.topology_hash AND a.static_map_revision=? AND a.release_proof=? AND a.revision=(SELECT MAX(b.revision) FROM world63_formal_motion_static_revision_v1 b WHERE b.epoch_id=a.epoch_id AND b.epoch_at=a.epoch_at))";args.push(z.revision,z.staticMapRevision,z.releaseProof)}if(geometry){if(typeof geometry.sql!=='string'||!Array.isArray(geometry.bind))return Promise.resolve(null);sql+=' AND ('+geometry.sql+')';args.push(...geometry.bind)}return e.XILE_DB.prepare(sql).bind(...args).first()};
 function valid(r,q,scope){const now=wall(),until=Date.parse(r?.expiry);return r&&label(r.alias)&&positive(r.revision)&&S(r.receiptId)&&r.cid===q.actorCid&&r.generation===q.actorGeneration&&r.epochId===q.epochId&&r.epochAt===q.epochAt&&r.topologyHash===q.topologyHash&&r.worldVersion===q.worldVersion&&r.processedMs===q.processedMs&&N(r.headVersion)&&r.headVersion<=q.worldVersion&&N(r.headWorldMs)&&r.headWorldMs<=q.worldMs&&Number.isSafeInteger(r.x)&&Number.isSafeInteger(r.y)&&(scope.ownerProjection===true||pairedVisualRow(r))&&N(r.headReal)&&r.receiptReal===r.headReal&&now>=r.headReal&&now-r.headReal<age&&N(r.seen)&&r.seen>0&&now>=r.seen&&(scope.ownerProjection===true||now-r.seen<=7000)&&H(r.receiptHash)&&['approved-test-anchor','verified-arrival-anchor','walk','hold'].includes(r.receiptKind)&&N(until)&&until>now&&legalPoint(q,[r.x,r.y])===true&&(scope.ownerProjection===true||r.visualX===r.x&&r.visualY===r.y||legalPoint(q,[r.receiptFromX,r.receiptFromY])===true)}
 async function read(r,e){
  try{const a=await auth(r,e);if(!a||!H(a.actorKey)||!H(a.sessionKey))return null;const q=await readContext(e,a.uid);if(!proper(q,a.uid))return null;const scope=readProtectedFormalOwnerScope(e,q,wall);if(scope.kind==='denied')return null;
   // Protected current V2 only. Original readContext itself checks exact
   // map twice. Its own staticContextFence is appended to the final atomic
   // authenticated session/role/receipt/world join, so no geometry race
   // is accepted while eliminating repeated identical owner context reads.
   if(scope.kind==='protected'&&typeof staticContextFence==='function'){
    const fence=staticContextFence(q);if(!fence||typeof fence.sql!=='string'||!Array.isArray(fence.bind))return null;
    const after=await row(e,a,q,scope,fence);if(!valid(after,q,scope)||JSON.stringify(scope)!==JSON.stringify(readProtectedFormalOwnerScope(e,q,wall)))return null;
    const expires=Math.min(Date.parse(after.expiry),after.receiptReal+age,scope.expiresRealMs),epoch=await hash(JSON.stringify(protectedFormalEpochInput(q,scope))),roleKey=await hash(JSON.stringify(['xlrt-owner-role-v1',a.actorKey,q.actorCid,q.actorGeneration,epoch]));
    if(expires<=wall()||!H(epoch)||!H(roleKey))return null;return {actorKey:a.actorKey,sessionKey:a.sessionKey,roleKey,world:'world63',epoch,life:q.actorGeneration,alias:after.alias,version:after.revision,x:after.x,y:after.y,room:'street',expires,active:true,allowed:true,vehicle:false};
   }
   const before=await row(e,a,q,scope);if(!valid(before,q,scope))return null;
   const q2=await readContext(e,a.uid),a2=await auth(r,e);if(!proper(q2,a.uid)||!contextSame(q,q2)||!same(a,a2,['uid','tokenHash','actorKey','sessionKey']))return null;
   const scope2=readProtectedFormalOwnerScope(e,q2,wall);if(JSON.stringify(scope)!==JSON.stringify(scope2))return null;const after=await row(e,a2,q2,scope2);if(!rowSame(before,after)||!valid(after,q2,scope2))return null;
   const expires=Math.min(Date.parse(after.expiry),after.receiptReal+age,scope.expiresRealMs??Infinity),epoch=await hash(JSON.stringify(protectedFormalEpochInput(q,scope))),roleKey=await hash(JSON.stringify(['xlrt-owner-role-v1',a.actorKey,q.actorCid,q.actorGeneration,epoch]));
   if(expires<=wall()||!H(epoch)||!H(roleKey))return null;return {actorKey:a.actorKey,sessionKey:a.sessionKey,roleKey,world:'world63',epoch,life:q.actorGeneration,alias:after.alias,version:after.revision,x:after.x,y:after.y,room:'street',expires,active:true,allowed:true,vehicle:false};
  }catch{return null}
 }
 // Trusted original motion commit only; never accept an event from HTTP JSON.
 // Hashes and exact current context are computed before a final atomic D1
 // receipt/session/role/presence join; the original owner has already applied
 // the authorized CAS. Original read() stays the cold/fallback path.
 async function readCommitted(r,e,event,cap){
  if(cap!==committedOwnerEventAuthority||!event||event.source!=='original-owner-post-commit-v1'||event.replayed!==false||!S(event.uid)||!S(event.cid)||!positive(event.generation)||!S(event.receiptId)||!positive(event.revision)||!N(event.realMs)||!Number.isSafeInteger(event.x)||!Number.isSafeInteger(event.y))return null;
  try{const a=await auth(r,e);if(!a||a.uid!==event.uid||!H(a.actorKey)||!H(a.sessionKey))return null;const q=await readContext(e,a.uid);if(!proper(q,a.uid)||q.actorCid!==event.cid||q.actorGeneration!==event.generation||q.epochId!==event.epochId||q.epochAt!==event.epochAt||q.topologyHash!==event.topologyHash||q.worldVersion!==event.worldVersion||q.worldMs<event.worldMs)return null;
   const scope=readProtectedFormalOwnerScope(e,q,wall);if(scope.kind==='denied')return null;const epoch=await hash(JSON.stringify(protectedFormalEpochInput(q,scope))),roleKey=await hash(JSON.stringify(['xlrt-owner-role-v1',a.actorKey,q.actorCid,q.actorGeneration,epoch]));if(!H(epoch)||!H(roleKey))return null;
   // Final joined proof is the current immutable receipt, not the event's
   // asserted pose. Only exact current original source is accepted.
   const exactGeometry=scope.kind==='protected'&&typeof staticContextFence==='function'?staticContextFence(q):null;if(scope.kind==='protected'&&typeof staticContextFence==='function'&&!exactGeometry)return null;const last=await row(e,a,q,scope,exactGeometry);if(!valid(last,q,scope)||last.receiptId!==event.receiptId||last.revision!==event.revision||last.receiptReal!==event.realMs||last.receiptX!==event.x||last.receiptY!==event.y||last.headWorldMs!==event.worldMs||last.headVersion!==event.worldVersion)return null;
   const expires=Math.min(Date.parse(last.expiry),last.receiptReal+age,scope.expiresRealMs??Infinity);if(expires<=wall())return null;
   return {actorKey:a.actorKey,sessionKey:a.sessionKey,roleKey,world:'world63',epoch,life:q.actorGeneration,alias:last.alias,version:last.revision,x:last.x,y:last.y,room:'street',expires,active:true,allowed:true,vehicle:false};
  }catch{return null}
 }
 async function revokeProof(r,e){try{const a=await auth(r,e);if(!a)return null;const s=await e.XILE_DB.prepare(sessionSQL).bind(a.tokenHash,a.uid,new Date(wall()).toISOString()).first();return s?.uid===a.uid&&Date.parse(s.expiry)>wall()?{actorKey:a.actorKey,sessionKey:a.sessionKey}:null}catch{return null}}
 return {read,revokeProof,readCommitted}
}
