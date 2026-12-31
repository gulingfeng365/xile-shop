// Private exact approved-target historical static point reverification.
// Never makes a new resident or moves it. Existing formal owner injects its
// actual context, signed C38 identity, observer and map verifiers.
const scopeMode='owner-approved-formal-encounter-v1',mode='owner-approved-qa-npc-static-reverify-v1',marker='static-npc-reverify-v1:',table='world63_formal_motion_npc_static_intent_v1';
const S=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const no=code=>({ok:false,code,writes:0}),get=(db,s,...p)=>db.prepare(s).bind(...p).first();
const same=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const keys=['source','uid','actorCid','actorGeneration','epochId','epochAt','worldVersion','processedMs','topologyHash','staticMapRevision'];
const fenceKeys=['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'];
function approval(env){if(env.WORLD63_FORMAL_ENCOUNTER_ACTIVE!==scopeMode||env.WORLD63_STATIC_NPC_REVERIFY_ACTIVE!==mode||env.WORLD63_STATIC_MOTION_ACTIVE!=='owner-approved-static-motion-v2')return null;
 try{const a=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);const names=['approvalId','uid','cid','generation','epochId','epochAt','anchorPosition','topologyHash','targetOrdinal'];return a&&Object.keys(a).length===names.length&&names.every(k=>Object.hasOwn(a,k))&&S(a.approvalId)&&S(a.uid)&&S(a.cid)&&N(a.generation)&&a.generation>0&&S(a.epochId)&&N(a.epochAt)&&a.epochAt>0&&xy(a.anchorPosition)&&H(a.topologyHash)&&N(a.targetOrdinal)&&a.targetOrdinal>0&&a.targetOrdinal<=25000000?a:null}catch{return null}}
