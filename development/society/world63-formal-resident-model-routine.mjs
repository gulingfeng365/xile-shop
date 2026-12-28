// Exact owner-selected, read-only original model routine label. The #1316
// anonymous reference is NOT this formal resident's identity, family or job.
// Separate current C38 admission proof, sealed model evidence, and actual
// compact simulation receipt; no actual attendance/position/economic rights.
export const formalResidentRoutineFeed='formal-resident-model-routine-v1';
export const formalResidentRoutineAuthority=Symbol('private exact owner resident model reference');
const sourceCommit='79767f5394c1d64939ad17af81202a39cef624ec',mode='owner-approved-formal-resident-model-reference-v1';
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=128,N=(x,m=0,M=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=m&&x<=M,same=(a,b,k)=>k.every(v=>a?.[v]===b?.[v]);
const fields=['mode','verified','viewerUid','epochId','epochAt','ordinal','cid','generation','originDistrict','manifestId','modelSource','archiveRoot','referenceBasis','mappingDigest','approvalReceipt','issuedRealMs','expiresRealMs','modelOnly','authorizesIdentityAssignment','authorizesActualActivity'];
const identityFields=['epochId','epochAt','ordinal','cid','generation','originDistrict','manifestId','materialized','overlayRevision','admissionSource'];
const strict=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),v=>v.toString(16).padStart(2,'0')).join('');
export const formalResidentModelReferenceDigest=p=>sha([mode,sourceCommit,p.viewerUid,p.epochId,p.epochAt,p.ordinal,p.cid,p.generation,p.originDistrict,p.manifestId,p.archiveRoot,p.referenceBasis,p.approvalReceipt,p.issuedRealMs,p.expiresRealMs]);
const labels=Object.freeze({rest:'休息／居家（模型）',travel:'出行（模型）',work:'职业活动（模型）',learning:'学习（模型）',seeking:'求职（模型）',provisioning:'生活采购（模型）',meal:'餐食活动（模型）',social:'家庭／社交活动（模型）'});
const flags={modelOnly:true,actualActivityVerified:false,authorizesIdentityAssignment:false,authorizesActualActivity:false,authorizesAttendance:false,authorizesEmployment:false,authorizesProperty:false,authorizesPurchase:false,writes:0};
const unavailable=code=>({ok:false,code,...flags});
async function validPin(p,uid,env,now){
 return Object.isFrozen(p)&&strict(p,fields)&&p.mode===mode&&p.verified===true&&p.viewerUid===uid&&uid===env?.XILE_OWNER_UID&&K(uid)&&K(p.epochId)&&N(p.epochAt,1)&&N(p.ordinal,1,25000000)&&K(p.cid)&&p.generation===1&&K(p.originDistrict)&&H(p.manifestId)&&p.modelSource===sourceCommit&&H(p.archiveRoot)&&p.referenceBasis==='explicit-anonymous-opening-reference-only'&&H(p.mappingDigest)&&K(p.approvalReceipt)&&N(p.issuedRealMs)&&N(p.expiresRealMs,p.issuedRealMs+1)&&p.expiresRealMs-p.issuedRealMs<=21600000&&now>=p.issuedRealMs&&now<p.expiresRealMs&&p.modelOnly===true&&p.authorizesIdentityAssignment===false&&p.authorizesActualActivity===false&&await formalResidentModelReferenceDigest(p)===p.mappingDigest;
}
// Read exact currently approved unified generated population/C38; never
// materialize, index an alias, register or consult browser-generated CID.
export function createCurrentFormalRoutineIdentityReader({generated,c38}={}){
 return async function read(env,p){
  if(!env?.XILE_DB?.prepare||typeof generated?.readUnifiedGeneratedAdmission!=='function'||!generated.unifiedGeneratedAdmissionAuthority||typeof c38?.readFormalC38Bridge!=='function'||!c38.identityBridgeAuthority)return null;
  try{
   const a=await generated.readUnifiedGeneratedAdmission(env.XILE_DB,{epochId:p.epochId,epochAt:p.epochAt,ordinal:p.ordinal,originDistrict:p.originDistrict,generation:p.generation},generated.unifiedGeneratedAdmissionAuthority),b=await c38.readFormalC38Bridge(env);
   if(!a||a.formalRangeAdmitted!==true||a.registeredRangeAdmitted!==true||a.materializationOpen!==true||a.sourceKind!=='generated-npc'||a.epochId!==p.epochId||a.epochAt!==p.epochAt||a.ordinal!==p.ordinal||a.originDistrict!==p.originDistrict||a.registeredCid!==p.cid||a.registeredGeneration!==p.generation||typeof a.materialized!=='boolean'||a.materialized&&(!N(a.overlayRevision,1)||!a.current||a.current.lifeState==='deceased')||!['first-batch-range-v1','append-only-tranche-v1'].includes(a.admissionSource)||b?.manifestId!==p.manifestId||!b.bridge?.lookup)return null;
   const c=await b.bridge.lookup({formalOrdinal:p.ordinal},c38.identityBridgeAuthority);
   if(c?.admitted!==true||c.formalOrdinal!==p.ordinal||c.formalCid!==p.cid||c.generation!==p.generation||c.originDistrict!==p.originDistrict||c.manifestId!==p.manifestId||c.materialized!==a.materialized||c.aliasOnly!==true||c.authorizesAssets!==false||c.authorizesEmployment!==false)return null;
   return Object.freeze({verified:true,source:'current-c38-formal-generated-admission-v1',epochId:p.epochId,epochAt:p.epochAt,ordinal:p.ordinal,cid:p.cid,generation:p.generation,originDistrict:p.originDistrict,manifestId:p.manifestId,materialized:a.materialized,overlayRevision:a.overlayRevision??null,admissionSource:a.admissionSource});
  }catch{return null}
 };
}
export const formalResidentCompactModelEvidenceSQL=`SELECT i.state_id stateId,t.sequence,t.tick_hash tickHash,t.through_world_ms throughWorldMs,
 ((instr('0123456789abcdef',lower(substr(hex(i.initialized_bitmap),2*CAST((?4-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (?4-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1)&(1<<((?4-r.first_ordinal)%4)))<>0 initialized,
 ((instr('0123456789abcdef',lower(substr(hex(i.reserved_overlay_bitmap),2*CAST((?4-r.first_ordinal)/8 AS INTEGER)+CASE WHEN (?4-r.first_ordinal)%8<4 THEN 2 ELSE 1 END,1)))-1)&(1<<((?4-r.first_ordinal)%4)))<>0 reserved,
 EXISTS(SELECT 1 FROM json_each(t.current_overlay_ordinals) WHERE value=?4) overlay
 FROM world63_pop_compact_identity_review_v1 r
 JOIN world63_pop_initial_simulation_partition_v1 i ON i.receipt_id=r.receipt_id
 JOIN world63_pop_simulation_admission_v1 ad ON ad.receipt_id=r.receipt_id
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.range_plan_hash=r.base_range_plan_hash AND m.allocation_hash=r.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at
 LEFT JOIN world63_pop_activity_tick_v1 t ON t.state_id=i.state_id AND t.sequence=(SELECT MAX(z.sequence) FROM world63_pop_activity_tick_v1 z WHERE z.state_id=i.state_id) AND t.receipt_id=i.receipt_id AND t.state_hash=i.state_hash
 LEFT JOIN world63_pop_activity_approval_v1 ap ON ap.activity_approval_id=t.activity_approval_id AND ap.approval_hash=t.approval_hash AND ap.epoch_id=r.epoch_id AND ap.epoch_at=r.epoch_at AND ap.manifest_id=r.manifest_id AND ap.origin_district=r.origin_district AND ap.source_identity_root=r.source_identity_root AND ap.allocation_hash=r.allocation_hash AND ap.base_range_plan_hash=r.base_range_plan_hash AND ap.append_tranche_id=r.append_tranche_id AND ?4 BETWEEN ap.first_ordinal AND ap.last_ordinal
 WHERE r.epoch_id=?1 AND r.epoch_at=?2 AND r.origin_district=?3 AND ?4 BETWEEN r.first_ordinal AND r.last_ordinal AND r.manifest_id=?5
 AND (t.tick_hash IS NULL OR ap.approval_hash IS NOT NULL)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=i.initialization_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=t.activity_approval_id)
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=v.tranche_id) LIMIT 2`;
export async function readCompactModelEvidence(env,p){
 const unknown={status:'not-verified',modelOnly:true,actualActivityVerified:false};
 try{
  const r=await env.XILE_DB.prepare(formalResidentCompactModelEvidenceSQL).bind(p.epochId,p.epochAt,p.originDistrict,p.ordinal,p.manifestId).all();
  if(r?.success!==true||!Array.isArray(r.results)||r.results.length!==1)return unknown;const x=r.results[0];
  if(!H(x.stateId)||![0,1].includes(x.initialized)||![0,1].includes(x.reserved)||![0,1].includes(x.overlay))return unknown;
  if(x.reserved===1||x.overlay===1||p.materialized===true)return {status:'canonical-overlay-separate-owner',modelOnly:true,actualActivityVerified:false};
  if(x.initialized!==1)return unknown;
  if(!H(x.tickHash)||!N(x.sequence,1)||!N(x.throughWorldMs,p.epochAt))return {status:'compact-initialized-no-verified-tick',modelOnly:true,actualActivityVerified:false};
  return {status:'durable-compact-model-history',sequence:x.sequence,committedThroughWorldMs:x.throughWorldMs,modelOnly:true,actualActivityVerified:false};
 }catch{return unknown}
}
function modelProjection(r,p){
 if(r?.ok!==true||r.source!=='original-sealed-national-model-routine-v1'||r.modelSource!==sourceCommit||r.root!==p.archiveRoot||r.epochId!==p.epochId||r.epochAt!==p.epochAt||r.district!==p.originDistrict||r.mappingDigest!==p.mappingDigest||!N(r.sealedDay,1)||!H(r.sealDigest)||!['anonymous-opening-position-reference','anonymous-unclassified-slot-reference'].includes(r.referenceBasis)||r.modelOnly!==true||r.actualAssignment!==false||r.authorizesIdentityAssignment!==false||r.authorizesActualActivity!==false||r.writes!==0||!Array.isArray(r.blocks)||!r.blocks.length||r.blocks.length>32)return null;
 let minute=0;const blocks=[];
 for(const b of r.blocks){if(!strict(b,['startMinute','endMinute','category'])||b.startMinute!==minute||!N(b.endMinute,minute+1,1440)||!Object.hasOwn(labels,b.category))return null;minute=b.endMinute;blocks.push({startMinute:b.startMinute,endMinute:b.endMinute,label:labels[b.category]})}
 return minute===1440?{status:'verified-last-sealed-reference',label:'原匿名人口模型参考日程（非本人的正式生活记录）',sealedModelDay:r.sealedDay,referenceBasis:r.referenceBasis==='anonymous-opening-position-reference'?'原开局职业占位参考（不证明任职）':'原匿名未分类槽参考（不证明身份）',blocks}:null;
}
export function createFormalResidentModelRoutineOwner({pin,authorize,readCurrentIdentity,readModelRoutine,readCompact=readCompactModelEvidence,now=Date.now}={}){
 return async function read(request,env,authority){
  if(authority!==formalResidentRoutineAuthority||!request||request.method!=='GET'||typeof authorize!=='function'||typeof readCurrentIdentity!=='function'||typeof readModelRoutine!=='function'||typeof readCompact!=='function'||env?.WORLD63_FORMAL_RESIDENT_MODEL_ROUTINE!==mode||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1')return unavailable('not-open');
  try{
   const uid=await authorize(request,env);if(typeof uid!=='string'||!await validPin(pin,uid,env,now()))return unavailable('owner-reference-scope-unavailable');
   const i=await readCurrentIdentity(env,pin);if(i?.verified!==true||!same(i,pin,['epochId','epochAt','ordinal','cid','generation','originDistrict','manifestId']))return unavailable('formal-resident-identity-unverified');
   let compact=null,model=null;try{compact=await readCompact(env,i)}catch{}
   try{model=await readModelRoutine(env,{modelSource:sourceCommit,root:pin.archiveRoot,epochId:pin.epochId,epochAt:pin.epochAt,district:pin.originDistrict,referenceOrdinal:pin.ordinal,mappingDigest:pin.mappingDigest})}catch{}
   const projection=modelProjection(model,pin),fresh=await readCurrentIdentity(env,pin),actor=await authorize(request,env);
   if(actor!==uid||!await validPin(pin,actor,env,now())||fresh?.verified!==true||!same(i,fresh,identityFields))return unavailable('formal-resident-reference-changed');
   // Only whitelisted labels. No raw CID/ordinal, private model slot, household,
   // coordinates, financial amounts, employment/attendance or service keys.
   const compactSafe={status:['durable-compact-model-history','compact-initialized-no-verified-tick','canonical-overlay-separate-owner'].includes(compact?.status)?compact.status:'not-verified',modelOnly:true,actualActivityVerified:false};
   if(compactSafe.status==='durable-compact-model-history'&&N(compact.sequence,1)&&N(compact.committedThroughWorldMs,pin.epochAt)){compactSafe.sequence=compact.sequence;compactSafe.committedThroughWorldMs=compact.committedThroughWorldMs}
   return {ok:true,source:'formal-resident-model-reference-read-v1',formalAdmissionVerified:true,formalAdmissionKind:i.admissionSource,materialized:i.materialized,compactModelHistory:compactSafe,referenceModel:projection??{status:'sealed-reference-not-verified',label:'原匿名模型封存日尚未核验',blocks:[]},actualActivityStatus:'not-verified-by-this-reader',...flags};
  }catch{return unavailable('resident-model-reference-read-unavailable')}
 };
}
function esc(s){return String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))}
const compactLabels={'durable-compact-model-history':'已有紧凑模型活动持久回执（不是实际出行或到岗）','compact-initialized-no-verified-tick':'紧凑模拟初始状态已核验，活动回执尚未核验','canonical-overlay-separate-owner':'正式角色状态由原独立业务系统维护','not-verified':'紧凑模型活动尚未核验'};
const minute=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, Accept','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
export function createFormalResidentModelRoutineGateway(options){
 const read=createFormalResidentModelRoutineOwner(options);
 return async(request,env)=>{
  const u=new URL(request.url);if(u.pathname!=='/api/world/world63/society'||u.searchParams.get('feed')!==formalResidentRoutineFeed||u.searchParams.getAll('feed').length!==1||[...u.searchParams.keys()].length!==1||request.method!=='GET'||request.headers.get('Sec-Fetch-Site')==='cross-site')return Response.json({ok:false,code:'not-found'},{status:404,headers});
  const r=await read(request,env,formalResidentRoutineAuthority);if(!r.ok)return Response.json(r,{status:404,headers});
  if(!request.headers.get('Accept')?.includes('text/html'))return Response.json(r,{headers});
  const m=r.referenceModel,c=r.compactModelHistory,list=m.blocks.map(b=>'<li>'+minute(b.startMinute)+'–'+minute(b.endMinute)+'　'+esc(b.label)+'</li>').join('');
  return new Response('<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>人口模型参考</title><h1>已核验正式准入的居民：独立模型参考</h1><p>正式准入身份已核验；本页不证明本人的家庭、位置、任职、工资、消费或实际出行。</p><h2>'+esc(m.label)+'</h2><p>'+esc(m.status==='verified-last-sealed-reference'?'原模型封存第 '+m.sealedModelDay+' 日；'+m.referenceBasis:'尚无可核验的最后完整封存日')+'</p><ul>'+list+'</ul><h2>现有紧凑模拟历史</h2><p>'+esc(compactLabels[c.status])+'</p><p>实际行为证据：本页未核验。</p></html>',{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
 };
}
