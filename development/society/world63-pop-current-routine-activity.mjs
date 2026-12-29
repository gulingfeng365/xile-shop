// Source-only adapter for existing routine behavior reader. A current model
// tick permits reading intent only; it never itself permits an actual step.
const MODE='formal-population-current-segment-v1';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const fields=['state_id','receipt_id','state_hash','activity_approval_id','approval_hash','sequence','previous_hash','from_world_ms','through_world_ms','world_version','processed_world_ms','clock_world_ms','clock_revision','approved_real_ms','active_count','overlay_count','current_overlay_ordinals','overlay_digest','activity_ms_json','current_activity_json'];
const names=['rest','self_care','learning','livelihood_planning','provisioning_planning','social','leisure'];
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x), N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]),pick=(a,k)=>Object.fromEntries(k.map(x=>[x,a[x]]));
const bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
const hash=async r=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([MODE,...fields.map(k=>r[k])])))),b=>b.toString(16).padStart(2,'0')).join('');

const scopeKeys=['epochId','epochAt','worldVersion','processedWorldMs'];
const NQ=q=>q&&N(q.ordinal,1)&&q.ordinal<=25000000&&H(q.receiptId)&&N(q.worldMs,1);
const headSQL='SELECT * FROM world63_pop_current_activity_tick_v1 WHERE state_id=? ORDER BY sequence DESC LIMIT 2';
const existsSQL=`SELECT 1 AS present FROM world63_pop_current_activity_tick_v1 WHERE receipt_id=?1 UNION ALL SELECT 1 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') e WHERE json_extract(e.value,'$.receiptId')=?1 LIMIT 1`;
const baselineSQL=`SELECT 1 AS ok FROM world63_pop_current_activity_epoch_v1 a WHERE a.scope_id=? AND a.scope_digest=? AND a.signature_hex=? AND a.epoch_id=? AND a.epoch_at=? AND a.manifest_id=? AND a.source_identity_root=? AND a.allocation_hash=? AND a.base_range_plan_hash=? AND a.append_tranche_id=? AND a.opened_real_ms>=a.issued_real_ms AND a.opened_real_ms<a.expires_real_ms AND a.issued_real_ms<=? AND a.expires_real_ms>? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=a.scope_id)`;
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') processedWorldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const okPartition=(p,s,e,w)=>p?.ok===true&&p.contract==='formal-population-simulation-partition-v1'&&p.rightsAuthority===false&&same(p,s,pins)&&same(p,e,['stateId','receiptId','stateHash','initializationApprovalId','initializationApprovalHash','originDistrict','firstOrdinal','lastOrdinal'])&&same(p,w,scopeKeys)&&p.count===e.lastOrdinal-e.firstOrdinal+1&&N(p.count,1)&&p.count<=512&&H(p.sourceDigest)&&H(p.currentOverlayDigest)&&N(p.sourceObservedWorldMs,p.initializationWorldMs)&&p.sourceObservedWorldMs<=w.processedWorldMs&&[p.initializedBitmap,p.adultBitmap,p.reservedOverlayBitmap,p.currentOverlayBitmap,p.activityBitmap].every(b=>b instanceof Uint8Array&&b.length===Math.ceil(p.count/8));
const participating=(p,i)=>i>=0&&i<p.count&&bit(p.initializedBitmap,i)&&bit(p.activityBitmap,i)&&!bit(p.reservedOverlayBitmap,i)&&!bit(p.currentOverlayBitmap,i);
async function headOK(rows,p,e,s,q){
 if(!Array.isArray(rows)||!rows.length||rows.length>2)return null;
 const [h,prev]=rows;
 if(!h||h.state_id!==e.stateId||h.receipt_id!==e.receiptId||h.state_hash!==e.stateHash||h.activity_approval_id!==s.scopeId||h.approval_hash!==s.scopeDigest||!N(h.sequence,e.currentSequence+1)||!H(h.tick_hash)||await hash(h)!==h.tick_hash||!N(h.from_world_ms,e.currentThroughWorldMs)||!N(h.through_world_ms,h.from_world_ms+1)||h.through_world_ms>s.endWorldMs||!N(h.world_version,s.baselineWorldVersion)||h.world_version>q.worldVersion||!N(h.processed_world_ms,h.through_world_ms)||h.processed_world_ms>q.processedWorldMs||!N(h.clock_world_ms,h.through_world_ms)||!N(h.approved_real_ms,s.issuedRealMs)||h.approved_real_ms>=s.expiresRealMs||q.processedWorldMs-h.through_world_ms>86400000||p.currentOverlayDigest!==h.overlay_digest)return null;
 if(h.sequence===e.currentSequence+1){if(h.previous_hash!==(e.currentHash??s.scopeDigest)||h.from_world_ms!==e.currentThroughWorldMs)return null;}
 else if(!prev||prev.state_id!==h.state_id||prev.receipt_id!==h.receipt_id||prev.state_hash!==h.state_hash||prev.activity_approval_id!==s.scopeId||prev.approval_hash!==s.scopeDigest||prev.sequence!==h.sequence-1||prev.tick_hash!==h.previous_hash||prev.through_world_ms!==h.from_world_ms||await hash(prev)!==prev.tick_hash)return null;
 return h;
}

