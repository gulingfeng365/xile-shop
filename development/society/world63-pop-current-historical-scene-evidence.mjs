// Read-only historical evidence from a completed current segment, for the
// already-selected authenticated model scene plans. Never creates or moves actors.
const MODE='formal-population-current-segment-v1';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const fields=['state_id','receipt_id','state_hash','activity_approval_id','approval_hash','sequence','previous_hash','from_world_ms','through_world_ms','world_version','processed_world_ms','clock_world_ms','clock_revision','approved_real_ms','active_count','overlay_count','current_overlay_ordinals','overlay_digest','activity_ms_json','current_activity_json'];
const names=['rest','self_care','learning','livelihood_planning','provisioning_planning','social','leisure'];
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x), N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]),pick=(a,k)=>Object.fromEntries(k.map(x=>[x,a[x]]));
const bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
const hash=async r=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([MODE,...fields.map(k=>r[k])])))),b=>b.toString(16).padStart(2,'0')).join('');
const finalSQL=`SELECT 1 ok FROM world63_pop_compact_identity_review_v1 r
 JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id
 JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id
 JOIN world63_pop_current_activity_tick_v1 t ON t.state_id=p.state_id AND t.receipt_id=p.receipt_id AND t.state_hash=p.state_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.allocation_hash=r.allocation_hash AND m.range_plan_hash=r.base_range_plan_hash
 JOIN society_pop_append_tranche_scope v ON v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at AND v.c38_manifest_id=r.manifest_id
 JOIN society_pop_append_tranche_activations x ON x.tranche_id=v.tranche_id AND x.epoch_id=v.epoch_id AND x.epoch_at=v.epoch_at
 JOIN society_world w ON w.singleton=1
 WHERE r.receipt_id=? AND p.state_id=? AND p.state_hash=? AND p.source_digest=? AND t.tick_hash=? AND t.sequence=?
 AND t.activity_approval_id=? AND t.approval_hash=? AND r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.origin_district=? AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) z WHERE z.request_id=r.epoch_id AND z.world_ms=r.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=p.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=t.activity_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=v.tranche_id OR z.approval_id=x.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_tick_v1 z WHERE z.state_id=t.state_id AND z.sequence>t.sequence)`;
const collisionSQL=`WITH wanted AS(SELECT CAST(json_extract(value,'$[0]') AS INTEGER) ordinal,json_extract(value,'$[1]') cid FROM json_each(?1))
 SELECT w.ordinal FROM wanted w WHERE EXISTS(SELECT 1 FROM society_pop_members m WHERE (m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=w.ordinal) OR m.cid=w.cid)
 OR EXISTS(SELECT 1 FROM society_entities e WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=w.cid)
 OR EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=w.cid)
 OR EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=w.cid OR a.formal_ordinal=w.ordinal) AND (a.formal_cid<>w.cid OR a.formal_ordinal<>w.ordinal OR a.generation<>1 OR a.manifest_id<>?4))`;
