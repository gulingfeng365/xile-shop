// Protected owner-only initial simulation control. Default OFF; no public
// bootstrap, legal/lifecycle facts, authority creation, or actual data writes
// except separately approved immutable baseline and controller receipts.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {previousWindows,makeNationalQualificationRanges} from './world63-pop-national-600k-ranges.mjs';
import {compactIdentityReviewScopeHash,readCompactIdentityReviewLiveScope,formalCompactIdentityReviewAuthority} from './world63-pop-compact-identity-review.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority,formalInitializationApprovalHash,initialSimulationPolicyId} from './world63-pop-initial-simulation-state.mjs';
export const formalPopulationInitializationFeed='occupation-population-formal-initial-simulation-control';
const mode='formal-pop-initialization-control-v1',max=600000,host='https://xn--fjqs1p.shop',path='/api/world/world63/society';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const rf=['originDistrict','firstOrdinal','lastOrdinal','campaignId','approvalId'];
const mf=['mode','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs',...pins,'approvedCount','ranges','scopeDigest'];
const renewalFields=['priorScopeDigest','renewalApprovalReceipt'],immutableFields=mf.filter(k=>!['scopeDigest','issuedRealMs','expiresRealMs','ranges'].includes(k));
const nationalWireKind='formal-init-national-600k-compact-v1',wireFields=m=>[...keys(m).filter(k=>k!=='ranges'),'wireKind','rangeDigest'];
const pf=['verified','verifiedFormalDatabase','scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs'];
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]),strict=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===k.length&&k.every(f=>Object.hasOwn(x,f));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join(''),ds=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const row=(db,s,...a)=>db.prepare(s).bind(...a).first();
const bits={formalSimulationInitializationOnly:true,canonicalMemberWrites:0,actualActiveResidentsAdded:0,actualEmploymentAdded:0,lifeEventsAdded:0,assetWrites:0,occupancyWrites:0,rightsAuthority:false};
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',Vary:'Cookie'};
const response=(v,status=200)=>Response.json({...v,...bits},{status,headers}),deny=(code,status=409,extra={})=>response({...extra,ok:false,code,continueAllowed:false},status);
const isRenewal=m=>!!m&&renewalFields.every(k=>Object.hasOwn(m,k)),keys=m=>isRenewal(m)?[...mf,...renewalFields]:mf,pinKeys=m=>isRenewal(m)?[...pf,...renewalFields]:pf;
const active=(m,t)=>N(t)&&m.issuedRealMs<=t&&t<m.expiresRealMs,cmp=(a,b)=>a.originDistrict<b.originDistrict?-1:a.originDistrict>b.originDistrict?1:a.firstOrdinal-b.firstOrdinal;
export function makeNationalInitializationRanges(previousWindows,newRanges){
 if(!Array.isArray(previousWindows)||previousWindows.length!==23||!Array.isArray(newRanges)||newRanges.length!==296)throw Error('exact national union prerequisites');
 const prior=previousWindows.map(([originDistrict,firstOrdinal,lastOrdinal])=>({originDistrict,firstOrdinal,lastOrdinal,campaignId:null,approvalId:null}));
 if(prior.reduce((n,r)=>n+r.lastOrdinal-r.firstOrdinal+1,0)!==32256||newRanges.reduce((n,r)=>n+r.lastOrdinal-r.firstOrdinal+1,0)!==567744)throw Error('exact national union conservation');
 const ranges=[...prior,...newRanges.map(r=>Object.fromEntries(rf.map(k=>[k,r[k]])))].sort(cmp);
 validateRanges(ranges,600000);return Object.freeze(ranges.map(Object.freeze));
}
function validateRanges(ranges,count){
 if(!Array.isArray(ranges)||!ranges.length||ranges.length>1024||!N(count)||count<1||count>max)throw Error('invalid approved ranges');
 let total=0;
 for(let i=0;i<ranges.length;i++){const r=ranges[i],d=ds.get(r?.originDistrict);
  if(!strict(r,rf)||!d||!N(r.firstOrdinal)||!N(r.lastOrdinal)||r.firstOrdinal<d.ordinalFirst||r.lastOrdinal>d.ordinalLast||r.lastOrdinal<r.firstOrdinal||!((r.campaignId===null&&r.approvalId===null)||(K(r.campaignId)&&K(r.approvalId)))||i&&(cmp(ranges[i-1],r)>=0||ranges[i-1].originDistrict===r.originDistrict&&ranges[i-1].lastOrdinal>=r.firstOrdinal))throw Error('invalid or overlapping scope');
  total+=r.lastOrdinal-r.firstOrdinal+1;
 }
 if(total!==count||count===600000&&new Set(ranges.map(r=>r.originDistrict)).size!==296)throw Error('approved coverage mismatch');
}
export async function initializationScopeDigest(m){return sha([mode,...mf.filter(k=>!['mode','scopeDigest','ranges'].includes(k)).map(k=>m[k]),m.ranges.map(r=>rf.map(k=>r[k])),...(isRenewal(m)?renewalFields.map(k=>m[k]):[])])}
// Compact production Worker binding: range payload reconstructed from exact
// #968 static source. Full historical logical manifest/digest unchanged.
export async function nationalInitializationRangeDigest(ranges=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges())){
 return sha(['formal-initial-national-600k-exact-union-v1',ranges.map(r=>rf.map(k=>r[k]))]);
}
export async function encodeNationalInitializationScope(m){
 if(!strict(m,keys(m))||m.approvedCount!==600000||await initializationScopeDigest(m)!==m.scopeDigest)throw Error('exact logical national initialization scope required');
 const expected=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges()),rangeDigest=await nationalInitializationRangeDigest(expected);
 if(await nationalInitializationRangeDigest(m.ranges)!==rangeDigest||JSON.stringify(m.ranges.map(r=>rf.map(k=>r[k])))!==JSON.stringify(expected.map(r=>rf.map(k=>r[k]))))throw Error('exact national range union changed');
 const wire={...Object.fromEntries(keys(m).filter(k=>k!=='ranges').map(k=>[k,m[k]])),wireKind:nationalWireKind,rangeDigest};
 const scopeText=JSON.stringify(wire),scopeTextBytes=new TextEncoder().encode(scopeText).length;
 if(scopeTextBytes>5000)throw Error('compact Worker binding exceeds limit');
 return {scopeText,scopeTextBytes,rangeDigest};
}
export async function parseInitializationScope(raw,now=Date.now()){
 if(typeof raw!=='string'||raw.length>200000||raw==='disabled')return null;
 try{let m=JSON.parse(raw);if(m?.wireKind!==undefined){if(!strict(m,wireFields(m))||m.wireKind!==nationalWireKind||m.approvedCount!==600000||new TextEncoder().encode(raw).length>5000||!H(m.rangeDigest))return null;const ranges=makeNationalInitializationRanges(previousWindows,makeNationalQualificationRanges());if(await nationalInitializationRangeDigest(ranges)!==m.rangeDigest)return null;const wire=m;m=Object.fromEntries(keys(wire).map(k=>[k,k==='ranges'?ranges:wire[k]]))}if(!strict(m,keys(m))||isRenewal(m)&&(!H(m.priorScopeDigest)||!K(m.renewalApprovalReceipt)||m.renewalApprovalReceipt===m.initializationApprovalReceipt||m.renewalApprovalReceipt===m.migrationApprovalReceipt)||m.mode!==mode||!K(m.jobId)||!H(m.formalDatabaseHash)||!K(m.migrationApprovalReceipt)||!K(m.initializationApprovalReceipt)||m.migrationApprovalReceipt===m.initializationApprovalReceipt||!N(m.issuedRealMs)||!N(m.expiresRealMs)||m.expiresRealMs-m.issuedRealMs>6*3600000||!active(m,now)||!K(m.epochId)||!N(m.epochAt)||m.epochAt<1||!pins.slice(2).every(k=>H(m[k]))||!H(m.scopeDigest))return null;
 validateRanges(m.ranges,m.approvedCount);if(await initializationScopeDigest(m)!==m.scopeDigest)return null;
 return Object.freeze({...m,ranges:Object.freeze(m.ranges.map(Object.freeze))})
 }catch{return null}
}
export async function makeInitializationPlan(m){
 validateRanges(m.ranges,m.approvedCount);const scopeHash=await compactIdentityReviewScopeHash(m);if(!scopeHash)throw Error('invalid identity scope');
 const list=[];for(const r of m.ranges)for(let n=r.firstOrdinal;n<=r.lastOrdinal;n+=512){const count=Math.min(512,r.lastOrdinal-n+1);list.push({...r,firstOrdinal:n,lastOrdinal:n+count-1,count})}
 const slots=await Promise.all(list.map(async r=>{const receiptId=await sha(['formal-compact-review-slice-v1',scopeHash,r.originDistrict,r.firstOrdinal,r.count]),mask=new Uint8Array(Math.ceil(r.count/8)).fill(255);if(r.count%8)mask[mask.length-1]=(1<<(r.count%8))-1;
  const a={initializationApprovalId:m.jobId,receiptId,approvalReceipt:m.initializationApprovalReceipt,policyId:initialSimulationPolicyId,targetKind:'explicit-approved-national-range',selectionBitmapHex:Array.from(mask,x=>x.toString(16).padStart(2,'0')).join(''),selectedCount:r.count};a.approvalHash=await formalInitializationApprovalHash(a);return Object.freeze({...r,...a,mask,verified:true})}));
 if(new Set(slots.map(r=>r.receiptId)).size!==slots.length||slots.reduce((n,s)=>n+s.count,0)!==m.approvedCount)throw Error('receipt conservation');
 return Object.freeze(slots);
}
// Exact durable receipt union only. Prior windows have no guessed campaign
// IDs: active recorded campaign/admission joins resolve authority for them.
const snapshotSQL=`WITH wanted AS (SELECT json_extract(value,'$[0]') receipt_id,json_extract(value,'$[1]') district,json_extract(value,'$[2]') first_ordinal,json_extract(value,'$[3]') n,json_extract(value,'$[4]') campaign,json_extract(value,'$[5]') approval,json_extract(value,'$[6]') init_hash FROM json_each(?1))
 SELECT w.receipt_id,w.n,r.receipt_id reviewed,a.receipt_id admitted,b.state_id,b.initialized_count,b.reserved_count,b.initialization_approval_id,b.initialization_approval_hash AS state_approval_hash,
 i.approval_hash AS init_approval_hash,
 CASE WHEN r.receipt_id IS NOT NULL AND r.epoch_id=?2 AND r.epoch_at=?3 AND r.manifest_id=?4 AND r.source_identity_root=?5 AND r.allocation_hash=?6 AND r.base_range_plan_hash=?7 AND r.append_tranche_id=?8 AND r.origin_district=w.district AND r.first_ordinal=w.first_ordinal AND r.last_ordinal=w.first_ordinal+w.n-1 AND r.reviewed_count=w.n AND (w.campaign IS NULL OR w.campaign=r.campaign_id) AND (w.approval IS NULL OR w.approval=a.approval_id) AND sa.approval_id IS NOT NULL AND c.campaign_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id) THEN 1 ELSE 0 END eligibility_active
 FROM wanted w LEFT JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=w.receipt_id LEFT JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id
 LEFT JOIN world63_pop_compact_review_campaign_v1 c ON c.campaign_id=r.campaign_id AND c.campaign_hash=r.campaign_hash AND c.origin_district=r.origin_district
 LEFT JOIN world63_pop_simulation_admission_approval_v1 sa ON sa.approval_id=a.approval_id AND sa.approval_hash=a.approval_hash AND sa.origin_district=r.origin_district AND sa.campaign_id=r.campaign_id AND sa.campaign_hash=r.campaign_hash
 LEFT JOIN world63_pop_initial_simulation_partition_v1 b ON b.receipt_id=w.receipt_id LEFT JOIN world63_pop_initial_simulation_approval_v1 i ON i.receipt_id=w.receipt_id AND i.initialization_approval_id=?9 AND i.approval_hash=w.init_hash`;