const contextOk=(q,a,wall)=>q?.source==='formal-motion-context-v2'&&q.uid===a.uid&&q.actorCid===a.cid&&q.actorGeneration===a.generation&&q.epochId===a.epochId&&q.epochAt===a.epochAt&&q.topologyHash===a.topologyHash&&q.clockRunning===true&&H(q.staticMapRevision)&&N(q.worldVersion)&&q.worldVersion>0&&N(q.worldMs)&&N(q.processedMs)&&q.worldMs>=q.processedMs&&N(q.nowMs)&&wall()-q.nowMs>=0&&wall()-q.nowMs<=2000&&q.staticMotionFence?.phase==='active'&&same(q.staticMotionFence,q,['epochId','epochAt','topologyHash','staticMapRevision'])&&N(q.staticMotionFence.revision)&&q.staticMotionFence.revision>0&&H(q.staticMotionFence.releaseProof)&&typeof q.resolveDistrict==='function';
const qSame=(a,b)=>same(a,b,keys)&&same(a.staticMotionFence,b.staticMotionFence,fenceKeys)&&b.nowMs>=a.nowMs&&b.worldMs>=a.worldMs;
const head=(d,q,k,id)=>get(d,'SELECT * FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=?',q.epochId,q.epochAt,k,id);
const receipt=(d,q,h)=>get(d,'SELECT * FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=? AND request_id=?',q.epochId,q.epochAt,h.subject_kind,h.subject_key,h.last_request);
const matched=(h,r)=>!!h&&!!r&&r.request_id===h.last_request&&r.expected_seq+1===h.seq&&same(h,r,['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','world_version','world_ms','real_ms','topology_hash','x','y'])&&H(r.payload_hash);
const member=(d,q,o)=>get(d,"SELECT ordinal,source_kind,cid,generation,revision,state_hash,json_extract(current_json,'$.lifeState') life,json_extract(current_json,'$.attendance.duty') duty FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=?",q.epochId,q.epochAt,o);
const economic=(d,q,o)=>get(d,'SELECT 1 ok FROM society_npc_economic_principals WHERE epoch_id=? AND epoch_at=? AND ordinal=?',q.epochId,q.epochAt,o);
const readKnown=(d,q,h)=>get(d,'SELECT 1 ok FROM world63_formal_motion_static_revision_v1 WHERE epoch_id=? AND epoch_at=? AND revision<=? AND (prior_topology_hash=? OR topology_hash=?) LIMIT 1',q.epochId,q.epochAt,q.staticMotionFence.revision,h.topology_hash,h.topology_hash);
const fields=['epoch_id','epoch_at','subject_kind','subject_key','cid','generation','seq','world_version','world_ms','real_ms','topology_hash','x','y','last_request'];
const memberFields=['ordinal','source_kind','cid','generation','revision','state_hash','life','duty'];
const validMember=(m,h)=>m?.source_kind==='generated-npc'&&m.cid===h.cid&&m.generation===h.generation&&m.life==='active'&&m.duty!=='on-duty'&&N(m.revision)&&m.revision>0&&H(m.state_hash);
const observerOk=(o,p,q,wall)=>o?.source==='server-owned-motion-receipt'&&o.uid===q.uid&&o.actorCid===p.cid&&o.actorGeneration===p.generation&&o.epochId===q.epochId&&o.epochAt===q.epochAt&&o.worldVersion===q.worldVersion&&o.topologyHash===q.topologyHash&&o.room==='street'&&o.receiptId===p.last_request&&o.receiptRevision===p.seq&&xy(o.position)&&o.position[0]===p.x&&o.position[1]===p.y&&p.seq>0&&wall()-p.real_ms>=0&&wall()-p.real_ms<=2000;
export function createHistoricalNpcStaticReverifyOwner({readContext,verifyIdentity,readObserver,checkFence,legalPoint,readPreviewObserver,prepareHold,wall=Date.now}={}){
 if([readContext,verifyIdentity,readObserver,checkFence,legalPoint,wall].some(f=>typeof f!=='function'))throw Error('actual private original owner required');
 async function snapshot(env,a,q,preview=false){
  const db=env.XILE_DB;if(!contextOk(q,a,wall)||!await checkFence(db,q))return null;
  const h=await head(db,q,'generated-npc',String(a.targetOrdinal)),p=await head(db,q,'player',a.uid);if(!h||!p||h.seq!==0||h.generation!==1||h.topology_hash===q.topologyHash||p.cid!==a.cid||p.generation!==a.generation||p.topology_hash!==q.topologyHash||p.seq<1)return null;
  const r=await receipt(db,q,h),pr=await receipt(db,q,p),m=await member(db,q,a.targetOrdinal);if(!matched(h,r)||r.kind!=='generated-scene-anchor'||r.expected_seq!==-1||r.x0!==r.x||r.y0!==r.y||!matched(p,pr)||(!preview&&pr.kind!=='hold')||!validMember(m,h)||await economic(db,q,a.targetOrdinal)||!(await readKnown(db,q,h))?.ok)return null;
  const id=await verifyIdentity(env,q,a.targetOrdinal),o=await (preview?readPreviewObserver:readObserver)(db,a.uid,q);
  if(!id||id.ordinal!==a.targetOrdinal||id.cid!==h.cid||id.generation!==h.generation||!H(id.manifestId)||typeof id.originDistrict!=='string'||!(preview?o?.source==='server-owned-motion-preview'&&o.uid===q.uid&&o.actorCid===p.cid&&o.actorGeneration===p.generation&&o.epochId===q.epochId&&o.epochAt===q.epochAt&&o.worldVersion===q.worldVersion&&o.topologyHash===q.topologyHash&&o.room==='street'&&o.receiptId===p.last_request&&o.receiptRevision===p.seq&&xy(o.position)&&o.position[0]===p.x&&o.position[1]===p.y:observerOk(o,p,q,wall)))return null;
  if(!legalPoint(q.map,[h.x,h.y])||!legalPoint(q.map,[p.x,p.y])||q.resolveDistrict([h.x,h.y])!==id.originDistrict||q.resolveDistrict([p.x,p.y])!==id.originDistrict||Math.hypot(h.x-p.x,h.y-p.y)>420)return null;
  return {h,p,r,pr,m,id}
 }
 async function reverify(env,uid,input,q){
  const a=approval(env),db=env?.XILE_DB;if(!a||uid!==a.uid||input?.ordinal!==a.targetOrdinal||!S(input?.requestId)||!db?.batch||!contextOk(q,a,wall))return no('npc-static-reverify-not-authorized');
  try{
   const s=await snapshot(env,a,q);if(!s)return no('npc-historical-position-unverified');
   const fresh=await readContext(env,uid),a2=approval(env);if(!a2||JSON.stringify(a2)!==JSON.stringify(a)||!contextOk(fresh,a,wall)||!qSame(q,fresh))return no('npc-static-scope-changed');
   const v=await snapshot(env,a,fresh);if(!v||!same(s.h,v.h,fields)||!same(s.p,v.p,fields)||s.r.payload_hash!==v.r.payload_hash||s.pr.payload_hash!==v.pr.payload_hash||!same(s.m,v.m,memberFields)||JSON.stringify(s.id)!==JSON.stringify(v.id))return no('npc-static-source-changed');
   const {h,p,r,pr,m,id}=v,rev=fresh.staticMotionFence.revision,R='nsr:'+await hash([a.approvalId,uid,a.cid,a.generation,a.targetOrdinal,fresh.epochId,fresh.epochAt,rev,h.last_request,h.seq,input.requestId,fresh.topologyHash]),digest=await hash([R,r.payload_hash,pr.payload_hash,m.revision,m.state_hash,id.manifestId,fresh.worldVersion,fresh.worldMs,h.x,h.y]);
   const intent=[R,fresh.epochId,fresh.epochAt,rev,a.approvalId,uid,a.cid,a.generation,p.seq,p.last_request,pr.payload_hash,a.targetOrdinal,h.cid,h.generation,h.seq,h.last_request,r.payload_hash,h.topology_hash,fresh.topologyHash,m.revision,m.state_hash,id.manifestId,h.x,h.y,fresh.worldVersion,fresh.worldMs,fresh.nowMs,digest];
   const motion=[fresh.epochId,fresh.epochAt,'generated-npc',String(a.targetOrdinal),h.cid,h.generation,R,h.seq,'hold',fresh.worldVersion,fresh.worldMs,fresh.nowMs,fresh.topologyHash,h.x,h.y,h.x,h.y,marker+R,digest];
   const result=await db.batch([db.prepare('INSERT INTO '+table+' VALUES('+intent.map(()=>'?').join(',')+')').bind(...intent),db.prepare('INSERT INTO world63_formal_motion_receipts VALUES('+motion.map(()=>'?').join(',')+')').bind(...motion)]);
   if(result.some(x=>x.success===false))return no('npc-static-atomic-rejected');
   const next=await head(db,fresh,'generated-npc',String(a.targetOrdinal)),saved=next?await receipt(db,fresh,next):null;if(!matched(next,saved)||next.last_request!==R||next.seq!==h.seq+1||next.x!==h.x||next.y!==h.y||next.topology_hash!==fresh.topologyHash||saved.payload_hash!==digest)return {...no('npc-static-receipt-unconfirmed'),recoverable:true};
   return {ok:true,reanchored:true,actualPositionChanged:false,receiptId:R,head:{position:[next.x,next.y],seq:next.seq},writes:2}
  }catch{return no('npc-static-atomic-rejected')}
 }
 async function reverifyAtomic(env,uid,input,q){
  const a=approval(env),db=env?.XILE_DB;
  if(!a||uid!==a.uid||input?.ordinal!==a.targetOrdinal||!S(input?.requestId)||!N(input?.expectedSeq)||!db?.batch||typeof readPreviewObserver!=='function'||typeof prepareHold!=='function'||!contextOk(q,a,wall))return no('npc-static-reverify-not-authorized');
  const sameApproval=()=>JSON.stringify(approval(env))===JSON.stringify(a);
  const req=async(h)=>'nsr:'+await hash([a.approvalId,uid,a.cid,a.generation,a.targetOrdinal,q.epochId,q.epochAt,q.staticMotionFence.revision,h.last_request,h.seq,input.requestId,q.topologyHash]);
  async function confirmed(){
   const h=await head(db,q,'generated-npc',String(a.targetOrdinal));if(h?.seq!==1||h.topology_hash!==q.topologyHash)return null;
   const r=await receipt(db,q,h),i=await get(db,'SELECT * FROM '+table+' WHERE request_id=?',h.last_request);
   if(!matched(h,r)||!i||i.actor_uid!==uid||i.actor_cid!==a.cid||i.actor_generation!==a.generation||i.approval_id!==a.approvalId||i.ordinal!==a.targetOrdinal||i.actor_seq!==input.expectedSeq+1||r.source_receipt!==marker+i.request_id||i.new_topology!==q.topologyHash||i.x!==h.x||i.y!==h.y||i.payload_hash!==r.payload_hash||i.request_id!==await req({last_request:i.old_request,seq:i.old_seq}))return no('npc-static-request-conflict');
   const pr=await get(db,'SELECT * FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind=\'player\' AND subject_key=? AND request_id=?',q.epochId,q.epochAt,uid,i.actor_request);
   if(!pr||pr.expected_seq!==input.expectedSeq||pr.kind!=='hold'||pr.payload_hash!==i.actor_payload||pr.x!==pr.x0||pr.y!==pr.y0||pr.real_ms>r.real_ms||r.real_ms-pr.real_ms>2000)return no('npc-static-receipt-unconfirmed');
   return {ok:true,reanchored:true,replayed:true,actualPositionChanged:false,receiptId:i.request_id,head:{position:[h.x,h.y],seq:h.seq},writes:0}
  }
  try{
   const prior=await confirmed();if(prior)return prior;
   const s=await snapshot(env,a,q,true);if(!s||s.p.seq!==input.expectedSeq)return no('npc-historical-position-unverified');
   const fresh=await readContext(env,uid);if(!sameApproval()||!contextOk(fresh,a,wall)||!qSame(q,fresh))return no('npc-static-scope-changed');
   const v=await snapshot(env,a,fresh,true);if(!v||!same(s.h,v.h,fields)||!same(s.p,v.p,fields)||s.r.payload_hash!==v.r.payload_hash||s.pr.payload_hash!==v.pr.payload_hash||!same(s.m,v.m,memberFields)||JSON.stringify(s.id)!==JSON.stringify(v.id))return no('npc-static-source-changed');
   const {h,p,r,m,id}=v,pack=await prepareHold(env,uid,fresh,p,id.manifestId,input.requestId),final=pack?.context;
   if(!pack?.statement||!S(pack.holdId)||!H(pack.fingerprint)||!sameApproval()||!contextOk(final,a,wall)||!qSame(fresh,final))return no('npc-static-scope-changed');
   const R=await req(h),digest=await hash([R,r.payload_hash,pack.fingerprint,m.revision,m.state_hash,id.manifestId,final.worldVersion,final.worldMs,h.x,h.y]);
   const intent=[R,final.epochId,final.epochAt,final.staticMotionFence.revision,a.approvalId,uid,a.cid,a.generation,p.seq+1,pack.holdId,pack.fingerprint,a.targetOrdinal,h.cid,h.generation,h.seq,h.last_request,r.payload_hash,h.topology_hash,final.topologyHash,m.revision,m.state_hash,id.manifestId,h.x,h.y,final.worldVersion,final.worldMs,digest];
   // The transaction stamps the actual intent clock; stale context fails the NOT NULL guard, rolling back all three statements.
   const clock="CAST(unixepoch('subsec')*1000 AS INTEGER)",intentSQL='INSERT INTO '+table+' VALUES('+Array(26).fill('?').join(',')+',CASE WHEN '+clock+'-? BETWEEN 0 AND 2000 THEN '+clock+' ELSE NULL END,?)';
   const motionSQL='INSERT INTO world63_formal_motion_receipts VALUES('+Array(11).fill('?').join(',')+',(SELECT real_ms FROM '+table+' WHERE request_id=?),'+Array(7).fill('?').join(',')+')';
   const motion=[final.epochId,final.epochAt,'generated-npc',String(a.targetOrdinal),h.cid,h.generation,R,h.seq,'hold',final.worldVersion,final.worldMs,R,final.topologyHash,h.x,h.y,h.x,h.y,marker+R,digest];
   let committed=false;try{const result=await db.batch([pack.statement,db.prepare(intentSQL).bind(...intent.slice(0,-1),final.nowMs,digest),db.prepare(motionSQL).bind(...motion)]);committed=result.every(x=>x.success!==false)}catch{}
   const proof=await confirmed();if(proof?.ok)return {...proof,replayed:!committed,writes:committed?3:0};return proof??no('npc-static-atomic-rejected')
  }catch{return no('npc-static-atomic-rejected')}
 }
 return Object.freeze({reverify,reverifyAtomic})
}
export const npcStaticReverifyFlag=mode;
