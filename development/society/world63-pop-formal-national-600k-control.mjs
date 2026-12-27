// Protected bounded bulk eligibility pilot, source-only, default OFF.
// Reuses exact #953 journal/coordinator and #941 formal group sink; no actual life/rights writes.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {compactIdentityReviewCampaignHash,formalCompactIdentityReviewAuthority,readCompactIdentityReviewLiveScope} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {createFormalBulkScheduler,formalBulkManifestHash,makeBulkGroupPlan,compactBulkSchedulerAuthority} from './world63-pop-bulk-scheduler.mjs';
import {nationalJobId,nationalNewTarget,nationalQualificationTarget,previousRequired,previousWindows,makeNationalQualificationRanges,nationalQualificationRangeDigest} from './world63-pop-national-600k-ranges.mjs';
export const formalBulkSchedulerPilotFeed='occupation-population-formal-national-600k-control';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society',mode='formal-national-600k-control-v2',maxTtl=6*60*60*1000,total=nationalNewTarget,rangeCount=296;
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const mf=['mode','jobId','formalDatabaseHash','migrationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs',...pins,'worldVersion','worldMs','ranges'];
const rf=['originDistrict','firstOrdinal','lastOrdinal','campaignId','approvalId'],sf=['mode','manifest','identityReviewApprovalReceipt','simulationApprovalReceipt','scopeDigest'],wireFields=['mode','manifest','identityReviewApprovalReceipt','simulationApprovalReceipt','scopeDigest','rangeDigest'],wireMf=mf.filter(x=>x!=='ranges');
const pf=['verified','verifiedFormalDatabase','scopeDigest','manifestHash','jobId','formalDatabaseHash','migrationApprovalReceipt','identityReviewApprovalReceipt','simulationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs'];
const K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0,strict=(x,f)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===f.length&&f.every(k=>Object.hasOwn(x,k)),same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',Vary:'Cookie'};
const bits={formalSchedulerEligibilityOnly:true,identityMembersAdded:0,actualActiveResidentsAdded:0,actualEmploymentAdded:0,lifeEventsAdded:0,domainEventsAdded:0,occupancyWrites:0,assetWrites:0,clockWrites:0,rightsAuthority:false};
const response=(v,status=200)=>Response.json({...bits,...v},{status,headers}),deny=(code,status=409,extra={})=>response({...extra,ok:false,code,continueAllowed:false},status);
const row=(db,sql,...args)=>db.prepare(sql).bind(...args).first(),ds=new Map(populationIndexInfo().districts.map(v=>[v.district,v]));
const active=(m,t)=>m&&N(t)&&m.issuedRealMs<=t&&t<m.expiresRealMs;
export async function formalBulkSchedulerPilotScopeDigest(s){
 if(!s?.manifest||!Array.isArray(s.manifest.ranges))return null;
 return sha([mode,await formalBulkManifestHash(s.manifest),s.identityReviewApprovalReceipt,s.simulationApprovalReceipt,await nationalQualificationRangeDigest(s.manifest.ranges)]);
}
export async function parseFormalBulkSchedulerPilotScope(raw,now=Date.now()){
 if(typeof raw!=='string'||raw.length>5000||raw==='disabled')return null;
 try{
  const wire=JSON.parse(raw);if(!strict(wire,wireFields)||!strict(wire.manifest,wireMf)||wire.manifest.jobId!==nationalJobId||!H(wire.rangeDigest))return null;
  const ranges=makeNationalQualificationRanges(),rangeDigest=await nationalQualificationRangeDigest(ranges);if(wire.rangeDigest!==rangeDigest)return null;
  const s={...Object.fromEntries(sf.filter(k=>k!=='manifest').map(k=>[k,wire[k]])),manifest:{...wire.manifest,ranges}},m=s.manifest;if(!strict(s,sf)||s.mode!==mode||!strict(m,mf)||m.mode!=='formal-bulk-scheduler-eligibility-v1'||!K(m.jobId)||!H(m.formalDatabaseHash)||!K(m.migrationApprovalReceipt)||!K(m.bulkApprovalReceipt)||!K(s.identityReviewApprovalReceipt)||!K(s.simulationApprovalReceipt)||new Set([m.migrationApprovalReceipt,m.bulkApprovalReceipt,s.identityReviewApprovalReceipt,s.simulationApprovalReceipt]).size!==4||!N(m.issuedRealMs)||!N(m.expiresRealMs)||m.expiresRealMs<=m.issuedRealMs||m.expiresRealMs-m.issuedRealMs>maxTtl||!active(m,now)||!K(m.epochId)||!N(m.epochAt)||m.epochAt===0||!pins.slice(2).every(k=>H(m[k]))||!N(m.worldVersion)||m.worldVersion===0||!N(m.worldMs)||m.worldMs<m.epochAt||!Array.isArray(m.ranges)||m.ranges.length!==rangeCount||!H(s.scopeDigest))return null;
  if(m.ranges.some((r,i)=>{const d=ds.get(r?.originDistrict);return !strict(r,rf)||!d||!N(r.firstOrdinal)||!N(r.lastOrdinal)||r.firstOrdinal<d.ordinalFirst||r.lastOrdinal>d.ordinalLast||r.campaignId!==m.jobId+'-review'||r.approvalId!==m.jobId+'-admit'||(i>0&&m.ranges[i-1].originDistrict>=r.originDistrict)}))return null;
  const plan=makeBulkGroupPlan(m),manifestHash=await formalBulkManifestHash(m);if(plan.total!==total||plan.groups.length>2000||await formalBulkSchedulerPilotScopeDigest(s)!==s.scopeDigest)return null;
  const manifest=Object.freeze({...m,ranges:Object.freeze(m.ranges.map(r=>Object.freeze({...r})))});
  return Object.freeze({...s,manifest,manifestHash,rangeDigest,groupCount:plan.groups.length});
 }catch{return null}
}
function pinView(s){const m=s.manifest;return {...Object.fromEntries(['scopeDigest','manifestHash','identityReviewApprovalReceipt','simulationApprovalReceipt'].map(k=>[k,s[k]])),...Object.fromEntries(['jobId','formalDatabaseHash','migrationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))}}
const reviewInsert='INSERT INTO world63_pop_compact_review_campaign_v1(campaign_id,epoch_id,epoch_at,manifest_id,source_identity_root,allocation_hash,base_range_plan_hash,append_tranche_id,origin_district,first_ordinal,last_ordinal,approval_receipt,campaign_hash) SELECT '+Array.from({length:13},(_,i)=>`json_extract(value,\'\$[${i}]\')`).join(',')+' FROM json_each(?)';
const simInsert='INSERT INTO world63_pop_simulation_admission_approval_v1(approval_id,campaign_id,campaign_hash,origin_district,first_ordinal,last_ordinal,approval_receipt,epoch_id,epoch_at,manifest_id,source_identity_root,allocation_hash,base_range_plan_hash,append_tranche_id,approval_hash) SELECT '+Array.from({length:15},(_,i)=>`json_extract(value,\'\$[${i}]\')`).join(',')+' FROM json_each(?)';
const conflictSQL='SELECT (SELECT count(*) FROM world63_pop_compact_review_campaign_v1 WHERE epoch_id=?1 AND epoch_at=?2 AND manifest_id=?3 AND append_tranche_id=?4 AND origin_district=?5 AND first_ordinal<=?6 AND last_ordinal>=?7)+(SELECT count(*) FROM world63_pop_compact_identity_review_v1 WHERE epoch_id=?1 AND epoch_at=?2 AND manifest_id=?3 AND append_tranche_id=?4 AND origin_district=?5 AND first_ordinal<=?6 AND last_ordinal>=?7) n';
const priorSQL='SELECT (SELECT count(*) FROM world63_pop_compact_review_campaign_v1 WHERE campaign_id=?1) reviewCount,(SELECT count(*) FROM world63_pop_simulation_admission_approval_v1 WHERE approval_id=?2) approvalCount,(SELECT count(*) FROM world63_pop_bulk_scheduler_job_v1 WHERE job_id=?3) jobCount';
const revSQL='SELECT (SELECT count(*) FROM world63_pop_compact_review_revocation_v1 WHERE campaign_id=?1)+(SELECT count(*) FROM world63_pop_simulation_admission_revocation_v1 WHERE approval_id=?2)+(SELECT count(*) FROM world63_c38_allocation_revocations WHERE manifest_id=?3)+(SELECT count(*) FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=?4 OR EXISTS(SELECT 1 FROM society_pop_append_tranche_activations a WHERE a.tranche_id=?4 AND a.approval_id=z.approval_id)) n';
// Aggregate prior proof, exactly contained nonoverlapping immutable receipt slices; each
// joined admission has its original approved hashes and unrevoked authorizations.
// No individual identities are read. The formal review trigger guarantees global nonoverlap.
const priorCoverageSQL=`WITH windows AS (SELECT json_extract(value,'$[0]') district,json_extract(value,'$[1]') lo,json_extract(value,'$[2]') hi FROM json_each(?1)),
counts AS (SELECT w.district,w.lo,w.hi,coalesce(sum(r.reviewed_count),0) n
 FROM windows w LEFT JOIN world63_pop_compact_identity_review_v1 r ON r.origin_district=w.district AND r.first_ordinal>=w.lo AND r.last_ordinal<=w.hi
 AND r.epoch_id=?2 AND r.epoch_at=?3 AND r.manifest_id=?4 AND r.source_identity_root=?5 AND r.allocation_hash=?6 AND r.base_range_plan_hash=?7 AND r.append_tranche_id=?8
 AND EXISTS(SELECT 1 FROM world63_pop_simulation_admission_v1 a JOIN world63_pop_simulation_admission_approval_v1 s ON s.approval_id=a.approval_id AND s.approval_hash=a.approval_hash AND s.origin_district=r.origin_district AND s.campaign_id=r.campaign_id AND s.campaign_hash=r.campaign_hash
 WHERE a.receipt_id=r.receipt_id AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id))
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 GROUP BY w.district,w.lo,w.hi)
 SELECT count(*) windows,coalesce(sum(n),0) people,coalesce(sum(CASE WHEN n=hi-lo+1 THEN 1 ELSE 0 END),0) exactWindows FROM counts`;
async function previousCoverage(db,m){
 const p=await row(db,priorCoverageSQL,JSON.stringify(previousWindows),...pins.map(k=>m[k]));
 return p?.windows===previousWindows.length&&p.exactWindows===previousWindows.length&&p.people===previousRequired?previousRequired:null
}
async function fixedRows(cfg){
 const m=cfg.manifest,scope=Object.fromEntries(pins.map(k=>[k,m[k]]));return Promise.all(m.ranges.map(async r=>{
  const c={...scope,campaignId:r.campaignId,originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,lastOrdinal:r.lastOrdinal,approvalReceipt:cfg.identityReviewApprovalReceipt};c.campaignHash=await compactIdentityReviewCampaignHash(c);
  const a={...scope,approvalId:r.approvalId,campaignId:r.campaignId,campaignHash:c.campaignHash,originDistrict:r.originDistrict,firstOrdinal:r.firstOrdinal,lastOrdinal:r.lastOrdinal,approvalReceipt:cfg.simulationApprovalReceipt};a.approvalHash=await compactSimulationAdmissionApprovalHash(a);
  return Object.freeze({review:Object.freeze({...c,verified:true}),simulation:Object.freeze({...a,verified:true})})
 }));
}
const ids=m=>[m.jobId+'-review',m.jobId+'-admit',m.jobId];
async function exactPost(request){
 try{const r=request.body?.getReader();if(!r)return null;let a=[],len=0;for(;;){const v=await r.read();if(v.done)break;len+=v.value.length;if(len>64){await r.cancel();return null}a.push(v.value)}const bytes=new Uint8Array(len);let at=0;for(const p of a){bytes.set(p,at);at+=p.length}const x=JSON.parse(new TextDecoder().decode(bytes));return strict(x,['op'])&&['start','next-wave','status','reconcile'].includes(x.op)?x.op:null}catch{return null}
}
function page(){
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('');
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>正式NPC批量调度资格试点</title><style nonce="'+nonce+'">body{font:16px system-ui;max-width:45rem;margin:2rem auto;padding:0 1rem}button{min-height:44px;padding:.8rem 1rem;margin:.25rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>正式NPC批量调度资格试点</h1><p>全国六十万目标：既有32,256名资格需核证，新增567,744名，覆盖296区；只登记调度资格，不是实际活跃人口。首次开始后，仅在上一批明确成功、确认游标前进且未隔离时接续下一批。若断网、结果不明或撤销，立即停止；仅状态核验与明确的回执 reconciliation 可恢复，绝不自动重试已保留组。</p><button type="button" id="start" disabled>开始一次批准批次</button><button type="button" id="resume" disabled>继续未派发的新组</button><button type="button" id="read">查询状态</button><button type="button" id="stop" disabled>停止后续组</button><button type="button" id="reconcile" disabled>只读核证不明回执</button><p id="status" role="status">等待读取状态</p><pre id="result"></pre><script nonce="'+nonce+'">"use strict";const b=document.getElementById("start"),c=document.getElementById("resume"),d=document.getElementById("read"),e=document.getElementById("reconcile"),z=document.getElementById("stop"),s=document.getElementById("status"),o=document.getElementById("result");let busy=false,halt=false;const disable=()=>{b.disabled=c.disabled=d.disabled=e.disabled=true};const validate=v=>{if(v.formalSchedulerEligibilityOnly!==true||v.identityMembersAdded!==0||v.actualActiveResidentsAdded!==0||v.actualEmploymentAdded!==0||v.rightsAuthority!==false)throw Error("bad-response");return v};const send=async op=>{const r=await fetch("/api/world/world63/society?feed='+formalBulkSchedulerPilotFeed+'",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Xile-Map-Mode":"national-63"},body:JSON.stringify({op})});const v=validate(await r.json());o.textContent=JSON.stringify(v,null,2);return v};function show(v){s.textContent=v.complete?"正式调度资格回执全部核证，非实际居民":v.continueAllowed?"可继续下一批未派发组":v.quarantined?"已隔离或撤销，停止。":"已读取；没有可自动派发的下一组";b.disabled=v.startAllowed!==true;c.disabled=v.continueAllowed!==true;e.disabled=v.reconcileAllowed!==true;d.disabled=false}async function action(op){if(busy)return;busy=true;halt=false;disable();z.disabled=!(op==="start"||op==="next-wave");try{s.textContent="正在核证…";let v=await send(op);if(op==="start"||op==="next-wave"){let i=0;while(!halt&&v.ok===true&&v.continueAllowed===true&&v.complete!==true){if(++i>30){halt=true;break}if(!Number.isSafeInteger(v.nextIndex))throw Error("continuation-limit");const p=v.nextIndex;v=await send("next-wave");if(v.ok===true&&v.nextIndex<=p)throw Error("cursor-not-advanced")}}show(v);if(halt&&v.complete!==true)s.textContent="已停止接续；当前批次结果见下方。"}catch{s.textContent="结果不明，停止，不重试。请查询状态后再决定。";d.disabled=false}finally{busy=false;z.disabled=true}}z.addEventListener("click",()=>{halt=true;z.disabled=true;s.textContent="等待当前批次结果，不再派发后续组…"});b.addEventListener("click",()=>action("start"));c.addEventListener("click",()=>action("next-wave"));d.addEventListener("click",()=>action("status"));e.addEventListener("click",()=>action("reconcile"));action("status")</script></html>';
 return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'","Permissions-Policy":"camera=(), microphone=(), geolocation=()"}});
}
export function createFormalBulkSchedulerPilotControl({authorize,c38:C,deploymentApproval=null,now=()=>Date.now()}={}){
 // This pin is supplied by the independently authorized release artifact, after
 // physical XILE_DB UUID and four actual operation receipts have been verified.
 // A bare mutable environment scope cannot authorize the pilot.
 const approved=Object.isFrozen(deploymentApproval)&&strict(deploymentApproval,pf)&&deploymentApproval.verified===true&&deploymentApproval.verifiedFormalDatabase===true?Object.freeze({...deploymentApproval}):null;
 let scopeCacheRaw=null,scopeCache=null,controllerCache=null;const trusted=cfg=>!!approved&&active(cfg.manifest,now())&&same(approved,pinView(cfg),pf.slice(2));
 async function scope(raw){if(raw!==scopeCacheRaw||!scopeCache){scopeCacheRaw=raw;scopeCache=await parseFormalBulkSchedulerPilotScope(raw,now());controllerCache=null}return scopeCache&&trusted(scopeCache)?scopeCache:null}
 function coordinator(cfg,rs){const m=cfg.manifest,by=new Map(rs.map(r=>[r.review.originDistrict,r]));const bound=(q,key)=>{
  const v=by.get(q.originDistrict);return trusted(cfg)&&v&&same(q,v[key],['campaignId',...pins,'originDistrict'])&&q.approvalId===v.simulation.approvalId&&N(q.firstOrdinal)&&N(q.count)&&q.count>0&&q.count<=512&&q.firstOrdinal>=v[key].firstOrdinal&&q.firstOrdinal+q.count-1<=v[key].lastOrdinal?v[key]:null
 };const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,manifestHash:cfg.manifestHash,...Object.fromEntries(['jobId','formalDatabaseHash','migrationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs'].map(k=>[k,m[k]]))});
 return createFormalBulkScheduler({manifest:m,deploymentApproval:pin,c38:C,readApprovedReviewScope:async(_env,q)=>bound(q,'review'),readApprovedSimulationScope:async(_env,q)=>bound(q,'simulation'),now})
 }
 async function state(env,cfg,bulk){const db=env.XILE_DB,m=cfg.manifest,[campaign,admission,job]=ids(m);
  const p=await row(db,priorSQL,campaign,admission,job),z=await row(db,revSQL,campaign,admission,m.manifestId,m.appendTrancheId),lease=await row(db,'SELECT expires_real_ms FROM world63_pop_bulk_scheduler_lease_v1 WHERE singleton=1'),others=await row(db,"SELECT (SELECT count(*) FROM world63_pop_bulk_scheduler_group_v1 WHERE status='reserved' AND job_id<>?1) reserved,(SELECT count(*) FROM world63_pop_bulk_scheduler_job_v1 WHERE job_id<>?1 AND next_index<group_count) openJobs",job);
  if(!p||!N(p.reviewCount)||!N(p.approvalCount)||!N(p.jobCount)||!N(z?.n)||!N(others?.reserved)||!N(others?.openJobs))return deny('bulk-state-unverified',503);
  const prior=await previousCoverage(db,m);if(prior!==previousRequired)return deny('national-prior-receipts-incomplete-or-revoked',409,{quarantined:true,previousRequired,nationalTarget:nationalQualificationTarget});
  const revoked=z.n!==0,busy=!!(lease&&(!N(lease.expires_real_ms)||lease.expires_real_ms>now())||others.reserved||others.openJobs),seeded=p.reviewCount===rangeCount&&p.approvalCount===rangeCount;
  if(!p.jobCount){return response({ok:true,code:p.reviewCount||p.approvalCount?'bulk-seed-without-job-quarantined':'bulk-not-started',startAllowed:!revoked&&!busy&&!p.reviewCount&&!p.approvalCount,continueAllowed:false,reconcileAllowed:false,quarantined:revoked||!!(p.reviewCount||p.approvalCount),revoked,busy,approvedCount:total,nationalTarget:nationalQualificationTarget,previousConfirmedEligibility:prior,nationalConfirmedEligibilityLowerBound:prior,nextIndex:0,confirmedHistoricalDurable:0,confirmedNewLowerBound:0,blockedCount:0,reservedCount:0,seedReviewRows:p.reviewCount,seedApprovalRows:p.approvalCount,complete:false})}
  if(p.jobCount!==1||!seeded)return deny('bulk-job-seed-mismatch',409,{quarantined:true});
  const r=await bulk.progress(env,compactBulkSchedulerAuthority);if(!r?.ok||r.approvedCount!==total||r.groupCount!==cfg.groupCount)return deny('bulk-job-state-unverified',409,{quarantined:true});
  return response({...r,nationalTarget:nationalQualificationTarget,previousConfirmedEligibility:prior,nationalConfirmedEligibilityLowerBound:prior+r.confirmedHistoricalDurable,code:revoked?'bulk-scope-revoked':r.complete?'bulk-complete':'bulk-progress',startAllowed:false,continueAllowed:!revoked&&!busy&&!r.complete&&r.blockedCount===0&&r.reservedCount===0&&!r.allGroupsReserved,reconcileAllowed:!revoked&&!busy&&(r.blockedCount>0||r.reservedCount>0),quarantined:revoked||r.blockedCount>0||r.reservedCount>0,revoked,busy,seedReviewRows:p.reviewCount,seedApprovalRows:p.approvalCount})
 }
 async function wave(env,cfg,bulk){
  const before=await state(env,cfg,bulk),v=await before.json();if(!v.ok||v.continueAllowed!==true)return deny('bulk-next-wave-not-authorized',409,{...v,ok:false,continueAllowed:false});
  let w;try{w=await bulk.runWave(env,compactBulkSchedulerAuthority)}catch{return deny('bulk-wave-result-unknown',409,{quarantined:true})}
  const out=await state(env,cfg,bulk),after=await out.json(),safe=after?.ok===true&&w?.ok===true&&Array.isArray(w.wave)&&w.wave.length>=1&&w.wave.length<=2&&w.wave.every(x=>x?.ok===true)&&after.nextIndex>v.nextIndex&&after.blockedCount===0&&after.reservedCount===0&&!after.revoked;
  if(!safe)return deny('bulk-wave-stopped',409,{...after,ok:false,continueAllowed:false,quarantined:true,detailCode:typeof w?.code==='string'?w.code:'wave-unverified'});
  return response({...after,ok:true,waveCount:w.wave.length,code:after.complete?'bulk-complete':'bulk-wave-known-durable'});
 }
 return async function control(request,env){
  const cfg=await scope(env?.WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE);
  if(!cfg||!env?.XILE_DB?.batch||typeof env.XILE_DB.prepare!=='function'||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||env?.WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE||env?.WORLD63_NPC_ECONOMY_ZERO_OPEN||env?.WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE||env?.WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE||typeof authorize!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return deny('not-open',404);
  const u=new URL(request.url),q=u.searchParams;
  if(u.origin!==host||u.pathname!==path||q.get('feed')!==formalBulkSchedulerPilotFeed||q.getAll('feed').length!==1)return deny('not-open',404);
  const get=request.method==='GET'&&q.get('view')==='control'&&q.getAll('view').length===1&&[...q.keys()].length===2;
  const post=request.method==='POST'&&[...q.keys()].length===1&&request.headers.get('Origin')===host&&request.headers.get('X-Xile-Map-Mode')==='national-63'&&/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'');
  if(!get&&!post||!['same-origin','none',''].includes(request.headers.get('Sec-Fetch-Site')??'')||(request.headers.get('Origin')!==null&&request.headers.get('Origin')!==host))return deny('invalid-owner-request',400);
  let uid;try{uid=await authorize(request,env)}catch{return deny('owner-authority-unavailable',503)}if(uid!==env.XILE_OWNER_UID)return deny('not-authorized',get?404:403);
  if(get)return page();const op=await exactPost(request);if(!op)return deny('invalid-request',400);if(!trusted(cfg))return deny('not-open',404);
  const db=env.XILE_DB,m=cfg.manifest;let rs,bulk;
  try{if(!controllerCache){const rows=await fixedRows(cfg);controllerCache={rows,bulk:coordinator(cfg,rows)}}rs=controllerCache.rows;bulk=controllerCache.bulk;const initial=await state(env,cfg,bulk),v=await initial.json();
   if(op==='status'||!v.ok)return response(v,initial.status);
   if(op==='reconcile'){
    if(!v.ok||v.reconcileAllowed!==true)return deny('bulk-reconcile-not-authorized',409,{...v,ok:false,continueAllowed:false});
    const r=await bulk.reconcile(env,compactBulkSchedulerAuthority),after=await state(env,cfg,bulk),a=await after.json();
    return response({...a,ok:r?.ok===true&&a.ok===true,code:'bulk-read-only-reconciliation',recoveredHistoricalCount:r?.recoveredHistoricalCount??0},r?.ok===true?200:409);
   }
   if(op==='next-wave')return await wave(env,cfg,bulk);
   if(!v.ok||v.startAllowed!==true||v.seedReviewRows||v.seedApprovalRows)return deny('bulk-start-already-reserved-or-unverified',409,{...v,ok:false,continueAllowed:false});
   if(!C?.readFormalC38Bridge||!C?.readFormalPopIdentityBatches||!C?.verifyFormalPopIdentityBatchReceipt)return deny('canonical-source-unavailable',503);
   const bridge=await C.readFormalC38Bridge(env),archive=await bridge?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);
   if(!archive||!same(archive,m,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])||archive.rangePlanHash!==m.baseRangePlanHash||archive.aliasOnly!==true||archive.authorizesEmployment!==false||archive.authorizesAssets!==false)return deny('canonical-archive-unverified');
   for(let i=0;i<m.ranges.length;i+=48){
    const chunk=m.ranges.slice(i,i+48),conflict=await db.batch(chunk.map(r=>db.prepare(conflictSQL).bind(m.epochId,m.epochAt,m.manifestId,m.appendTrancheId,r.originDistrict,r.lastOrdinal,r.firstOrdinal)));
    if(!trusted(cfg)||!Array.isArray(conflict)||conflict.length!==chunk.length||conflict.some(v=>v?.results?.length!==1||v.results[0].n!==0))return deny('prior-scope-overlap-or-unverified');
   }
   // The atomic review insert trigger validates all 296 live shard boundaries.
   // A representative live scope checks current pinned world floor; each #941 
   // actual group revalidates its own all-source/live scope immediately at write.
   const live=await readCompactIdentityReviewLiveScope(env,m,m.ranges[0].originDistrict,formalCompactIdentityReviewAuthority);
   if(!live||live.worldVersion<m.worldVersion||live.processedMs<m.worldMs||await previousCoverage(db,m)!==previousRequired)return deny('live-scope-unverified');
  }catch{return deny('bulk-preflight-unavailable',503)}
  if(!trusted(cfg))return deny('not-open',404);
  // Strict one-shot atomic seed for all 296 separately approved review and
  // eligibility scopes. A lost response never triggers registration or source.
  try{
   const reviews=rs.map(({review:r})=>[r.campaignId,r.epochId,r.epochAt,r.manifestId,r.sourceIdentityRoot,r.allocationHash,r.baseRangePlanHash,r.appendTrancheId,r.originDistrict,r.firstOrdinal,r.lastOrdinal,r.approvalReceipt,r.campaignHash]);
   const approvals=rs.map(({simulation:a})=>[a.approvalId,a.campaignId,a.campaignHash,a.originDistrict,a.firstOrdinal,a.lastOrdinal,a.approvalReceipt,a.epochId,a.epochAt,a.manifestId,a.sourceIdentityRoot,a.allocationHash,a.baseRangePlanHash,a.appendTrancheId,a.approvalHash]);
   const rj=JSON.stringify(reviews),aj=JSON.stringify(approvals);if(rj.length>500000||aj.length>500000)return deny('seed-value-bound-exceeded');
   const out=await db.batch([db.prepare(reviewInsert).bind(rj),db.prepare(simInsert).bind(aj)]);
   if(!Array.isArray(out)||out.length!==2||out.some(v=>v?.success!==true||v.meta?.changes!==rangeCount))return deny('bulk-seed-response-unconfirmed',409,{quarantined:true});
  }catch{return deny('bulk-seed-response-unconfirmed',409,{quarantined:true})}
  if(!trusted(cfg))return deny('bulk-seeded-scope-expired',409,{quarantined:true});
  let r;try{r=await bulk.register(env,compactBulkSchedulerAuthority)}catch{return deny('bulk-registration-result-unknown',409,{quarantined:true})}
  if(!r?.ok||r.nextIndex!==0||r.approvedCount!==total||r.confirmedHistoricalDurable!==0)return deny('bulk-registration-unconfirmed',409,{quarantined:true});
  return wave(env,cfg,bulk);
 }
}
