// XL-RT-01 private grant bridge. Reads only original authenticated, formal
// motion owner receipts. Ordinary presence supplies a matching alias/veto,
// never a position authority; when any proof is absent HTTP remains primary.
import {regionKey,validGrant} from './access.mjs';
import {label,positive,PATH} from './protocol.mjs';
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const ownCookie='__Host-xile_session=';
const mode='owner-approved-realtime-v1';
const maxAge=2000;
const hfields=['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'];
const sameFence=(a,b)=>a===undefined&&b===undefined||!!a&&!!b&&hfields.every(k=>a[k]===b[k]);
const sameContext=(a,b)=>!!a&&!!b&&a.clockRunning===true&&b.clockRunning===true&&['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','topologyRevision'].every(k=>a[k]===b[k])&&sameFence(a.staticMotionFence,b.staticMotionFence)&&b.nowMs>=a.nowMs&&b.worldMs>=a.worldMs;
const sameObs=(a,b)=>!!a&&!!b&&['uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','topologyHash','room','receiptRevision','receiptId'].every(k=>a[k]===b[k])&&sameFence(a.staticMotionFence,b.staticMotionFence)&&a.position?.[0]===b.position?.[0]&&a.position?.[1]===b.position?.[1];
const matches=(q,o)=>!!q&&!!o&&q.clockRunning===true&&o.source==='server-owned-motion-receipt'&&o.uid===q.uid&&o.actorCid===q.actorCid&&o.actorGeneration===q.actorGeneration&&o.epochId===q.epochId&&o.epochAt===q.epochAt&&o.worldVersion===q.worldVersion&&o.topologyHash===q.topologyHash&&sameFence(q.staticMotionFence,o.staticMotionFence)&&o.room==='street'&&Array.isArray(o.position)&&o.position.length===2&&o.position.every(Number.isSafeInteger)&&positive(o.receiptRevision)&&id(o.receiptId);
const sessionSQL=`SELECT s.user_id uid,s.expires_at expiry FROM sessions s JOIN users u ON u.id=s.user_id
 WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>?`;
export const pairedProofSQL=`SELECT p.alias,p.room,p.x AS visualX,p.y AS visualY,p.vehicle,p.seen,
 h.cid,h.generation,h.seq revision,h.last_request receiptId,h.real_ms headReal,h.x,h.y,
 r.real_ms receiptReal,r.x receiptX,r.y receiptY,r.expected_seq expectedSeq,
 h.epoch_id epochId,h.epoch_at epochAt,h.topology_hash topologyHash,
 w.version worldVersion,json_extract(w.body,'$.now') processedMs,s.expires_at expiry
 FROM sessions s JOIN users u ON u.id=s.user_id
 JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 JOIN society_presence p ON p.actor=u.id
 JOIN world63_formal_motion_heads h ON h.subject_kind='player' AND h.subject_key=u.id
 JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at
  AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request
 CROSS JOIN society_world w
 WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>? AND w.singleton=1 AND json_extract(w.body,'$.format')=2
 AND h.epoch_id=? AND h.epoch_at=? AND h.topology_hash=?
 AND json_extract(e.body,'$.cid')=h.cid AND json_extract(e.body,'$.generation')=h.generation
 AND r.cid=h.cid AND r.generation=h.generation AND r.topology_hash=h.topology_hash
 AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y`;