const one=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const select=(db,sql,...args)=>db.prepare(sql).bind(...args).all();
const denied=(code)=>({ok:false,code,rightsAuthority:false,formalPresence:false,formalMovementAuthority:false,simulationOnly:true,writes:0});
// activityAuthority is the original scheduler private capability, not a
// public token. The original movement owner must still independently verify
// its grant, map target, dynamic clearance, current clock, head CAS and SQL.
export function createCurrentRoutineActivityReader({activityAuthority,getTrustedScope,inspectActive,readInitializedPartition,readPopulationState,modelDailyActivity,legacyScheduler,now=()=>Date.now()}={}){
 const ready=typeof activityAuthority==='symbol'&&[getTrustedScope,inspectActive,readInitializedPartition,readPopulationState,modelDailyActivity].every(f=>typeof f==='function');
 const scopeValid=(s,q,t)=>s?.mode===MODE&&same(s,q,pins)&&N(s.issuedRealMs,1)&&N(s.expiresRealMs,s.issuedRealMs+1)&&t>=s.issuedRealMs&&t<s.expiresRealMs&&Array.isArray(s.entries)&&s.entries.length<=1322;
 async function signed(env,s,q){const t=now();if(!scopeValid(s,q,t))return false;const a=await inspectActive(env,s);if(a?.ok!==true||a.code!=='verified-current-scope'||a.simulationOnly!==true||a.formalPresence!==false||a.rightsAuthority!==false)return false;
 const b=await one(env.XILE_DB,baselineSQL,s.scopeId,s.scopeDigest,s.signatureHex,...pins.map(k=>s[k]),t,t);return b?.ok===1&&now()<s.expiresRealMs;}
 async function readIndividualActivity(env,q,authority){
  if(!ready||authority!==activityAuthority||!env?.XILE_DB?.prepare||!NQ(q))return denied('current-routine-source-or-authority-invalid');
  try{
   const db=env.XILE_DB,s=structuredClone(await getTrustedScope(env)),matches=s?.entries?.filter(e=>e.receiptId===q.receiptId)??[];
   if(matches.length===0){
    // A partition that has entered the current lane is never silently put
    // back onto a legacy history cursor when the current scope ends.
    const hasCurrent=await one(db,existsSQL,q.receiptId);
    if(hasCurrent?.present===1)return denied('current-lane-no-active-scope');
    return legacyScheduler?.readIndividualActivity?await legacyScheduler.readIndividualActivity(env,q,authority):denied('legacy-reader-unavailable');
   }
   if(matches.length!==1||!await signed(env,s,q))return denied('current-scope-inactive-or-unverified');
   const e=matches[0],w=await one(db,worldSQL);if(!same(w,q,['epochId','epochAt'])||w.processedWorldMs!==q.worldMs)return denied('current-processed-cursor-required');
   const p=await readInitializedPartition(env,{...pick(q,pins),receiptId:q.receiptId});
   if(!okPartition(p,s,e,w)||!participating(p,q.ordinal-e.firstOrdinal))return denied('initialized-actor-or-overlay-unverified');
   const rows=(await select(db,headSQL,e.stateId))?.results,h=await headOK(rows,p,e,s,w);
   if(!h||h.through_world_ms!==q.worldMs||h.processed_world_ms!==q.worldMs||h.world_version!==w.worldVersion)return denied('active-current-tick-not-exact');
   const person=await readPopulationState(env,{...pick(q,pins),ordinal:q.ordinal});
   if(person?.ok!==true||person.receiptId!==p.receiptId||person.stateId!==p.stateId||person.sourceDigest!==p.sourceDigest||person.ordinal!==q.ordinal||person.generation!==1||!/^npc-cid-[a-f0-9]{64}$/.test(person.cid)||person.allowActivityPlanning!==true)return denied('canonical-identity-or-overlay-unverified');
   const last=await readInitializedPartition(env,{...pick(q,pins),receiptId:q.receiptId}),w2=await one(db,worldSQL),h2=(await select(db,headSQL,e.stateId))?.results?.[0];
   if(!okPartition(last,s,e,w)||!participating(last,q.ordinal-e.firstOrdinal)||!same(last,p,['stateHash','sourceDigest','currentOverlayDigest'])||!same(w,w2,scopeKeys)||h2?.tick_hash!==h.tick_hash||!await signed(env,s,q))return denied('current-routine-fence-changed');
   const model=modelDailyActivity(q.ordinal,bit(p.adultBitmap,q.ordinal-e.firstOrdinal),p.sourceObservedWorldMs,q.worldMs);
   if(!names.includes(model?.activity)||model.formalPresence!==false||model.rightsAuthority!==false||model.simulationOnly!==true)return denied('model-intent-unverified');
   // Compatible read shape only; independent step owner/SQL still have to
   // validate a matching explicit current-lane movement grant.
   return {ok:true,contract:'formal-population-committed-daily-activity-v1',activitySource:MODE,currentScopeId:s.scopeId,currentScopeDigest:s.scopeDigest,...pick(q,pins),stateId:p.stateId,receiptId:p.receiptId,tickHash:h.tick_hash,ordinal:q.ordinal,cid:person.cid,generation:person.generation,originDistrict:p.originDistrict,baselineCity:p.baselineCity,worldMs:q.worldMs,committedThroughWorldMs:h.through_world_ms,...model,formalMovementAuthority:false,writes:0};
  }catch{return denied('current-routine-source-unavailable')}
 }
 return Object.freeze({readIndividualActivity});
}
