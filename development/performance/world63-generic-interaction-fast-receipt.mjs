// Source-only ordinary-interaction fast receipt + authoritative refresh fence.
// NO entry/router changes. The existing canonical action/CAS/auth/nonce remains
// sole writer. Real lifetime authority is mandatory; R643 lacks a unique durable
// incarnation marker, so this module must remain unconnected in production.
import {buildActionFence,FENCE_SCHEMA} from './world63-action-fence-contract.mjs';
export const genericInteractionFastReceiptAuthority=Symbol('internal generic interaction receipt authority');
export const FAST_RECEIPT_SCHEMA='world63-introduce-fast-receipt-v1';
const N=n=>Number.isSafeInteger(n)&&n>=0,P=n=>N(n)&&n>0,K=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]),roleKeys=['actor','cid','generation','epoch'],scopeKeys=['visualReturnScope','generation','lifetimeScope'],boundary=x=>K(x?.actor)&&K(x.cid)&&P(x.generation)&&K(x.epoch)&&P(x.version)&&N(x.processedMs)&&N(x.actorRevision)&&x.actorRevision<=x.version;
const exactKeys=(x,keys)=>!!x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
// The actual existing society action "introduce" (ordinary greeting/linking
// friends) is the only candidate. No arbitrary door interaction, money, assets,
// jobs, travel, movement, equipment, permission, timers or world event action.
export function isGenericFastInteraction(command){
 return exactKeys(command,['type','resident','request'])&&command.type==='introduce'&&N(command.resident)&&command.resident<25000000&&uuid(command.request)
}
const openingSQL=`WITH epoch AS (
 SELECT request_id opening_id,world_ms opening_ms FROM society_receipts
 WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1)
 SELECT w.version,json_extract(w.body,'$.now') processed_ms,p.revision actor_revision,p.entity_id actor,
 json_extract(p.body,'$.cid') cid,json_extract(p.body,'$.generation') generation,epoch.opening_id,epoch.opening_ms
 FROM society_world w CROSS JOIN epoch JOIN society_entities p ON p.kind='people' AND p.entity_id=?1
 WHERE w.singleton=1 AND w.version=?2 AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?3
 AND p.revision<=w.version AND json_type(p.body,'$.cid')='text' AND json_type(p.body,'$.generation')='integer' AND json_extract(p.body,'$.generation')>0
 AND coalesce(json_extract(p.body,'$.deceased'),0)<>1 AND coalesce(json_extract(p.body,'$.lifeStatus'),'')<>'deceased' AND coalesce(json_extract(p.body,'$.incident.stage'),'')<>'dead'`;
const receiptSQL=openingSQL.replace('epoch.opening_id,epoch.opening_ms','epoch.opening_id,epoch.opening_ms,r.version receipt_version,r.delta receipt_delta').replace(' WHERE w.singleton=1',' JOIN society_receipts r ON r.actor=p.entity_id AND r.request_id=?4 AND r.command=?5 AND r.version=?6 AND r.delta=0\n WHERE w.singleton=1');
const validRow=(r,p)=>r&&same({actor:r.actor,cid:r.cid,generation:r.generation,version:r.version,processedMs:r.processed_ms,actorRevision:r.actor_revision},p,['actor','cid','generation','version','processedMs','actorRevision'])&&N(r.opening_ms)&&K(r.opening_id);
const response=(code,extra={})=>({ok:false,code,...extra,authorizesWrite:false,fullSnapshotRequired:true});
/**
 * Trusted callbacks only: authorizeScope checks current authenticated UID,
 * same actor CID/gen, current permission and ordinary formal non-paused world,
 * without writing. verifyDurableLifetime verifies a unique, persistent,
 * never-reused incarnation independent of the static opening marker. It must
 * be supplied by the actual initialization/reset owner; no client/env flag
 * can turn a receipt timestamp into unique lifecycle proof.
 */