const jobSQL='SELECT * FROM world63_pop_initial_simulation_job_v1 WHERE job_id=?';
const globalRevocationSQL=`SELECT (SELECT count(*) FROM world63_pop_initial_simulation_revocation_v1 WHERE initialization_approval_id=?1)+(SELECT count(*) FROM world63_c38_allocation_revocations WHERE manifest_id=?2)+(SELECT count(*) FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=?3 OR EXISTS(SELECT 1 FROM society_pop_append_tranche_activations a WHERE a.tranche_id=?3 AND a.approval_id=z.approval_id)) n`;
const unsettledSQL=`SELECT w.*,o.state FROM world63_pop_initial_simulation_wave_v1 w LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id WHERE o.wave_id IS NULL OR (w.job_id=? AND o.state='blocked') ORDER BY w.sequence LIMIT 2`;
const outcomeSQL='INSERT INTO world63_pop_initial_simulation_wave_outcome_v1 VALUES(?,?,?,?,?,?)';
const approvalSQL='INSERT INTO world63_pop_initial_simulation_approval_v1 VALUES(?,?,?,?,?,?,?,?)';
const approvalArgs=a=>[a.initializationApprovalId,a.receiptId,a.approvalReceipt,a.policyId,a.targetKind,a.mask,a.selectedCount,a.approvalHash];
const safeStatus=(v)=>Object.fromEntries(Object.entries(v).filter(([k])=>!['next','unsettled','manifest'].includes(k)));
async function exactPost(r){try{const reader=r.body?.getReader();if(!reader)return null;let n=0,parts=[];for(;;){const v=await reader.read();if(v.done)break;n+=v.value.length;if(n>64){await reader.cancel();return null}parts.push(v.value)}const b=new Uint8Array(n);let pos=0;for(const v of parts){b.set(v,pos);pos+=v.length}const x=JSON.parse(new TextDecoder().decode(b));return strict(x,['op'])&&['status','start','next-wave','reconcile'].includes(x.op)?x.op:null}catch{return null}}
function page(){const n=Array.from(crypto.getRandomValues(new Uint8Array(18)),x=>x.toString(16).padStart(2,'0')).join('');return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>正式NPC模拟状态初始化</title><h1>正式NPC模拟状态初始化</h1><p>已准入与已初始化是不同统计。保留原正式成员；未取得准入回执的范围等待，不并行重复提交。网络结果不明即停。</p><button id="status">查询状态</button><button id="start" disabled>登记批次并开始</button><button id="next-wave" disabled>继续下一波</button><button id="reconcile" disabled>核证不明回执</button><button id="stop" disabled>停止接续</button><pre id="out"></pre><script nonce="'+n+'">const by=id=>document.getElementById(id);let running=false,stop=false;async function req(op){const r=await fetch("/api/world/world63/society?feed='+formalPopulationInitializationFeed+'",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Xile-Map-Mode":"national-63"},body:JSON.stringify({op})}),v=await r.json();if(v.formalSimulationInitializationOnly!==true||v.rightsAuthority!==false)throw Error("response");by("out").textContent=JSON.stringify(v,null,2);return v}async function act(op){if(running)return;running=true;stop=false;try{let v=await req(op);while(!stop&&["start","next-wave"].includes(op)&&v.ok&&v.continueAllowed){const prior=v.covered;v=await req("next-wave");if(v.ok&&v.covered<=prior)throw Error("no-progress")}by("start").disabled=!v.startAllowed;by("next-wave").disabled=!v.continueAllowed;by("reconcile").disabled=!v.reconcileAllowed}catch{by("out").textContent+=String.fromCharCode(10)+"结果不明：停止，不重试。"}finally{running=false;by("stop").disabled=true}}for(const op of ["status","start","next-wave","reconcile"])by(op).onclick=()=>{by("stop").disabled=!(op==="start"||op==="next-wave");act(op)};by("stop").onclick=()=>stop=true;act("status")</script></html>',{headers:{...headers,'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+n+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"}})}
export function createFormalPopulationInitializationControl({authorize,c38:C,deploymentApproval=null,now=()=>Date.now()}={}){
 const pin=Object.isFrozen(deploymentApproval)&&strict(deploymentApproval,pinKeys(deploymentApproval))&&deploymentApproval.verified===true&&deploymentApproval.verifiedFormalDatabase===true?deploymentApproval:null;
 let cachedRaw,cached,slots,by,controller;const trusted=m=>!!pin&&m&&active(m,now())&&same(pin,m,pinKeys(m).slice(2))&&isRenewal(pin)===isRenewal(m);
 async function getScope(raw){if(raw!==cachedRaw){cachedRaw=raw;cached=await parseInitializationScope(raw,now());slots=null;controller=null}if(!trusted(cached))return null;if(!slots){slots=await makeInitializationPlan(cached);by=new Map(slots.map(x=>[x.receiptId,x]));controller=createFormalPopulationStateInitializer({c38:C,readApprovedInitializationScope:async(env,q)=>{const a=by.get(q.receiptId);if(!trusted(cached)||!a||q.initializationApprovalId!==cached.jobId||!same(q,cached,pins)||q.originDistrict!==a.originDistrict||q.firstOrdinal!==a.firstOrdinal||q.count!==a.count||a.approvalId!==null&&a.approvalId!==q.eligibilityApprovalId)return null;
 const journal=await hasRenewalJournal(env,cached);
 const w=await row(env.XILE_DB,`SELECT w.wave_id FROM world63_pop_initial_simulation_wave_v1 w JOIN json_each(w.receipts_json) x ON x.value=?1 LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id JOIN world63_pop_initial_simulation_job_v1 j ON j.job_id=w.job_id WHERE w.job_id=?2 AND o.wave_id IS NULL AND ${journal?'NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_termination_v1 t WHERE t.job_id=j.job_id) AND coalesce((SELECT z.scope_digest FROM world63_pop_initial_simulation_renewal_v1 z WHERE z.job_id=j.job_id ORDER BY z.issued_real_ms DESC LIMIT 1),j.scope_digest)=?3':'j.scope_digest=?3'}`,q.receiptId,cached.jobId,cached.scopeDigest);return w&&trusted(cached)?a:null}})}return cached}
 const jobMatch=async(j,m)=>{if(!j)return false;let o;try{o=JSON.parse(j.manifest_json)}catch{return false}return !isRenewal(o)&&j.scope_digest===o.scopeDigest&&await initializationScopeDigest(o)===o.scopeDigest&&same(o,m,immutableFields)&&JSON.stringify(o.ranges)===JSON.stringify(m.ranges)&&j.approved_count===m.approvedCount};
 // R643 may predate the additive journal. Only a verified absence allows its
 // original queries. Once installed, the journal still fences stale scopes
 // and terminated jobs even if permission to issue new renewals is removed.
 const renewalEnabled=env=>env?.WORLD63_POP_INITIAL_SIMULATION_RENEWAL==='owner-approved-renewal-v1';
 async function hasRenewalJournal(env,m){
  if(isRenewal(m)&&!renewalEnabled(env))throw Error('renewal disabled');
  const result=await env.XILE_DB.prepare(`SELECT name,type,tbl_name,sql FROM sqlite_master
   WHERE name IN (?1,?2) OR name GLOB 'world63_pop_init_renewal_*' OR name GLOB 'world63_pop_init_termination_*'
   ORDER BY name LIMIT 10`).bind('world63_pop_initial_simulation_renewal_v1','world63_pop_initial_simulation_termination_v1').all();
  const rows=result?.results;
  if(result?.success!==true||!Array.isArray(rows))throw Error('unverified renewal schema');
  if(rows.length===0&&!isRenewal(m)&&!renewalEnabled(env))return false;
  // SQLite schema records from world63-pop-initial-simulation-renewal-candidate.sql.
  const ddl=rows.map(({name,type,tbl_name,sql})=>[name,type,tbl_name,sql.trim().replace(/;$/,'').replace(/\s+/g,' ')]);
  if(ddl.length!==9||await sha(ddl)!=='015553a26565ae92fb56e1e0036ddbf1f315996f5b1303537682e38dbed31afb')throw Error('incomplete renewal schema');
  return true;
 }
 const renewalHeadSQL='SELECT * FROM world63_pop_initial_simulation_renewal_v1 WHERE job_id=? ORDER BY issued_real_ms DESC LIMIT 1';
 const renewalMatch=(r,m)=>r?.scope_digest===m.scopeDigest&&r.manifest_json===JSON.stringify(m)&&r.prior_scope_digest===m.priorScopeDigest&&r.renewal_approval_receipt===m.renewalApprovalReceipt;
 const renewalRequired=(j,head,m)=>!!j&&isRenewal(m)&&m.priorScopeDigest===(head?.scope_digest??j.scope_digest)&&m.issuedRealMs>=(head?.expires_real_ms??JSON.parse(j.manifest_json).expiresRealMs)&&m.expiresRealMs>(head?.expires_real_ms??JSON.parse(j.manifest_json).expiresRealMs);
 async function status(env,m){
  const live=await readCompactIdentityReviewLiveScope(env,m,m.ranges[0].originDistrict,formalCompactIdentityReviewAuthority);if(!live||!same(live,m,pins))throw Error('current formal epoch/scope unavailable');
  const db=env.XILE_DB,plan=JSON.stringify(slots.map(s=>[s.receiptId,s.originDistrict,s.firstOrdinal,s.count,s.campaignId,s.approvalId,s.approvalHash]));if(plan.length>500000)throw Error('plan bound');
  const journal=await hasRenewalJournal(env,m);
  const batch=await db.batch([db.prepare(jobSQL).bind(m.jobId),db.prepare(globalRevocationSQL).bind(m.jobId,m.manifestId,m.appendTrancheId),db.prepare(unsettledSQL).bind(m.jobId),db.prepare(snapshotSQL).bind(plan,...pins.map(k=>m[k]),m.jobId),db.prepare('SELECT count(*) n FROM world63_pop_initial_simulation_wave_v1 WHERE job_id=?').bind(m.jobId),...(journal?[db.prepare(renewalHeadSQL).bind(m.jobId),db.prepare('SELECT count(*) n FROM world63_pop_initial_simulation_termination_v1 WHERE job_id=?').bind(m.jobId)]:[])]);
  if(batch.length!==(journal?7:5)||batch.some(item=>item?.success!==true)||journal&&(!N(batch[6]?.results?.[0]?.n)||!Array.isArray(batch[5]?.results))||!N(batch[1]?.results?.[0]?.n)||batch[3]?.results?.length!==slots.length||!N(batch[4]?.results?.[0]?.n))throw Error('state unverified');
  const j=batch[0].results?.[0],terminated=journal&&batch[6].results[0].n!==0,revoked=batch[1].results[0].n!==0,head=journal?batch[5].results[0]:null,unsettled=batch[2].results,sequence=batch[4].results[0].n,records=new Map(batch[3].results.map(r=>[r.receipt_id,r]));if(records.size!==slots.length||!Array.isArray(unsettled)||unsettled.length>1||j&&!await jobMatch(j,m)||!j&&isRenewal(m))throw Error('job conflict');
  const registered=!!j&&(isRenewal(m)?renewalMatch(head,m):!head&&j.scope_digest===m.scopeDigest),needsRenewal=!!j&&!registered&&renewalRequired(j,head,m);if(j&&!registered&&!needsRenewal)throw Error('renewal head conflict');
  let eligible=0,initialized=0,reservedOverlay=0,covered=0,conflict=false;const next=[];
  for(const a of slots){const r=records.get(a.receiptId);if(!r||r.n!==a.count)throw Error('coverage conflict');
   if(r.eligibility_active===1)eligible+=a.count;else if(r.admitted||r.reviewed&&r.state_id)conflict=true;
   if(r.state_id){if(r.initialization_approval_id!==m.jobId||r.state_approval_hash!==a.approvalHash||r.init_approval_hash!==a.approvalHash||!N(r.initialized_count)||!N(r.reserved_count)||r.initialized_count+r.reserved_count!==a.count){conflict=true;continue}covered+=a.count;initialized+=r.initialized_count;reservedOverlay+=r.reserved_count}
   else if(r.eligibility_active===1&&!r.init_approval_hash&&next.length<3&&!next.some(x=>x.originDistrict===a.originDistrict))next.push(a);
   else if(r.init_approval_hash&&!unsettled.length)conflict=true;
  }
  const busy=unsettled.length>0,u=unsettled[0],quarantined=conflict||revoked||terminated||busy,complete=covered===m.approvedCount&&!quarantined&&eligible===m.approvedCount&&registered;
  return {ok:!conflict,code:complete?'initialization-complete':quarantined?'initialization-quarantined':eligible===covered?'waiting-eligibility':'initialization-ready',approvedCount:m.approvedCount,eligible,initializedSimulationActors:initialized,canonicalOverlayReserved:reservedOverlay,covered,pendingEligibility:m.approvedCount-eligible,next,sequence,unsettled:u??null,countsAreHistoricalNotCurrentActive:true,complete,revoked,terminated,renewalRequired:needsRenewal,quarantined,startAllowed:(!j&&!busy||needsRenewal)&&!conflict&&!revoked&&!terminated,continueAllowed:registered&&!quarantined&&!complete&&next.length>0,reconcileAllowed:registered&&!conflict&&!revoked&&!terminated&&u?.job_id===m.jobId&&!u?.state};
 }
 async function finish(env,m,w){
  let ids;try{ids=JSON.parse(w.receipts_json)}catch{return deny('wave-invalid',409,{quarantined:true})}
  if(!Array.isArray(ids)||ids.length<1||ids.length>3||ids.some(id=>!by.has(id))||new Set(ids).size!==ids.length)return deny('wave-invalid',409,{quarantined:true});
  const qs=ids.map(receiptId=>({...Object.fromEntries(pins.map(k=>[k,m[k]])),receiptId}));
  const states=qs.length===1?[await controller.readInitializedPartition(env,qs[0],formalPopulationStateAuthority)]:await controller.readInitializedPartitions(env,qs,formalPopulationStateAuthority);
  let n=0,over=0,covered=0;if(!Array.isArray(states)||states.length!==ids.length||states.some((s,i)=>!s||s.receiptId!==ids[i]||s.initializationApprovalId!==m.jobId||s.initializationApprovalHash!==by.get(ids[i]).approvalHash||s.initializedSimulationActors+s.canonicalOverlayReservedAtInitialization!==by.get(ids[i]).count))return deny('wave-unconfirmed-no-resubmit',409,{quarantined:true});
  for(const s of states){n+=s.initializedSimulationActors;over+=s.canonicalOverlayReservedAtInitialization;covered+=s.count}if(!trusted(m))return deny('scope-expired',409,{quarantined:true});
  try{await env.XILE_DB.prepare(outcomeSQL).bind(w.wave_id,'durable',now(),covered,n,over).run()}catch{const o=await row(env.XILE_DB,'SELECT * FROM world63_pop_initial_simulation_wave_outcome_v1 WHERE wave_id=?',w.wave_id);if(!o||o.state!=='durable'||o.historical_covered!==covered||o.initialized!==n||o.reserved_overlay!==over)return deny('outcome-result-unknown',409,{quarantined:true})}
  const after=await status(env,m);return response({...safeStatus(after),newWaveCovered:covered,code:after.complete?'initialization-complete':'initialization-wave-durable'});
 }
 async function wave(env,m,v){
  if(!trusted(m)||!v.continueAllowed||!v.next.length)return deny('wave-not-authorized',409,safeStatus(v));
  const db=env.XILE_DB,ids=v.next.map(a=>a.receiptId),sequence=v.sequence+1,waveId=await sha([mode,'wave',m.scopeDigest,sequence,ids]);const w={wave_id:waveId,job_id:m.jobId,receipts_json:JSON.stringify(ids)};
  try{const s=[db.prepare('INSERT INTO world63_pop_initial_simulation_wave_v1 VALUES(?,?,?,?,?)').bind(waveId,m.jobId,sequence,w.receipts_json,now()),...v.next.map(a=>db.prepare(approvalSQL).bind(...approvalArgs(a)))],r=await db.batch(s);if(r.length!==s.length||r.some(x=>x?.success!==true||x.meta?.changes!==1))return deny('wave-reservation-unconfirmed',409,{quarantined:true})}
  catch{return deny('wave-reservation-unconfirmed-no-source',409,{quarantined:true})}
  if(!trusted(m))return deny('scope-expired',409,{quarantined:true});
  const qs=ids.map(receiptId=>({...Object.fromEntries(pins.map(k=>[k,m[k]])),receiptId,initializationApprovalId:m.jobId}));
  try{if(qs.length===1)await controller.initialize(env,qs[0],formalPopulationStateAuthority);else await controller.initializeGroup(env,qs,formalPopulationStateAuthority)}catch{}
  return finish(env,m,w);
 }
 return async function control(r,env){
  const m=await getScope(env?.WORLD63_POP_INITIAL_SIMULATION_SCOPE);if(!m||isRenewal(m)&&!renewalEnabled(env)||!env?.XILE_DB?.batch||!env.XILE_DB.prepare||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env.WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE||env.WORLD63_NPC_ECONOMY_ZERO_OPEN||env.WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE||env.WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE||typeof authorize!=='function'||!env.XILE_OWNER_UID)return deny('not-open',404);
  const u=new URL(r.url),q=u.searchParams;if(u.origin!==host||u.pathname!==path||q.get('feed')!==formalPopulationInitializationFeed||q.getAll('feed').length!==1)return deny('not-open',404);
  const get=r.method==='GET'&&q.get('view')==='control'&&q.getAll('view').length===1&&[...q.keys()].length===2,post=r.method==='POST'&&[...q.keys()].length===1&&r.headers.get('Origin')===host&&r.headers.get('X-Xile-Map-Mode')==='national-63'&&/^application\/json(?:\s*;|$)/i.test(r.headers.get('Content-Type')??'');
  if(!get&&!post||!['same-origin','none',''].includes(r.headers.get('Sec-Fetch-Site')??'')||(r.headers.get('Origin')!==null&&r.headers.get('Origin')!==host))return deny('invalid-owner-request',400);
  let uid;try{uid=await authorize(r,env)}catch{return deny('owner-auth-unavailable',503)}if(uid!==env.XILE_OWNER_UID)return deny('not-authorized',get?404:403);if(get){
   if(isRenewal(m))try{await hasRenewalJournal(env,m)}catch{return deny('initialization-control-result-unknown',503,{quarantined:true})}
   return page();
  }
  const op=await exactPost(r);if(!op)return deny('invalid-request',400);
  try{const v=await status(env,m);if(op==='status')return response(safeStatus(v),v.ok?200:409);if(!trusted(m))return deny('not-open',404);if(op==='reconcile')return v.reconcileAllowed?finish(env,m,v.unsettled):deny('reconcile-not-authorized',409,safeStatus(v));if(op==='next-wave')return wave(env,m,v);if(!v.startAllowed)return deny('start-not-authorized',409,safeStatus(v));
   const bridge=await C?.readFormalC38Bridge(env),a=await bridge?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);if(!a||!same(a,m,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])||a.rangePlanHash!==m.baseRangePlanHash||a.aliasOnly!==true||a.authorizesAssets!==false||a.authorizesEmployment!==false||!trusted(m))return deny('canonical-source-unavailable',503);
   try{if(v.renewalRequired===true){await env.XILE_DB.prepare('INSERT INTO world63_pop_initial_simulation_renewal_v1 VALUES(?,?,?,?,?,?,?,?)').bind(m.jobId,m.scopeDigest,m.priorScopeDigest,m.renewalApprovalReceipt,JSON.stringify(m),m.issuedRealMs,m.expiresRealMs,now()).run()}else{await env.XILE_DB.prepare('INSERT INTO world63_pop_initial_simulation_job_v1 VALUES(?,?,?,?,?)').bind(m.jobId,m.scopeDigest,JSON.stringify(m),m.approvedCount,now()).run()}}catch{return deny('job-registration-unconfirmed',409,{quarantined:true})}
   const after=await status(env,m);return after.continueAllowed?wave(env,m,after):response(safeStatus(after));
  }catch{return deny('initialization-control-result-unknown',503,{quarantined:true})}
 }
}
