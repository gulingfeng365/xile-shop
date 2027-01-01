// Read-only compact model evidence for identities already selected by the
// original authenticated single-layer scene owner. No new actor, route,
// location, attendance, rights or identity materialization. No public route.
export function createSelectedCompactSceneActivityReader({loadC38,createState,stateAuthority,createScheduler,activityAuthority,modelDailyActivity,generatedCid,activityApprovalHash,currentApprovalSQL,currentSegmentSchemaVerified=false,readCurrentModelHeads=null}={}){
 const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
 const names=['rest','self_care','learning','livelihood_planning','provisioning_planning','social','leisure'];
 const scopeKeys=['epochId','epochAt','worldVersion','processedWorldMs'];
 const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
 const cid=x=>typeof x==='string'&&/^npc-cid-[a-f0-9]{64}$/.test(x),same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),pick=(a,k)=>Object.fromEntries(k.map(x=>[x,a[x]])),bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
 const ready=[loadC38,createState,createScheduler,modelDailyActivity,generatedCid,activityApprovalHash].every(x=>typeof x==='function')&&typeof stateAuthority==='symbol'&&typeof activityAuthority==='symbol'&&typeof currentApprovalSQL==='string';
 const available=env=>ready&&env?.XILE_DB?.prepare&&env.XILE_DB.batch;
 const validScope=q=>q&&S(q.epochId)&&N(q.epochAt,1)&&N(q.worldVersion,1)&&N(q.processedWorldMs,q.epochAt);
 const within=deadline=>N(deadline,1)&&Date.now()<deadline;
 const publicPlan=(p,q)=>p&&p.source==='admitted-npc-model-scene-v1'&&p.formalPresence===false&&p.formalResidence===false&&p.formalAssignment===false&&p.formalPurchase===false&&
  same(p,q,['epochId','epochAt'])&&p.worldVersion===q.worldVersion&&N(p.ordinal,1)&&p.ordinal<=25000000&&cid(p.registeredCid)&&p.registeredGeneration===1&&S(p.originDistrict)&&N(p.originCity)&&p.originCity<63;
 const validPlans=(ps,q)=>Array.isArray(ps)&&ps.length<=12&&ps.every(p=>publicPlan(p,q))&&new Set(ps.map(p=>p.ordinal)).size===ps.length&&new Set(ps.map(p=>p.registeredCid)).size===ps.length;
 const unknown=()=>Object.freeze({source:'formal-compact-model-activity-evidence-v1',status:'unknown',modelIntent:null,asOfWorldMs:null,simulationOnly:true,actualPresence:false,rightsAuthority:false});
 const label=(intent,at,processed)=>Object.freeze({...unknown(),status:at===processed?'committed-at-processed-cursor':'committed-historical',modelIntent:intent,asOfWorldMs:at});
 const empty=ps=>new Map((Array.isArray(ps)?ps:[]).filter(p=>p&&N(p.ordinal,1)).map(p=>[p.ordinal,unknown()]));
 const brands=new WeakMap();
 // Only existing initialized coverage for the exact already selected plans.
 // Ambiguous ranges are not resolved by arbitrary row order. At most 12
 // candidate rows and four partitions, no district scan or "nearest" people.
 const lookupSQL=`WITH wanted AS (SELECT CAST(json_extract(value,'$[0]') AS INTEGER) ordinal,json_extract(value,'$[1]') district,CAST(key AS INTEGER) priority FROM json_each(?1))
 SELECT w.ordinal,w.priority,r.receipt_id receiptId,r.epoch_id epochId,r.epoch_at epochAt,r.manifest_id manifestId,r.source_identity_root sourceIdentityRoot,r.allocation_hash allocationHash,r.base_range_plan_hash baseRangePlanHash,r.append_tranche_id appendTrancheId,r.origin_district originDistrict,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal
 FROM wanted w JOIN world63_pop_compact_identity_review_v1 r ON r.epoch_id=?2 AND r.epoch_at=?3 AND r.origin_district=w.district AND w.ordinal BETWEEN r.first_ordinal AND r.last_ordinal
 JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id
 ORDER BY w.priority,r.receipt_id LIMIT 25`;
 // #1273's exact current approval SQL is supplied by the existing owner.
 // This additional final fence checks actual compact admission/initialization,
 // C38/tranche revocation, and the same live processed world, with no private
 // profile fields in the query result. All authorization facts remain model-only.
 const finalSQL=`SELECT 1 ok FROM world63_pop_compact_identity_review_v1 r
 JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id
 JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=p.state_id AND t.receipt_id=p.receipt_id AND t.state_hash=p.state_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.allocation_hash=r.allocation_hash AND m.range_plan_hash=r.base_range_plan_hash
 JOIN society_pop_append_tranche_scope v ON v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at AND v.c38_manifest_id=r.manifest_id
 JOIN society_pop_append_tranche_activations x ON x.tranche_id=v.tranche_id AND x.epoch_id=v.epoch_id AND x.epoch_at=v.epoch_at
 JOIN society_world w ON w.singleton=1
 WHERE r.receipt_id=? AND p.state_id=? AND p.state_hash=? AND p.source_digest=? AND t.tick_hash=? AND t.sequence=?
 AND r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.origin_district=? AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) z WHERE z.request_id=r.epoch_id AND z.world_ms=r.epoch_at)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=p.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=t.activity_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=v.tranche_id OR z.approval_id=x.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_tick_v1 z WHERE z.state_id=t.state_id AND z.sequence>t.sequence)`;
 // R1244 current segment is a distinct receipt owner. Once its schema is
 // explicitly identified by the source composer, never present a legacy
 // receipt as the latest activity when any newer-lane head exists.
 const legacyFinalSQL=finalSQL+(currentSegmentSchemaVerified===true?' AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_tick_v1 z WHERE z.state_id=t.state_id)':'');
 const currentFinalSQL=finalSQL.replaceAll('world63_pop_activity_tick_v1','world63_pop_current_activity_tick_v1').replace('world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=t.activity_approval_id','world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=t.activity_approval_id').replace('JOIN world63_c38_allocation_manifest m','JOIN world63_pop_current_activity_epoch_v1 y ON y.scope_id=t.activity_approval_id AND y.scope_digest=t.approval_hash\n JOIN world63_c38_allocation_manifest m');
 const collisionSQL=`WITH wanted AS(SELECT CAST(json_extract(value,'$[0]') AS INTEGER) ordinal,json_extract(value,'$[1]') cid FROM json_each(?1))
 SELECT w.ordinal FROM wanted w WHERE EXISTS(SELECT 1 FROM society_pop_members m WHERE (m.epoch_id=?2 AND m.epoch_at=?3 AND m.ordinal=w.ordinal) OR m.cid=w.cid)
 OR EXISTS(SELECT 1 FROM society_entities e WHERE e.kind IN ('people','npcs') AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=w.cid)
 OR EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.cid=w.cid)
 OR EXISTS(SELECT 1 FROM world63_c38_alias_index a WHERE (a.formal_cid=w.cid OR a.formal_ordinal=w.ordinal) AND (a.formal_cid<>w.cid OR a.formal_ordinal<>w.ordinal OR a.generation<>1 OR a.manifest_id<>?4))`;
 // Original R1244 initializer Z0 selection; exact range only. A generated
 // member registration or life-event revision can change these rows without
 // changing the current world frame. Recompute its ORIGINAL ordered digest
 // in the final receipt/revocation/collision batch, not from stale ticket p.
 const overlaySQL=`SELECT cm.ordinal,cm.cid,cm.generation,cm.revision,cm.state_hash,cm.source_kind
 FROM society_pop_members cm JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=? AND cm.epoch_id=r.epoch_id AND cm.epoch_at=r.epoch_at AND cm.ordinal BETWEEN r.first_ordinal AND r.last_ordinal ORDER BY cm.ordinal`;
 async function overlayOK(rows,p){
  if(!Array.isArray(rows)||rows.length>p.count)return false;
  const ordered=[];
  for(const r of rows){
   if(!N(r?.ordinal,p.firstOrdinal)||r.ordinal>p.lastOrdinal||ordered.length&&r.ordinal<=ordered[ordered.length-1][0]||
      !cid(r.cid)||r.generation!==1||!N(r.revision,1)||!H(r.state_hash)||r.source_kind!=='generated-npc')return false;
   ordered.push([r.ordinal,r.cid,r.generation,r.revision,r.state_hash]);
  }
  const bytes=new TextEncoder().encode(JSON.stringify(['formal-initial-simulation-overlay-v1',p.receiptId,ordered]));
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  return digest===p.currentOverlayDigest;
 }
 const approvalFields=['activityApprovalId','initializationApprovalId','approvalReceipt','policyId',...pins,'originDistrict','firstOrdinal','lastOrdinal','startWorldMs','endWorldMs','issuedRealMs','expiresRealMs'];
 const approvalStmt=(db,p,h)=>db.prepare(currentApprovalSQL).bind(p.stateId,p.receiptId,h.tickHash,h.sequence,p.stateHash,p.currentOverlayDigest,h.throughWorldMs,p.worldVersion,p.processedWorldMs,p.originDistrict,p.firstOrdinal,p.lastOrdinal);
 async function approvalOK(rows,p,h){
   if(!Array.isArray(rows)||rows.length!==1)return false;const a=rows[0];
   return same(a,p,pins)&&a.originDistrict===p.originDistrict&&a.policyId==='formal-population-daily-activity-v1'&&a.initializationApprovalId===p.initializationApprovalId&&H(a.approvalHash)&&await activityApprovalHash(pick(a,approvalFields))===a.approvalHash;
 }
 const partitionOK=(p,r,q)=>p?.ok===true&&p.contract==='formal-population-simulation-partition-v1'&&same(p,r,[...pins,'receiptId','originDistrict','firstOrdinal','lastOrdinal'])&&
 p.worldVersion===q.worldVersion&&p.processedWorldMs===q.processedWorldMs&&N(p.count,1)&&p.count<=512&&p.lastOrdinal-p.firstOrdinal+1===p.count&&
 H(p.stateId)&&H(p.stateHash)&&H(p.sourceDigest)&&H(p.currentOverlayDigest)&&p.rightsAuthority===false&&
 [p.initializedBitmap,p.adultBitmap,p.reservedOverlayBitmap,p.currentOverlayBitmap,p.activityBitmap].every(b=>b instanceof Uint8Array&&b.length===Math.ceil(p.count/8));
 const headOK=(h,p,q)=>h&&h.stateId===p.stateId&&h.receiptId===p.receiptId&&H(h.tickHash)&&N(h.sequence,1)&&h.projectionCurrent===true&&
 h.currentWorldVersion===q.worldVersion&&h.currentProcessedWorldMs===q.processedWorldMs&&h.currentOverlayDigest===p.currentOverlayDigest&&
 N(h.throughWorldMs,p.initializationWorldMs+1)&&h.throughWorldMs<=q.processedWorldMs&&q.processedWorldMs-h.throughWorldMs<=86400000&&
 N(h.worldVersion,1)&&h.worldVersion<=q.worldVersion&&h.formalPresence===false&&h.rightsAuthority===false;
 const currentHeadOK=(h,p,q)=>currentSegmentSchemaVerified===true&&h?.source==='formal-current-segment-selected-head-v1'&&h.simulationOnly===true&&H(h.scopeDigest)&&headOK(h,p,q);
 const sameCurrent=(a,b)=>same(a,b,['source','scopeDigest','stateId','receiptId','tickHash','sequence','throughWorldMs','worldVersion','currentWorldVersion','currentProcessedWorldMs','currentOverlayDigest']);
 const getCurrent=async(env,q,ps,deadline)=>{
  if(currentSegmentSchemaVerified!==true||typeof readCurrentModelHeads!=='function'||!ps.length)return new Map();
  try{const r=await readCurrentModelHeads(env,ps,q,deadline);return r instanceof Map?r:new Map()}catch{return new Map()}
 };
 const rowOK=r=>r&&H(r.receiptId)&&pins.slice(2).every(k=>H(r[k]))&&S(r.originDistrict)&&N(r.firstOrdinal,1)&&N(r.lastOrdinal,r.firstOrdinal)&&r.lastOrdinal-r.firstOrdinal<512;
 async function read(env,q,plans,deadline){
  if(!available(env)||!validScope(q)||!validPlans(plans,q)||!plans.length||!within(deadline))return null;
  try{
   const db=env.XILE_DB,wanted=plans.map(p=>[p.ordinal,p.originDistrict]);
   const rows=(await db.prepare(lookupSQL).bind(JSON.stringify(wanted),q.epochId,q.epochAt).all())?.results;
   if(!Array.isArray(rows)||rows.length>24||!within(deadline))return null;
   const byOrdinal=new Map();for(const r of rows){if(!rowOK(r)||!same(r,q,['epochId','epochAt']))return null;const a=byOrdinal.get(r.ordinal)??[];a.push(r);byOrdinal.set(r.ordinal,a)}
   const byReceipt=new Map(),chosen=new Map();
   for(const p of plans){const rs=byOrdinal.get(p.ordinal);if(rs?.length!==1)continue;const r=rs[0];if(r.originDistrict!==p.originDistrict||p.ordinal<r.firstOrdinal||p.ordinal>r.lastOrdinal)continue;
    if(!byReceipt.has(r.receiptId)&&byReceipt.size>=4)continue;
    byReceipt.set(r.receiptId,r);chosen.set(p.ordinal,{plan:p,record:r});}
   if(!chosen.size)return null;const requests=[...byReceipt.values()];
   // A stable common C38 source scope is required for the selected partitions.
   if(!requests.every(r=>same(r,requests[0],pins)))return null;
   if(!within(deadline))return null;
   const c38=await loadC38();if(!within(deadline)||typeof c38?.readFormalC38Bridge!=='function'||typeof c38.identityBridgeAuthority!=='symbol')return null;
   // Same request only, one fresh verified archive summary shared among real
   // partition reads (as in the existing committed local scene reader).
   let summary;
   const scopedC38={identityBridgeAuthority:c38.identityBridgeAuthority,async readFormalC38Bridge(e){
    if(e!==env||!within(deadline))return null;
    summary??=Promise.resolve().then(async()=>{const b=await c38.readFormalC38Bridge(env);return b?.bridge?.readVerifiedManifestSummary(c38.identityBridgeAuthority)}).catch(()=>null);
    const s=await summary;return s?{bridge:{readVerifiedManifestSummary:async a=>a===c38.identityBridgeAuthority&&within(deadline)?s:null}}:null;
   }};
   const state=createState({c38:scopedC38,readApprovedInitializationScope:async()=>null}),parts=new Map();
   const loaded=await Promise.all(requests.map(async r=>await state.readInitializedPartition(env,pick(r,[...pins,'receiptId']),stateAuthority)));
   if(!within(deadline))return null;
   for(let i=0;i<requests.length;i++){const p=loaded[i];if(partitionOK(p,requests[i],q))parts.set(p.receiptId,p)}
   const scheduler=createScheduler({readInitializedPartition:async(e,r)=>e===env&&within(deadline)?parts.get(r.receiptId)??null:null});
   const heads=new Map(),ps=[...parts.values()];
   const current=await getCurrent(env,q,ps,deadline);
   for(const p of ps){const h=current.get(p.stateId);if(currentHeadOK(h,p,q))heads.set(p.receiptId,h)}
   const oldParts=ps.filter(p=>!heads.has(p.receiptId));
   const hs=await Promise.all(oldParts.map(p=>scheduler.readPartitionHead(env,pick(p,[...pins,'receiptId']),activityAuthority)));
   if(!within(deadline))return null;
   const valid=oldParts.flatMap((p,i)=>headOK(hs[i],p,q)?[{p,h:hs[i]}]:[]);
   if(valid.length){const approvals=await db.batch(valid.map(({p,h})=>approvalStmt(db,p,h)));
    if(!within(deadline)||approvals?.length!==valid.length)return null;
    for(let i=0;i<valid.length;i++){const {p,h}=valid[i];if(await approvalOK(approvals[i]?.results,p,h))heads.set(p.receiptId,h)}}
   const candidates=[];
   for(const {plan,record} of chosen.values()){
    const p=parts.get(record.receiptId),h=heads.get(record.receiptId);if(!p||!h||p.baselineCity!==plan.originCity)continue;
    const i=plan.ordinal-p.firstOrdinal;if(!bit(p.initializedBitmap,i)||bit(p.reservedOverlayBitmap,i)||bit(p.currentOverlayBitmap,i)||!bit(p.activityBitmap,i))continue;
    const canonical=await generatedCid({...q,ordinal:plan.ordinal});if(canonical!==plan.registeredCid)continue;
    const intent=modelDailyActivity(plan.ordinal,bit(p.adultBitmap,i),p.sourceObservedWorldMs,h.throughWorldMs);
    if(!names.includes(intent?.modelIntent)||intent.simulationOnly!==true||intent.formalPresence!==false||intent.rightsAuthority!==false)continue;
    candidates.push({ordinal:plan.ordinal,cid:canonical,p,h,activity:label(intent.modelIntent,h.throughWorldMs,q.processedWorldMs)});
   }
   if(!within(deadline)||!candidates.length)return null;
   const ticket=Object.freeze({});brands.set(ticket,{env,q:{...q},candidates});return ticket;
  }catch{return null}
 }
 // Confirm after the original final authenticated viewport/occupied/append
 // checks, and only for an identical current world. All output is minimized;
 // no CID, range/receipt/tick ID, coordinates, source PN, or private history
 // (the original scene already returns its own public visual identifier).
 async function confirm(env,q,plans,ticket,deadline){
  const out=empty(plans),old=brands.get(ticket);if(ticket)brands.delete(ticket);
  if(!available(env)||!validScope(q)||!validPlans(plans,q)||!old||old.env!==env||!same(old.q,q,scopeKeys)||!within(deadline))return out;
  try{
   const db=env.XILE_DB,remaining=new Map(plans.map(p=>[p.ordinal,p])),cs=old.candidates.filter(c=>remaining.get(c.ordinal)?.registeredCid===c.cid);
   if(!cs.length)return out;const ps=[...new Map(cs.map(c=>[c.p.stateId,c])).values()];
   const currentParts=ps.filter(({p,h})=>currentHeadOK(h,p,q)),current=await getCurrent(env,q,currentParts.map(({p})=>p),deadline);
   // No fallback to an older owner when the current head changes or a
   // current scope is revoked. Current proof is read again before the same
   // final exact identity/overlay/official frame fence.
   const checked=ps.filter(({p,h})=>!currentHeadOK(h,p,q)||currentHeadOK(current.get(p.stateId),p,q)&&sameCurrent(h,current.get(p.stateId)));
   if(!within(deadline)||!checked.length||checked.length>4)return out;
   const checks=[];
   const binds=({p,h})=>[p.receiptId,p.stateId,p.stateHash,p.sourceDigest,h.tickHash,h.sequence,q.epochId,q.epochAt,p.manifestId,p.originDistrict,q.worldVersion,q.processedWorldMs];
   const rows=await db.batch([db.prepare(collisionSQL).bind(JSON.stringify(cs.map(c=>[c.ordinal,c.cid])),q.epochId,q.epochAt,cs[0].p.manifestId),
    ...checked.flatMap(c=>{const isCurrent=currentHeadOK(c.h,c.p,q),stmts=[db.prepare(isCurrent?currentFinalSQL:legacyFinalSQL).bind(...binds(c)),db.prepare(overlaySQL).bind(c.p.receiptId)];if(!isCurrent)stmts.push(approvalStmt(db,c.p,c.h));checks.push({c,isCurrent});return stmts})]);
   if(!within(deadline)||env.XILE_DB!==db||rows?.length!==1+checks.reduce((n,x)=>n+(x.isCurrent?2:3),0)||!Array.isArray(rows[0]?.results))return out;
   const denied=new Set(rows[0].results.map(x=>x.ordinal)),verified=new Set();let offset=1;
   for(const {c,isCurrent} of checks){
    const {p,h}=c,f=rows[offset++]?.results,o=rows[offset++]?.results,a=isCurrent?true:await approvalOK(rows[offset++]?.results,p,h);
    if(f?.length===1&&f[0].ok===1&&a&&await overlayOK(o,p))verified.add(p.stateId);
   }
   if(!within(deadline)||env.XILE_DB!==db)return out;
   for(const c of cs)if(!denied.has(c.ordinal)&&verified.has(c.p.stateId))out.set(c.ordinal,c.activity);
   return out;
  }catch{return out}
 }
 return Object.freeze({read,confirm});
}

// Private compiled-host linkage only. Existing current owner supplies the
// closure; selected scene renderer receives only its bounded selected heads,
// never the original authority token or mutation owner. No public route.
export function createSelectedCurrentActivityPrivateBinding(){
 let source=null;
 return Object.freeze({
  bindPrivateSelectedCurrentSceneReader(read){if(source||typeof read!=='function')return false;source=read;return true;},
  readCurrentModelHeads(env,parts,frame,deadline){return source?source(env,parts,frame,deadline):Promise.resolve(new Map())}
 });
}