const sameRow=(a,b)=>!!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k]);
export function createOwnerProofReader({authorize,hash,readContext,readObserver,wall=Date.now}){
 if([authorize,hash,readContext,readObserver,wall].some(f=>typeof f!=='function'))throw Error('actual owner functions required');
 const fixed=(request,env)=>{
  if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env.WORLD63_REALTIME_ACTIVE!==mode||!env.XILE_DB?.prepare)return false;
  const u=new URL(request.url),origin=env.WORLD63_REALTIME_ORIGIN;
  return typeof origin==='string'&&u.protocol==='https:'&&u.origin===origin&&request.headers.get('Origin')===origin&&!['cross-site','same-site'].includes(request.headers.get('Sec-Fetch-Site'));
 };
 async function session(request,env){
  try{
   if(!fixed(request,env))return null;
   const token=request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(ownCookie))?.slice(ownCookie.length);
   if(!token||token.length>2048)return null;
   const uid=await authorize(request,env);
   if(!id(uid))return null;
   const tokenHash=await hash(token);
   if(!hex(tokenHash))return null;
   const row=await env.XILE_DB.prepare(sessionSQL).bind(tokenHash,uid,new Date(wall()).toISOString()).first();
   const until=Date.parse(row?.expiry);
   if(row?.uid!==uid||!natural(until)||until<=wall())return null;
   const actorKey=await hash(JSON.stringify(['xlrt-owner-actor-v1',uid]));
   const sessionKey=await hash(JSON.stringify(['xlrt-owner-session-v1',uid,tokenHash]));
   if(!hex(actorKey)||!hex(sessionKey))return null;
   // These are internal only; raw cookie/token/hash never sent to Area.
   return {uid,tokenHash,actorKey,sessionKey,until}
  }catch{return null}
 }
 async function read(request,env){
  try{
   const a=await session(request,env);if(!a)return null;
   const q=await readContext(env,a.uid),o=q?await readObserver(env,a.uid,q):null;
   if(!matches(q,o)||!id(q.actorCid)||!positive(q.actorGeneration)||!hex(q.topologyHash)||!natural(q.epochAt)||!natural(q.nowMs))return null;
   const row=()=>env.XILE_DB.prepare(pairedProofSQL).bind(a.tokenHash,a.uid,new Date(wall()).toISOString(),q.epochId,q.epochAt,q.topologyHash).first();
   const before=await row();
   if(!before||!label(before.alias)||before.cid!==q.actorCid||before.generation!==q.actorGeneration||
     before.revision!==o.receiptRevision||before.receiptId!==o.receiptId||before.worldVersion!==q.worldVersion||before.processedMs!==q.processedMs||
     before.epochId!==q.epochId||before.epochAt!==q.epochAt||before.topologyHash!==q.topologyHash||
     before.room!=='street'||before.vehicle!==0||before.x!==o.position[0]||before.y!==o.position[1]||
     before.visualX!==before.x||before.visualY!==before.y||!natural(before.seen)||wall()-before.seen>7000||wall()<before.seen||
     !natural(before.headReal)||!natural(before.receiptReal)||before.headReal!==before.receiptReal||wall()<before.receiptReal||wall()-before.receiptReal>=maxAge)return null;
   // Recheck actual context and exact observer receipt, then both session
   // ownership and joined DB frame, without introducing a motion write.
   const q2=await readContext(env,a.uid),o2=q2?await readObserver(env,a.uid,q2):null;
   const a2=await session(request,env),after=await row();
   if(!sameContext(q,q2)||!matches(q2,o2)||!sameObs(o,o2)||!a2||a2.uid!==a.uid||a2.sessionKey!==a.sessionKey||a2.until!==a.until||!sameRow(before,after))return null;
   const expires=Math.min(a.until,before.receiptReal+maxAge);
   if(expires<=wall())return null;
   const epoch=await hash(JSON.stringify(['xlrt-world-topology-v1',q.epochId,q.epochAt,q.topologyHash,q.topologyRevision,q.staticMotionFence??null]));
   const roleKey=await hash(JSON.stringify(['xlrt-owner-role-v1',a.actorKey,q.actorCid,q.actorGeneration,epoch]));
   if(!hex(epoch)||!hex(roleKey)||expires<=wall())return null;
   return {actorKey:a.actorKey,sessionKey:a.sessionKey,roleKey,world:'world63',epoch,life:q.actorGeneration,alias:before.alias,version:o.receiptRevision,x:o.position[0],y:o.position[1],room:'street',expires,active:true,allowed:true,vehicle:false};
  }catch{return null}
 }
 async function revokeProof(request,env){
  const a=await session(request,env);return a?{actorKey:a.actorKey,sessionKey:a.sessionKey}:null;
 }
 return {read,revokeProof}
}
// Directory per opaque actorKey. storage.transaction is the actual serialized
// private owner primitive. Never use a process-local map for production.
// Area transport must publish the grant to its synchronous current() fence,
// and revoke prior/failing leases before further delivery. Missing transport
// never alters original HTTP ownership or claims that an Area is available.
export function ownerLeaseDirectory(storage,{bounds,actorKey,wall=Date.now,makeHandle=()=>crypto.randomUUID()}){
 if(typeof storage?.transaction!=='function'||!bounds||!hex(actorKey))throw Error('private lease storage required');
 const validProof=p=>!!p&&p.actorKey===actorKey&&hex(p.actorKey)&&hex(p.sessionKey)&&hex(p.roleKey)&&hex(p.epoch)&&p.world==='world63'&&p.room==='street'&&p.vehicle===false&&positive(p.version)&&p.expires<=wall()+maxAge&&validGrant({...p,owner:1,handle:'probe'},bounds,wall());
 const wire=(p,owner,handle)=>({world:p.world,epoch:p.epoch,owner,alias:p.alias,life:p.life,handle,expires:p.expires,version:p.version,x:p.x,y:p.y,room:p.room,active:true,allowed:true,vehicle:false});
 const key='lease-v1';
 async function claim(p){
  if(!validProof(p))return null;
  const handle=makeHandle();if(!label(handle))return null;
  return storage.transaction(async tx=>{
   const state=await tx.get(key)??{actorKey,owner:0,lease:null};
   if(state.actorKey!==actorKey||!natural(state.owner)||state.owner>=Number.MAX_SAFE_INTEGER||!validProof(p))return null;
   const prior=state.lease;
   if(prior?.roleKey===p.roleKey&&(prior.grant.version>p.version||prior.grant.version===p.version&&(prior.grant.x!==p.x||prior.grant.y!==p.y||prior.grant.alias!==p.alias)))return null;
   const owner=state.owner+1,grant=wire(p,owner,handle),lease={actorKey:p.actorKey,sessionKey:p.sessionKey,roleKey:p.roleKey,grant,key:regionKey(grant,bounds)};
   // One current actor lease; prior handle only returned privately to revoke.
   await tx.put(key,{actorKey,owner,lease});return {lease,prior};
  });
 }
 async function refresh(p){
  if(!validProof(p))return null;
  return storage.transaction(async tx=>{
   const state=await tx.get(key),old=state?.lease;
   if(!old||state.actorKey!==actorKey||old.actorKey!==p.actorKey||old.sessionKey!==p.sessionKey||old.roleKey!==p.roleKey||old.grant.expires<=wall()||old.grant.alias!==p.alias||!validProof(p))return null;
   if(p.version<=old.grant.version){return {keep:true,unchanged:p.version===old.grant.version&&p.x===old.grant.x&&p.y===old.grant.y}}
   const grant=wire(p,state.owner,old.grant.handle),k=regionKey(grant,bounds);
   // Formal movement/handoff still belongs to its owner. This reports only a
   // proven post-commit cell change, requiring old observation revocation
   // before a new authenticated connection; no formal position mutation.
   if(k!==old.key)return {transfer:true,prior:old};
   const lease={...old,grant};await tx.put(key,{actorKey,owner:state.owner,lease});return {lease,prior:old};
  });
 }
 async function revoke(proof,handle=null,version=null){
  if(proof?.actorKey!==actorKey||!hex(proof?.sessionKey))return null;
  return storage.transaction(async tx=>{
   const state=await tx.get(key),old=state?.lease;
   if(!old||state.actorKey!==actorKey||old.actorKey!==proof.actorKey||old.sessionKey!==proof.sessionKey||handle!==null&&old.grant.handle!==handle||version!==null&&old.grant.version!==version)return null;
   await tx.put(key,{actorKey,owner:state.owner,lease:null});return old;
  });
 }
 async function current(lease){
  if(!lease||lease.actorKey!==actorKey)return false;
  return storage.transaction(async tx=>{const state=await tx.get(key),old=state?.lease;return !!old&&old.actorKey===actorKey&&old.sessionKey===lease.sessionKey&&old.roleKey===lease.roleKey&&old.grant.handle===lease.grant.handle&&old.grant.version===lease.grant.version&&old.grant.expires>wall()});
 }
 async function live(proof){
  if(proof?.actorKey!==actorKey||!hex(proof?.sessionKey))return false;
  return storage.transaction(async tx=>{const state=await tx.get(key),old=state?.lease;return !!old&&old.actorKey===actorKey&&old.sessionKey===proof.sessionKey&&old.grant.expires>wall()});
 }
 return {claim,refresh,revoke,current,live}
}
export function createOwnerGrantBridge({reader,directory,transport,wall=Date.now,afterConfirm=null,afterOpen=null,committedAuthority=null}){
 if(!reader?.read||!reader?.revokeProof||typeof directory!=='function'||['open','confirm','revoke'].some(k=>typeof transport?.[k]!=='function'))throw Error('private owner and Area transport required');
 const status=(code)=>new Response(null,{status:code,headers:{'Cache-Control':'private, no-store'}});
 async function discard(dir,proof,lease=null,forceKnown=false){
  const retired=await dir.revoke(proof,lease?.grant.handle??null,lease?.grant.version??null);
  const target=retired??(forceKnown?lease:null);
  if(target)try{await transport.revoke(target.key,target.grant.handle)}catch{/* short owner expiry remains fail-closed */}
 }
 async function open(request,env,defer=null){
  const url=new URL(request.url);
  if(url.pathname!==PATH||url.search||url.hash||request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return status(403);
  const p=await reader.read(request,env);
  if(!p)return status(403);
  const dir=directory(p.actorKey),result=await dir.claim(p);
  if(!result)return status(409);
  try{
   // Revocation first; do not start another scope when old handle may remain.
   if(result.prior){const revoked=await transport.revoke(result.prior.key,result.prior.grant.handle);if(revoked?.status!==204)throw Error('prior revoke')}
   if(result.lease.grant.expires<=wall()||!await dir.current(result.lease))throw Error('expired');
   const reply=await transport.open(result.lease.key,result.lease.grant);
   if(reply?.status!==101||!await dir.current(result.lease)){await discard(dir,p,result.lease,true);return status(503)}
   if(typeof defer==='function'&&typeof afterOpen==='function'){try{defer(Promise.resolve().then(()=>afterOpen(request,env,p,result.lease)).catch(()=>false))}catch{}}
   return reply;
  }catch{await discard(dir,p,result.lease,true);return status(503)}
 }
 async function refresh(request,env){
  const session=await reader.revokeProof(request,env);if(!session)return false;
  const dir=directory(session.actorKey);
  // No current same-session lease: never pay the formal map/context read
  // for a normal HTTP-only player, even when the opt-in bridge is enabled.
  if(typeof dir.live!=='function'||!await dir.live(session))return false;
  const p=await reader.read(request,env);
  if(!p||p.actorKey!==session.actorKey||p.sessionKey!==session.sessionKey){await discard(dir,session);return false}
  const result=await dir.refresh(p);
  // Expired, moved region or changed life: normal HTTP continues; no
  // manufacture of an arrived region. New owner-verified connection needed.
  if(!result){await discard(dir,session);return false}
  if(result.keep)return result.unchanged===true;
  if(result.transfer===true){const old=result.prior;try{if(typeof transport.transferClose==='function'&&await dir.current(old)){const response=await transport.transferClose(old.key,old.grant.handle);if(response?.status===204){await dir.revoke(p,old.grant.handle,old.grant.version);return true}}}catch{}await discard(dir,p,old);return false}
  try{
   if(!await dir.current(result.lease))return false;
   const reply=await transport.confirm(result.lease.key,result.lease.grant);
   if(reply?.status===204){if(typeof afterConfirm==='function'){try{await afterConfirm(request,env,p,result.lease)}catch{/* independent read-only observation cannot fail original movement */}}return true}
  }catch{}
  await discard(dir,p,result.lease);return false
 }
 // Private owner event path. No public route. The same Directory refresh
 // atomically checks previous live lease, exact actor/session/role/generation.
 // Only actual new post-CAS events incur this path; HTTP-only fallback stays.
 async function refreshCommitted(request,env,event,cap){
  if(!committedAuthority||cap!==committedAuthority||typeof reader.readCommitted!=='function')return false;
  const p=await reader.readCommitted(request,env,event,cap);
  if(!p){const scope=await reader.revokeProof(request,env);if(scope)await discard(directory(scope.actorKey),scope);return false}
  const dir=directory(p.actorKey),result=await dir.refresh(p);if(!result){return false}
  if(result.keep)return result.unchanged===true;
  if(result.transfer===true){const old=result.prior;try{if(typeof transport.transferClose==='function'&&await dir.current(old)){const response=await transport.transferClose(old.key,old.grant.handle);if(response?.status===204){await dir.revoke(p,old.grant.handle,old.grant.version);return true}}}catch{}await discard(dir,p,old);return false}
  try{if(!await dir.current(result.lease))return false;const reply=await transport.confirm(result.lease.key,result.lease.grant);if(reply?.status===204){if(typeof afterConfirm==='function'){try{await afterConfirm(request,env,p,result.lease)}catch{}}return true}}catch{}
  await discard(dir,p,result.lease);return false
 }
 async function revoke(request,env){
  const p=await reader.revokeProof(request,env);if(!p)return false;
  await discard(directory(p.actorKey),p);return true
 }
 return {open,refresh,revoke,refreshCommitted}
}