export function createGenericInteractionReceiptHost({authorizeScope,verifyDurableLifetime,legacyVisualScope}={}){
 if(![authorizeScope,verifyDurableLifetime,legacyVisualScope].every(x=>typeof x==='function'))return null;
 const opened=new WeakSet();
 async function checked(db,p,command=null,receiptVersion=null){
  if(!db?.prepare||!boundary(p))return null;
  const statement=command?db.prepare(receiptSQL).bind(p.actor,p.version,p.processedMs,command.request,JSON.stringify(command),receiptVersion):db.prepare(openingSQL).bind(p.actor,p.version,p.processedMs);
  const r=await statement.first();if(!validRow(r,p)||command&&(r.receipt_version!==receiptVersion||r.receipt_delta!==0))return null;
  const life=await verifyDurableLifetime({db,actor:p.actor,cid:p.cid,generation:p.generation,worldVersion:p.version,processedMs:p.processedMs,openingId:r.opening_id,openingMs:r.opening_ms});
  if(life?.verified!==true||life.uniqueAcrossReset!==true||!H(life.lifetimeId)||life.lifetimeId!==p.epoch||life.openingId!==r.opening_id||life.openingMs!==r.opening_ms||life.worldVersion!==p.version||life.processedMs!==p.processedMs)return null;
  const auth=await authorizeScope({db,actor:p.actor,cid:p.cid,generation:p.generation,epoch:p.epoch,worldVersion:p.version,processedMs:p.processedMs,actorRevision:p.actorRevision,purpose:command?'generic-introduce-receipt':'generic-interaction-head'});
  if(auth?.verified!==true||auth.formal!==true||auth.allowed!==true||auth.paused!==false||auth.clockVerified!==true||!same(auth,p,roleKeys)||auth.version!==p.version)return null;
  const visualReturnScope=await legacyVisualScope({db,actor:p.actor,cid:p.cid,generation:p.generation,openingId:r.opening_id,openingMs:r.opening_ms});
  if(!H(visualReturnScope))return null;
  return {r,visualReturnScope,lifetimeScope:await sha(['generic-world-incarnation-v1',life.lifetimeId,visualReturnScope,p.actor,p.cid,p.generation])}
 }
 async function open({db,actor,command,version,processedMs,cid,generation,epoch,actorRevision,expected}={},authority){
  if(authority!==genericInteractionFastReceiptAuthority||!isGenericFastInteraction(command)||!expected||expected.clockVerified!==true||expected.paused!==false||!P(expected.worldVersion)||expected.worldVersion>version||expected.actorRevision!==actorRevision)return null;
  try{const p={actor,cid,generation,epoch,version,processedMs,actorRevision},c=await checked(db,p);if(!c||!same({...c,generation},expected,scopeKeys))return null;
   const x=Object.freeze({...p,visualReturnScope:c.visualReturnScope,lifetimeScope:c.lifetimeScope,commandDigest:await sha(command),request:command.request});opened.add(x);return x
  }catch{return null}
 }
 async function finish({db,base,projection,command,receiptVersion,snapshotVersion,replay=false,committed=false}={},authority){
  if(authority!==genericInteractionFastReceiptAuthority||!opened.has(base)||!isGenericFastInteraction(command)||!same(base,projection,roleKeys)||command.request!==base.request||!P(receiptVersion)||snapshotVersion!==projection.version||replay!==false||committed!==true||projection.actorRevision!==receiptVersion||projection.actorRevision<=base.actorRevision)return null;
  try{if(await sha(command)!==base.commandDigest)return null;const proof=await checked(db,projection,command,receiptVersion);if(!proof||!same(proof,base,['visualReturnScope','lifetimeScope']))return null;
   // Replays remain on the original path: the legacy stored receipt has no
   // persistent actor-incarnation binding. Never reconstruct historical proof.
   const witness={...projection,receipt:{actor:projection.actor,request:command.request,version:receiptVersion,exactCommandMatch:true,originalBinding:null}};
   const actionFence=await buildActionFence({formal:true,post:true,base,projection,outcome:{kind:replay?'replay':'new',batchCommitted:committed,request:command.request,receiptVersion,snapshotVersion},witness,authorityScope:async()=>proof.visualReturnScope});
   if(!actionFence)return null;
   return Object.freeze({ok:true,schema:FAST_RECEIPT_SCHEMA,receiptOnly:true,fullSnapshotRequired:true,authorizesWrite:false,request:command.request,commandDigest:base.commandDigest,visualReturnScope:proof.visualReturnScope,lifetimeScope:proof.lifetimeScope,generation:projection.generation,actorRevision:projection.actorRevision,actionFence});
  }catch{return null}
 }
 // Conditional head probe: if unchanged this is a small receipt, NEVER a state
 // snapshot nor an authority to start a business command. Existing GET still
 // owns full projection, and is mandatory on any difference.
 async function unchanged({db,projection,expected}={},authority){
  if(authority!==genericInteractionFastReceiptAuthority||!expected||expected.worldVersion!==projection?.version||expected.actorRevision!==projection.actorRevision||expected.paused!==false||expected.clockVerified!==true)return null;
  try{const c=await checked(db,projection);if(!c||!same({...c,generation:projection.generation},expected,scopeKeys))return null;
   return Object.freeze({ok:true,unchanged:true,receiptOnly:true,fullSnapshotRequired:false,authorizesWrite:false,visualReturnScope:c.visualReturnScope,lifetimeScope:c.lifetimeScope,generation:projection.generation,worldVersion:projection.version,actorRevision:projection.actorRevision})
  }catch{return null}
 }
 return Object.freeze({open,finish,unchanged})
}