const headSQL='SELECT * FROM world63_pop_current_activity_tick_v1 WHERE state_id=? ORDER BY sequence DESC LIMIT 2';
const key=['epochId','epochAt','worldVersion','processedWorldMs'];
const unknown=()=>Object.freeze({source:'formal-compact-model-activity-evidence-v1',status:'unknown',modelIntent:null,asOfWorldMs:null,simulationOnly:true,actualPresence:false,rightsAuthority:false});
const historical=(intent,at)=>Object.freeze({...unknown(),status:'committed-historical',modelIntent:intent,asOfWorldMs:at});
const publicPlan=(p,q)=>p&&p.source==='admitted-npc-model-scene-v1'&&p.formalPresence===false&&p.formalResidence===false&&p.formalAssignment===false&&p.formalPurchase===false&&same(p,q,['epochId','epochAt','worldVersion'])&&N(p.ordinal,1)&&p.ordinal<=25000000&&/^npc-cid-[a-f0-9]{64}$/.test(p.registeredCid)&&p.registeredGeneration===1&&typeof p.originDistrict==='string'&&N(p.originCity)&&p.originCity<63;
const valid=(q,ps)=>q&&typeof q.epochId==='string'&&N(q.epochAt,1)&&N(q.worldVersion,1)&&N(q.processedWorldMs,q.epochAt)&&Array.isArray(ps)&&ps.length<=12&&ps.every(p=>publicPlan(p,q))&&new Set(ps.map(p=>p.ordinal)).size===ps.length&&new Set(ps.map(p=>p.registeredCid)).size===ps.length;
const partOK=(p,e,s,q)=>p?.ok===true&&p.contract==='formal-population-simulation-partition-v1'&&p.rightsAuthority===false&&same(p,s,pins)&&same(p,e,['stateId','receiptId','stateHash','initializationApprovalId','initializationApprovalHash','originDistrict','firstOrdinal','lastOrdinal'])&&p.worldVersion===q.worldVersion&&p.processedWorldMs===q.processedWorldMs&&p.count===e.lastOrdinal-e.firstOrdinal+1&&N(p.count,1)&&p.count<=512&&H(p.sourceDigest)&&H(p.currentOverlayDigest)&&N(p.sourceObservedWorldMs,p.initializationWorldMs)&&p.sourceObservedWorldMs<=q.processedWorldMs&&[p.initializedBitmap,p.adultBitmap,p.reservedOverlayBitmap,p.currentOverlayBitmap,p.activityBitmap].every(b=>b instanceof Uint8Array&&b.length===Math.ceil(p.count/8));
async function headOK(rows,p,e,s,q){
 if(!Array.isArray(rows)||!rows.length||rows.length>2)return null;
 const [h,prev]=rows;
 if(!h||h.state_id!==e.stateId||h.receipt_id!==e.receiptId||h.state_hash!==e.stateHash||h.activity_approval_id!==s.scopeId||h.approval_hash!==s.scopeDigest||!N(h.sequence,e.currentSequence+1)||!H(h.tick_hash)||await hash(h)!==h.tick_hash||!N(h.from_world_ms,e.currentThroughWorldMs)||!N(h.through_world_ms,h.from_world_ms+1)||h.through_world_ms>s.endWorldMs||!N(h.world_version,s.baselineWorldVersion)||h.world_version>q.worldVersion||!N(h.processed_world_ms,h.through_world_ms)||h.processed_world_ms>q.processedWorldMs||!N(h.clock_world_ms,h.through_world_ms)||!N(h.approved_real_ms,s.issuedRealMs)||h.approved_real_ms>=s.expiresRealMs||q.processedWorldMs-h.through_world_ms>86400000||p.currentOverlayDigest!==h.overlay_digest)return null;
 if(h.sequence===e.currentSequence+1){if(h.previous_hash!==(e.currentHash??s.scopeDigest)||h.from_world_ms!==e.currentThroughWorldMs)return null;}
 else if(!prev||prev.state_id!==h.state_id||prev.receipt_id!==h.receipt_id||prev.state_hash!==h.state_hash||prev.activity_approval_id!==s.scopeId||prev.approval_hash!==s.scopeDigest||prev.sequence!==h.sequence-1||prev.tick_hash!==h.previous_hash||prev.through_world_ms!==h.from_world_ms||await hash(prev)!==prev.tick_hash)return null;
 return h;
}
// Only a server-owned, signed, already expired scope is accepted. The adapter
// consumes the original owner's inspectDurable result, not user-supplied scope
// or epoch fields. Active scopes require a different current-read contract.
export function createCurrentHistoricalSceneEvidenceReader({getTrustedScope,inspectDurable,readInitializedPartition,modelDailyActivity,generatedCid,now=()=>Date.now()}={}){
 const brand=new WeakMap(), ready=[getTrustedScope,inspectDurable,readInitializedPartition,modelDailyActivity,generatedCid].every(x=>typeof x==='function');
 const within=d=>N(d,1)&&now()<d;
 async function verify(env,s){const r=await inspectDurable(env,s);return r?.ok===true&&r.code==='verified-expired-durable-baseline'&&r.expired===true&&r.readOnly===true&&r.simulationOnly===true&&r.formalPresence===false&&r.rightsAuthority===false;}
 async function read(env,q,plans,deadline){
  if(!ready||!env?.XILE_DB?.batch||!valid(q,plans)||!plans.length||!within(deadline))return null;
  try{
   const supplied=await getTrustedScope(env),s=structuredClone(supplied);
   if(!s||s.mode!==MODE||!same(s,q,['epochId','epochAt'])||!N(s.expiresRealMs,1)||now()<s.expiresRealMs||!Array.isArray(s.entries)||s.entries.length>50000||!await verify(env,s)||!within(deadline))return null;
   const selected=new Map(),wanted=new Map();
   for(const plan of plans){
    const matches=s.entries.filter(e=>e.originDistrict===plan.originDistrict&&plan.ordinal>=e.firstOrdinal&&plan.ordinal<=e.lastOrdinal);
    if(matches.length!==1)continue;const e=matches[0];
    if(!wanted.has(e.stateId)&&wanted.size>=4)continue;
    wanted.set(e.stateId,e);selected.set(plan.ordinal,{plan,e});
   }
   if(!wanted.size)return null;
   const db=env.XILE_DB,es=[...wanted.values()];
   const parts=await Promise.all(es.map(e=>readInitializedPartition(env,{...pick(s,pins),receiptId:e.receiptId})));
   const rows=await db.batch(es.map(e=>db.prepare(headSQL).bind(e.stateId)));
   if(!within(deadline)||rows?.length!==es.length)return null;
   const vetted=new Map();
   for(let i=0;i<es.length;i++){const e=es[i],p=parts[i];if(!partOK(p,e,s,q))continue;const h=await headOK(rows[i]?.results,p,e,s,q);if(h)vetted.set(e.stateId,{p,h});}
   const candidates=[];
   for(const {plan,e} of selected.values()){
    const v=vetted.get(e.stateId);if(!v||v.p.baselineCity!==plan.originCity)continue;const {p,h}=v,i=plan.ordinal-p.firstOrdinal;
    if(!bit(p.initializedBitmap,i)||bit(p.reservedOverlayBitmap,i)||bit(p.currentOverlayBitmap,i)||!bit(p.activityBitmap,i))continue;
    const canonical=await generatedCid({...q,ordinal:plan.ordinal});if(canonical!==plan.registeredCid)continue;
    const intent=modelDailyActivity(plan.ordinal,bit(p.adultBitmap,i),p.sourceObservedWorldMs,h.through_world_ms);
    if(!names.includes(intent?.modelIntent)||intent.simulationOnly!==true||intent.formalPresence!==false||intent.rightsAuthority!==false)continue;
    candidates.push({plan:{...plan},p,h,activity:historical(intent.modelIntent,h.through_world_ms)});
   }
   if(!within(deadline)||!candidates.length)return null;
   const ticket=Object.freeze({});brand.set(ticket,{env,q:{...q},s,candidates});return ticket;
  }catch{return null}
 }
 async function confirm(env,q,plans,ticket,deadline){
  const out=new Map((Array.isArray(plans)?plans:[]).filter(p=>N(p?.ordinal,1)).map(p=>[p.ordinal,unknown()]));
  const b=brand.get(ticket);if(ticket)brand.delete(ticket);
  if(!ready||!valid(q,plans)||!b||b.env!==env||!same(q,b.q,key)||!within(deadline))return out;
  try{
   const db=env.XILE_DB,remaining=new Map(plans.map(p=>[p.ordinal,p])),cs=b.candidates.filter(c=>same(c.plan,remaining.get(c.plan.ordinal),['registeredCid','originDistrict','originCity','registeredGeneration']));
   if(!cs.length||!await verify(env,b.s)||!within(deadline))return out;
   const ps=[...new Map(cs.map(c=>[c.p.stateId,c])).values()];
   const results=await db.batch([db.prepare(collisionSQL).bind(JSON.stringify(cs.map(c=>[c.plan.ordinal,c.plan.registeredCid])),q.epochId,q.epochAt,b.s.manifestId),
    ...ps.map(({p,h})=>db.prepare(finalSQL).bind(p.receiptId,p.stateId,p.stateHash,p.sourceDigest,h.tick_hash,h.sequence,b.s.scopeId,b.s.scopeDigest,q.epochId,q.epochAt,p.manifestId,p.originDistrict,q.worldVersion,q.processedWorldMs))]);
   if(results?.length!==1+ps.length||!Array.isArray(results[0]?.results)||!within(deadline))return out;
   const denied=new Set(results[0].results.map(x=>x.ordinal)),passed=new Set();
   for(let i=0;i<ps.length;i++)if(results[i+1]?.results?.length===1&&results[i+1].results[0].ok===1)passed.add(ps[i].p.stateId);
   for(const c of cs)if(!denied.has(c.plan.ordinal)&&passed.has(c.p.stateId))out.set(c.plan.ordinal,c.activity);
   return out;
  }catch{return out}
 }
 return Object.freeze({read,confirm});
}
