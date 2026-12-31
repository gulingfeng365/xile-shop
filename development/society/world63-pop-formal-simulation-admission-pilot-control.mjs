// Source-only one-shot formal scheduler eligibility pilot; default OFF.
// Only immutable campaign/approval and compact review/admission records are
// written by this route. No actual member, role, resident, asset or clock writes.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {compactIdentityReviewCampaignHash,formalCompactIdentityReviewAuthority,readCompactIdentityReviewLiveScope} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {createCompactSimulationAdmissionGroup,compactSimulationGroupAuthority} from './world63-pop-compact-simulation-admission-group.mjs';

export const formalSimulationAdmissionPilotFeed='occupation-population-formal-simulation-admission-pilot';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society',mode='formal-simulation-admission-one-shot-v1',maxTtlMs=30*60*1000;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',Vary:'Cookie'};
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const scopeFields=['mode','pilotId','campaignId','approvalId','issuedRealMs','expiresRealMs','formalDatabaseHash','migrationApprovalReceipt','reviewApprovalReceipt','simulationApprovalReceipt',...pins,'slices'];
const deployFields=['pilotId','campaignId','approvalId','scopeDigest','formalDatabaseHash','issuedRealMs','expiresRealMs','migrationApprovalReceipt','reviewApprovalReceipt','simulationApprovalReceipt'];
const sliceFields=['originDistrict','firstOrdinal','count'];
const K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const strict=(x,a)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===a.length&&a.every(k=>Object.hasOwn(x,k));
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const districts=new Map(populationIndexInfo().districts.map(x=>[x.district,x]));
const active=(s,now)=>s&&N(now)&&s.issuedRealMs<=now&&now<s.expiresRealMs;
export async function formalSimulationAdmissionPilotScopeDigest(s){
 if(!s||!scopeFields.every(k=>Object.hasOwn(s,k))||!Array.isArray(s.slices))return null;
 return sha([mode,...scopeFields.filter(k=>k!=='mode'&&k!=='slices').map(k=>s[k]),s.slices.map(v=>sliceFields.map(k=>v[k]))]);
}
export async function parseFormalSimulationAdmissionPilotScope(raw,now=Date.now()){
 if(typeof raw!=='string'||raw.length>8192||raw==='disabled')return null;
 try{const s=JSON.parse(raw);
  if(!strict(s,[...scopeFields,'scopeDigest'])||s.mode!==mode||!K(s.pilotId)||!K(s.campaignId)||!K(s.approvalId)||s.campaignId!==s.pilotId+'-review'||s.approvalId!==s.pilotId+'-admit'
   ||!N(s.issuedRealMs)||!N(s.expiresRealMs)||s.expiresRealMs<=s.issuedRealMs||s.expiresRealMs-s.issuedRealMs>maxTtlMs||!active(s,now)||!H(s.formalDatabaseHash)||!K(s.migrationApprovalReceipt)||!K(s.reviewApprovalReceipt)||!K(s.simulationApprovalReceipt)
   ||new Set([s.migrationApprovalReceipt,s.reviewApprovalReceipt,s.simulationApprovalReceipt]).size!==3||!K(s.epochId)||!N(s.epochAt)||s.epochAt===0||!pins.slice(2).every(k=>H(s[k]))||!H(s.scopeDigest)
   ||!Array.isArray(s.slices)||s.slices.length!==3||s.slices.some(v=>{const d=districts.get(v?.originDistrict);return !strict(v,sliceFields)||!d||!N(v.firstOrdinal)||v.count!==512||v.firstOrdinal<d.ordinalFirst||v.firstOrdinal+511>d.ordinalLast})
   ||new Set(s.slices.map(x=>x.originDistrict)).size!==3||await formalSimulationAdmissionPilotScopeDigest(s)!==s.scopeDigest)return null;
  return Object.freeze({...s,slices:Object.freeze(s.slices.map(x=>Object.freeze({...x})))});
 }catch{return null}
}
const bits={formalSchedulerEligibilityOnly:true,identityMembersAdded:0,actualActiveResidentsAdded:0,actualEmploymentAdded:0,domainEventsAdded:0,lifeEventsAdded:0,occupancyWrites:0,assetWrites:0,clockWrites:0,rightsAuthority:false};
const response=(v,status)=>Response.json({...bits,...v},{status,headers});
const reject=(code,status=409,extra={})=>response({ok:false,code,confirmedDurableEligibility:0,confirmedNewEligibility:0,...extra},status);
const reviewInsert='INSERT INTO world63_pop_compact_review_campaign_v1(campaign_id,epoch_id,epoch_at,manifest_id,source_identity_root,allocation_hash,base_range_plan_hash,append_tranche_id,origin_district,first_ordinal,last_ordinal,approval_receipt,campaign_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)';
const admissionInsert='INSERT INTO world63_pop_simulation_admission_approval_v1(approval_id,campaign_id,campaign_hash,origin_district,first_ordinal,last_ordinal,approval_receipt,epoch_id,epoch_at,manifest_id,source_identity_root,allocation_hash,base_range_plan_hash,append_tranche_id,approval_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)';
const priorSQL='SELECT (SELECT count(*) FROM world63_pop_compact_review_campaign_v1 WHERE campaign_id=?1) reviewCount,(SELECT count(*) FROM world63_pop_simulation_admission_approval_v1 WHERE approval_id=?2) approvalCount';
const overlapSQL='SELECT count(*) n FROM world63_pop_compact_review_campaign_v1 WHERE epoch_id=?1 AND epoch_at=?2 AND manifest_id=?3 AND append_tranche_id=?4 AND origin_district=?5 AND first_ordinal<=?6 AND last_ordinal>=?7';
async function fixedRows(s){
 const shared=Object.fromEntries(pins.map(k=>[k,s[k]]));
 return Promise.all(s.slices.map(async l=>{
  const c={campaignId:s.campaignId,...shared,originDistrict:l.originDistrict,firstOrdinal:l.firstOrdinal,lastOrdinal:l.firstOrdinal+511,approvalReceipt:s.reviewApprovalReceipt},campaignHash=await compactIdentityReviewCampaignHash(c);
  const a={approvalId:s.approvalId,campaignId:s.campaignId,campaignHash,...shared,originDistrict:l.originDistrict,firstOrdinal:l.firstOrdinal,lastOrdinal:l.firstOrdinal+511,approvalReceipt:s.simulationApprovalReceipt},approvalHash=await compactSimulationAdmissionApprovalHash(a);
  return Object.freeze({review:Object.freeze({...c,campaignHash,verified:true}),simulation:Object.freeze({...a,approvalHash,verified:true})});
 }));
}
const safeLane=(l,q)=>l&&same(l,q,['originDistrict','firstOrdinal','count'])&&H(l.receiptId)?{originDistrict:l.originDistrict,firstOrdinal:l.firstOrdinal,count:512,receiptId:l.receiptId}:null;
function page(){
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('');
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>正式NPC调度资格试点</title><style nonce="'+nonce+'">body{font:16px system-ui;max-width:45rem;margin:2rem auto;padding:0 1rem}button{min-height:44px;padding:.8rem 1rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>正式NPC调度资格试点</h1><p>按专项批准仅执行一次三批512人的正式调度资格登记。此资格回执不会创建实际人物、居民、就业、住房、资产、权限或世界时间事件。若结果不明停止，不重试，由发布负责人只读核对已保留记录。</p><button type="button" id="run">执行一次正式调度资格登记</button><p id="status" role="status">等待操作</p><pre id="result"></pre><script nonce="'+nonce+'">"use strict";const b=document.getElementById("run"),s=document.getElementById("status"),o=document.getElementById("result");b.addEventListener("click",async()=>{b.disabled=true;s.textContent="正在核验及登记资格…";try{const r=await fetch("/api/world/world63/society?feed=occupation-population-formal-simulation-admission-pilot",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Xile-Map-Mode":"national-63"},body:JSON.stringify({op:"run-once"})});const v=await r.json();if(v.formalSchedulerEligibilityOnly!==true||v.identityMembersAdded!==0||v.actualActiveResidentsAdded!==0)throw Error("invalid");s.textContent=r.ok&&v.ok===true?"调度资格回执已核证，非实际活跃人口":"未确认完整结果，停止操作";o.textContent=JSON.stringify(v,null,2)}catch{s.textContent="结果不明，停止操作，不自动重试。"}})</script></html>';
 return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'","Permissions-Policy":"camera=(), microphone=(), geolocation=()"}});
}
async function exactPost(request){
 try{const r=request.body?.getReader();if(!r)return false;let a=[],len=0;for(;;){const v=await r.read();if(v.done)break;len+=v.value.length;if(len>64){await r.cancel();return false}a.push(v.value)}const bytes=new Uint8Array(len);let i=0;for(const p of a){bytes.set(p,i);i+=p.length}const x=JSON.parse(new TextDecoder().decode(bytes));return strict(x,['op'])&&x.op==='run-once'}catch{return false}
}
export function createFormalSimulationAdmissionPilotControl({authorize,c38:C,deploymentApproval=null,now=()=>Date.now()}={}){
 // The independent release artifact supplies this pin after verifying the exact
 // owner approvals and physical XILE_DB binding. Runtime cannot introspect its
 // physical database UUID; env scope alone is not independent authority.
 const approved=deploymentApproval&&strict(deploymentApproval,['verified','verifiedFormalDatabase',...deployFields])&&deploymentApproval.verified===true&&deploymentApproval.verifiedFormalDatabase===true?Object.freeze({...deploymentApproval}):null;
 const trusted=s=>!!approved&&same(approved,s,deployFields)&&active(s,now());
 return async function control(request,env){
  const cfg=await parseFormalSimulationAdmissionPilotScope(env?.WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE,now());
  if(!cfg||!trusted(cfg)||!env?.XILE_DB?.batch||typeof env.XILE_DB.prepare!=='function'||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||env?.WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE||env?.WORLD63_NPC_ECONOMY_ZERO_OPEN||typeof authorize!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return reject('not-open',404);
  const u=new URL(request.url),q=u.searchParams;
  if(u.origin!==host||u.pathname!==path||q.get('feed')!==formalSimulationAdmissionPilotFeed||q.getAll('feed').length!==1)return reject('not-open',404);
  const get=request.method==='GET'&&q.get('view')==='control'&&q.getAll('view').length===1&&[...q.keys()].length===2;
  const post=request.method==='POST'&&[...q.keys()].length===1&&request.headers.get('Origin')===host&&request.headers.get('X-Xile-Map-Mode')==='national-63'&&/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'');
  if(!get&&!post||!['same-origin','none',''].includes(request.headers.get('Sec-Fetch-Site')??'')||(request.headers.get('Origin')!==null&&request.headers.get('Origin')!==host))return reject('invalid-owner-request',400);
  let uid;try{uid=await authorize(request,env)}catch{return reject('owner-authority-unavailable',503)}
  if(uid!==env.XILE_OWNER_UID)return reject('not-authorized',get?404:403);
  if(get)return page();
  if(!await exactPost(request))return reject('invalid-request',400);
  if(!trusted(cfg))return reject('not-open',404);
  const db=env.XILE_DB,start=now();let rows,queries;
  try{
   // Receipt IDs cannot be resubmitted from this endpoint. A reserved scope,
   // including an incomplete one, is reconciled outside this writer only.
   const prior=await db.prepare(priorSQL).bind(cfg.campaignId,cfg.approvalId).first();
   if(!prior||!N(prior.reviewCount)||!N(prior.approvalCount))return reject('preflight-unavailable',503);
   if(prior.reviewCount||prior.approvalCount)return reject('one-shot-already-reserved',409,{reservationState:'retained'});
   const conflict=await db.batch(cfg.slices.map(l=>db.prepare(overlapSQL).bind(cfg.epochId,cfg.epochAt,cfg.manifestId,cfg.appendTrancheId,l.originDistrict,l.firstOrdinal+511,l.firstOrdinal)));
   if(!Array.isArray(conflict)||conflict.length!==3||conflict.some(v=>v?.results?.length!==1||v.results[0].n!==0))return reject('prior-scope-overlap-or-unverified');
   if(!C?.readFormalC38Bridge||!C?.readFormalPopIdentityBatches||!C?.verifyFormalPopIdentityBatchReceipt)return reject('canonical-source-unavailable',503);
   const bridge=await C.readFormalC38Bridge(env),manifest=await bridge?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority);
   if(!manifest||!same(manifest,cfg,['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash'])||manifest.rangePlanHash!==cfg.baseRangePlanHash||manifest.aliasOnly!==true||manifest.authorizesEmployment!==false||manifest.authorizesAssets!==false)return reject('canonical-archive-unverified');
   const live=await Promise.all(cfg.slices.map(l=>readCompactIdentityReviewLiveScope(env,cfg,l.originDistrict,formalCompactIdentityReviewAuthority)));
   if(live.some(v=>!v||v.processedMs<cfg.epochAt||v.worldVersion!==live[0].worldVersion||v.processedMs!==live[0].processedMs))return reject('live-source-scope-unverified');
   rows=await fixedRows(cfg);
   queries=cfg.slices.map((l,i)=>Object.freeze({campaignId:cfg.campaignId,approvalId:cfg.approvalId,...Object.fromEntries(pins.map(k=>[k,cfg[k]])),...l,worldVersion:live[i].worldVersion,worldMs:live[i].processedMs}));
  }catch{return reject('preflight-unavailable',503)}
  if(!trusted(cfg))return reject('not-open',404);
  // One atomic reservation across isolates. Exactly six immutable rows. If
  // the server response is lost after committing them, stop, no group call.
  try{
   const seed=[];
   for(const {review:r} of rows)seed.push(db.prepare(reviewInsert).bind(r.campaignId,r.epochId,r.epochAt,r.manifestId,r.sourceIdentityRoot,r.allocationHash,r.baseRangePlanHash,r.appendTrancheId,r.originDistrict,r.firstOrdinal,r.lastOrdinal,r.approvalReceipt,r.campaignHash));
   for(const {simulation:a} of rows)seed.push(db.prepare(admissionInsert).bind(a.approvalId,a.campaignId,a.campaignHash,a.originDistrict,a.firstOrdinal,a.lastOrdinal,a.approvalReceipt,a.epochId,a.epochAt,a.manifestId,a.sourceIdentityRoot,a.allocationHash,a.baseRangePlanHash,a.appendTrancheId,a.approvalHash));
   const out=await db.batch(seed);
   if(!Array.isArray(out)||out.length!==6||out.some(v=>v?.success!==true||v.meta?.changes!==1))return reject('one-shot-reservation-unconfirmed',409,{reservationState:'unknown',confirmedNewEligibility:null});
  }catch{return reject('one-shot-reservation-unconfirmed',409,{reservationState:'unknown',confirmedNewEligibility:null})}
  if(!trusted(cfg))return reject('reserved-scope-expired',409,{reservationState:'retained'});
  const bound=(q,key)=>trusted(cfg)?rows.find((r,i)=>same(q,queries[i],['campaignId','approvalId',...pins,'originDistrict','firstOrdinal','count']))?.[key]??null:null;
  const group=createCompactSimulationAdmissionGroup({c38:C,readApprovedReviewScope:async(_env,q)=>bound(q,'review'),readApprovedSimulationScope:async(_env,q)=>bound(q,'simulation')});
  let result;try{result=await group.admitGroup(env,queries,compactSimulationGroupAuthority)}catch{return reject('one-shot-group-result-unknown',409,{reservationState:'retained',confirmedNewEligibility:null,timingMs:Math.max(0,now()-start)})}
  const lanes=Array.isArray(result?.lanes)&&result.lanes.length===3?result.lanes.map((l,i)=>safeLane(l,queries[i])):null;
  if(result?.ok!==true||result.allDurable!==true||result.simulationAdmitted!==1536||!lanes||lanes.some(v=>!v)||result.identityMembersAdded!==0||result.actualEmploymentAdded!==0||result.actualActiveResidentsAdded!==0||result.lifeEventsAdded!==0||result.rightsAuthority!==false)return reject('one-shot-group-incomplete-or-unconfirmed',409,{reservationState:'retained',detailCode:typeof result?.code==='string'?result.code:'unverified',confirmedNewEligibility:null,timingMs:Math.max(0,now()-start)});
  const written=result.replayed===false&&result.atomicGroupWrittenByThisCall===true&&result.newSimulationAdmitted===1536;
  if(!written&&!(result.replayed===true&&result.atomicGroupWrittenByThisCall===false&&result.newSimulationAdmitted===0))return reject('one-shot-group-disposition-unconfirmed',409,{reservationState:'retained',confirmedNewEligibility:null});
  return response({ok:true,code:'formal-scheduler-eligibility-receipts-durable',reservationState:'retained',confirmedDurableEligibility:1536,confirmedNewEligibility:written?1536:null,commitDisposition:written?'newly-written':'durable-recovered-no-resubmit',reviewCampaignWrites:3,simulationApprovalWrites:3,lanes,timingMs:Math.max(0,now()-start)},200);
 }
}