// Source-only browser lane. It is deliberately separate from the original
// global sync busy/pending/clock logic; only a trusted read-only ordinary GET
// and verified incarnation may run in parallel. One POST; no auto retries.
export function createGenericInteractionLane({submit,readSnapshot,applySnapshot,showReceipt,loadPending,savePending,clearPending,onRevoked=()=>{}}={}){
 if(![submit,readSnapshot,applySnapshot,showReceipt,loadPending,savePending,clearPending,onRevoked].every(x=>typeof x==='function'))return null;
 let life=null,head=null,flight=null,readSerial=0;
 const validHead=h=>H(h?.visualReturnScope)&&H(h.lifetimeScope)&&P(h.generation)&&P(h.worldVersion)&&N(h.actorRevision)&&h.actorRevision<=h.worldVersion&&h.clockVerified===true&&h.paused===false&&h.foreground===true&&h.ready===true&&h.ordinaryReadOnlyGetVerified===true;
 function open(h){life=validHead(h)?Object.freeze({visualReturnScope:h.visualReturnScope,lifetimeScope:h.lifetimeScope,generation:h.generation}):null;head=life?{...h}:null;flight=null;readSerial++;if(!life)return false;try{const prior=loadPending(life);if(prior!==null){if(prior===undefined||!uuid(prior.request)||!H(prior.commandDigest))throw Error('pending store invalid');flight={command:{request:prior.request},digest:prior.commandDigest,token:life,status:'uncertain-restored'};}}catch{life=null;head=null;return false}return true}
 const revoke=()=>{life=null;head=null;flight=null;readSerial++;onRevoked()};
 function consume(token,r,{readId,minimum=0}={}){
  if(!life||token!==life)return false;
  if(r?.status===401||r?.status===403){revoke();return false}
  const snap=r?.snapshot;
  if(readId!==readSerial)return false;
  if(r?.status!==200||!validHead(snap))return false;
  if(!same(snap,life,scopeKeys)){revoke();return false}
  if(snap.worldVersion<Math.max(head.worldVersion,minimum)||snap.actorRevision<head.actorRevision)return false;
  head={...snap};applySnapshot(snap);return true
 }
 async function overview(){if(!life||flight)return false;const token=life,readId=++readSerial;
  try{return consume(token,await readSnapshot(),{readId})}catch{return false}
 }
 async function act(command){
  if(!life||flight||!isGenericFastInteraction(command))return response('ordinary-fast-lane-unavailable');
  const token=life,expected={...head},digest=await sha(command);if(token!==life||flight)return response('ordinary-fast-lane-reopened');
  try{if(savePending(life,{request:command.request,commandDigest:digest})!==true)return response('pending-store-unavailable-no-submit')}catch{return response('pending-store-unavailable-no-submit')}
  const f={command,digest,token,status:'submitted'};flight=f;++readSerial; // stale ordinary GET may return, never apply its snapshot
  let r;
  try{r=await submit(command,expected)}catch{if(flight===f)f.status='uncertain';return response('receipt-unknown-no-automatic-retry')}
  if(token!==life||flight!==f)return response('interaction-context-replaced');
  if(r?.status===401||r?.status===403){revoke();return response('current-session-revoked')}
  const a=r?.receipt,proof=a?.actionFence;
  if(r?.status!==200||a?.schema!==FAST_RECEIPT_SCHEMA||a.ok!==true||a.receiptOnly!==true||a.fullSnapshotRequired!==true||a.authorizesWrite!==false||a.request!==command.request||a.commandDigest!==digest||!same(a,life,scopeKeys)||proof?.schema!==FENCE_SCHEMA||proof.visualReturnScope!==life.visualReturnScope||proof.generation!==life.generation||!P(proof.snapshotVersion)||!P(proof.receiptVersion)||proof.receiptVersion>proof.snapshotVersion||proof.snapshotVersion<head.worldVersion||proof.replay!==false||proof.receiptVersion!==proof.snapshotVersion||!N(a.actorRevision)||a.actorRevision<head.actorRevision){f.status='uncertain';return response('receipt-unverified-no-automatic-retry')}
  f.status='confirmed-awaiting-state';f.minimum=proof.snapshotVersion;showReceipt({request:command.request,confirmed:true,authoritativeStatePending:true,receiptVersion:proof.receiptVersion});
  // Ack intentionally does not apply a snapshot. Only fresh authoritative
  // state satisfying receipt floor and role incarnation can converge.
  return refresh()
 }
 async function refresh(){
  const f=flight;if(!f||f.status!=='confirmed-awaiting-state'||f.refreshing||f.token!==life)return response('no-confirmed-receipt-awaiting-state');
  f.refreshing=true;const id=++readSerial;
  let applied=false;
  try{applied=consume(f.token,await readSnapshot(),{readId:id,minimum:f.minimum})}catch{}finally{f.refreshing=false}
  if(flight!==f||f.token!==life)return response('interaction-context-replaced');
  if(!applied)return response('confirmed-receipt-state-pending',{receiptConfirmed:true});
  try{if(clearPending(life,f.command.request)!==true){f.status='confirmed-state-pending-record';return response('state-converged-pending-store-retained',{receiptConfirmed:true})}}catch{f.status='confirmed-state-pending-record';return response('state-converged-pending-store-retained',{receiptConfirmed:true})}flight=null;return {ok:true,receiptConfirmed:true,stateConverged:true,authorizesWrite:false}
 }
 return Object.freeze({open,revoke,overview,act,refresh,context:()=>life,pending:()=>flight?{request:flight.command.request,status:flight.status}:null,observedVersion:()=>head?.worldVersion??null})
}