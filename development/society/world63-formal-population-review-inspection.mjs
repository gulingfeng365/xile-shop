// Owner-controlled, default-off inspection of explicit read-only C38 slices.
// Retains existing canonical host and XILE_OWNER_UID. No public identity rows,
// credentials, state mutations, application, appointment, or payment.
import {createFormalPopulationReviewBatchReader,formalPopulationReviewReadAuthority} from './world63-formal-population-review-read.mjs';
export const formalPopulationReviewInspectionFeed='occupation-population-review-inspection';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',Vary:'Cookie'};
const N=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const keys=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const bad=(code,status)=>Response.json({ok:false,code,writes:0,actualEmploymentAdded:0},{status,headers});
const configFields=['mode','issuedRealMs','expiresRealMs','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','samples'];
const immutable=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const same=(a,b)=>immutable.every(k=>a?.[k]===b?.[k]);
export function parsePopulationReviewInspection(raw,now=Date.now()){
 if(typeof raw!=='string'||raw.length>8192||!N(now))return null;try{const x=JSON.parse(raw);
 if(!keys(x,configFields)||!['owner-inspection-pop-batch-v1','owner-inspection-pop-batch-parallel-v2'].includes(x.mode)||!N(x.issuedRealMs)||!N(x.expiresRealMs)||x.issuedRealMs>now||x.expiresRealMs<=now||x.expiresRealMs-x.issuedRealMs>1800000||!S(x.epochId)||!N(x.epochAt,1)||!immutable.slice(2).every(k=>H(x[k]))||!Array.isArray(x.samples)||x.samples.length<1||x.samples.length>3)return null;
 const seen=[];for(const s of x.samples){if(!keys(s,['originDistrict','city','firstOrdinal','count'])||!S(s.originDistrict)||!N(s.city,0,62)||!N(s.firstOrdinal,1,25000000)||!N(s.count,1,512)||s.firstOrdinal+s.count-1>25000000||seen.some(r=>r.originDistrict===s.originDistrict&&r.firstOrdinal<=s.firstOrdinal+s.count-1&&r.firstOrdinal+r.count-1>=s.firstOrdinal))return null;seen.push(s)}
 if(x.mode==='owner-inspection-pop-batch-parallel-v2'&&(x.samples.length<2||new Set(x.samples.map(s=>s.originDistrict)).size!==x.samples.length))return null;
 return x}catch{return null}
}
const scopeSQL=`WITH e AS(SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedMs,e.epoch_id epochId,e.epoch_at epochAt,p.plan_hash baseRangePlanHash,m.manifest_id manifestId,m.allocation_hash allocationHash,json_extract(m.manifest_json,'$.sourceIdentityRoot') sourceIdentityRoot,t.tranche_id appendTrancheId,s.ordinal_first ordinalFirst,s.ordinal_last ordinalLast FROM society_world w CROSS JOIN e JOIN society_pop_generated_policy p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.old_allocation_hash=m.allocation_hash AND t.old_range_plan_hash=p.plan_hash JOIN society_pop_append_tranche_activations a ON a.tranche_id=t.tranche_id AND a.epoch_id=e.epoch_id AND a.epoch_at=e.epoch_at JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.epoch_id=?1 AND e.epoch_at=?2 AND m.manifest_id=?3 AND t.tranche_id=?4 AND s.origin_district=?5 AND ?6>=s.ordinal_first AND ?7<=s.ordinal_last AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND w.version>=p.world_version AND w.version>=a.world_version AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id) AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=a.approval_id)`;
async function verifiedScope(env,q,readClock){
 try{const r=await env.XILE_DB.prepare(scopeSQL).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1).first();if(!r||!same(r,q)||!N(r.worldVersion,1)||!N(r.processedMs,r.epochAt)||r.ordinalFirst>q.firstOrdinal||r.ordinalLast<q.firstOrdinal+q.count-1)return null;const clock=await readClock(env);if(!clock||clock.paused!==false||!N(clock.worldMs,r.processedMs))return null;return {...Object.fromEntries(immutable.map(k=>[k,r[k]])),worldVersion:r.worldVersion,worldMs:clock.worldMs}}catch{return null}
}
async function verifiedScopeGroup(env,drafts,readClock){
 try{if(!Array.isArray(drafts)||drafts.length<2||drafts.length>3||typeof env?.XILE_DB?.batch!=='function')return null;
  const stmts=drafts.map(q=>env.XILE_DB.prepare(scopeSQL).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1));
  const snapshots=await env.XILE_DB.batch(stmts);if(!Array.isArray(snapshots)||snapshots.length!==drafts.length)return null;
  const rows=snapshots.map(x=>x?.results?.[0]);if(rows.some((r,i)=>!r||!same(r,drafts[i])||!N(r.worldVersion,1)||!N(r.processedMs,r.epochAt)||r.ordinalFirst>drafts[i].firstOrdinal||r.ordinalLast<drafts[i].firstOrdinal+drafts[i].count-1||r.worldVersion!==rows[0]?.worldVersion||r.processedMs!==rows[0]?.processedMs))return null;
  const clock=await readClock(env);if(!clock||clock.paused!==false||!N(clock.worldMs,rows[0].processedMs))return null;
  return rows.map(r=>({...Object.fromEntries(immutable.map(k=>[k,r[k]])),worldVersion:r.worldVersion,worldMs:clock.worldMs}));
 }catch{return null}
}
function controlPage(cfg){
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('');
 const buttons=cfg.mode==='owner-inspection-pop-batch-parallel-v2'?'<button type="button" data-sample="all">并行核验 '+cfg.samples.length+' 个独立批片（'+cfg.samples.reduce((n,s)=>n+s.count,0)+' 人）</button>':cfg.samples.map((s,i)=>'<button type="button" data-sample="'+i+'">核验批片 '+(i+1)+'（'+s.count+' 人）</button>').join('');
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>正式人口批核</title><style nonce="'+nonce+'">:root{color-scheme:light dark;font:16px system-ui,sans-serif}body{max-width:48rem;margin:2rem auto;padding:0 1rem}button{display:block;margin:1rem 0;padding:.8rem 1rem;min-height:44px;width:100%;text-align:left;font:inherit}pre{white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid;padding:1rem}p{line-height:1.5}</style><h1>正式人口批核</h1><p>只核验已批准的固定批片。每个批片最多512人；并行模式仅在站长另行批准后使用，最多3个互不相交行政区批片；不会录用、发薪、改写身份或保存进度。每次只点击一个按钮，等待结果。成功后本页不再重复请求。</p><section aria-label="核验批片">'+buttons+'</section><p id="status" role="status" aria-live="polite">等待操作</p><pre id="result" aria-label="聚合结果"></pre><script nonce="'+nonce+'">"use strict";const buttons=[...document.querySelectorAll("button[data-sample]")],done=new Set(),status=document.getElementById("status"),out=document.getElementById("result");let running=false;const number=(v)=>Number.isSafeInteger(v)&&v>=0?v:null;function safeView(v){const keys=["sample","completedLanes","requestedLanes","totalWallMs","identityReviewed","checkedAge","checkedAdults","materialized","qualificationReviewed","verifiedOpportunitySlots","observedWorldVersion","elapsedMs","writes","actualEmploymentAdded"];const safe={};if(v.phaseTimings&&typeof v.phaseTimings==="object"){safe.phaseTimings={};for(const k of ["ownerGateMs","wholeRequestMs","routeScopeMs","contextClockMs","bridgeMs","localPinMs","initialScopeQueueMs","initialScopeMs","privateGroupQueueMs","privateGroupMs","privateArchiveMs","privateCatalogMs","privateTotalMs","initialCollisionQueueMs","initialCollisionMs","finalArchiveMs","finalCheckpointQueueMs","finalCheckpointMs","formalGroupTotalMs"])if(number(v.phaseTimings[k])!==null)safe.phaseTimings[k]=v.phaseTimings[k];if(typeof v.phaseTimings.bridgeCold==="boolean")safe.phaseTimings.bridgeCold=v.phaseTimings.bridgeCold}for(const k of keys){const n=number(v[k]);if(n!==null||v[k]===null)safe[k]=n}if(v.counts&&typeof v.counts==="object"){safe.counts={};for(const k of ["identity-unverified","age-unverified","underage","life-unverified","life-incapacitated","life-injured-or-recovering","deceased","employment-unverified","already-employed","qualification-offer-source-unavailable","eligible-to-apply","qualification-not-met"])if(number(v.counts[k])!==null)safe.counts[k]=v.counts[k]}return safe}function show(v){const safe=safeView(v);if(Array.isArray(v.results))safe.results=v.results.map(safeView);out.textContent=JSON.stringify(safe,null,2)}for(const b of buttons)b.addEventListener("click",async()=>{const sample=b.dataset.sample==="all"?"all":Number(b.dataset.sample);if(running||done.has(sample))return;running=true;for(const t of buttons)t.disabled=true;out.textContent="";status.textContent=sample==="all"?"正在并行核验独立批片…":"正在核验批片 "+(sample+1)+"…";try{const r=await fetch("/api/world/world63/society?feed=occupation-population-review-inspection",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Xile-Map-Mode":"national-63"},body:JSON.stringify(sample==="all"?{op:"inspect-all"}:{op:"inspect",sample})});const v=await r.json();if(r.ok&&v.ok===true&&(sample==="all"?v.contract==="formal-population-review-parallel-inspection-v2":v.sample===sample)&&v.writes===0&&v.actualEmploymentAdded===0){done.add(sample);show(v);status.textContent="核验成功（只读）"}else{if(sample==="all"||r.status===409&&v.code==="already-reviewed")done.add(sample);if(sample==="all"&&Array.isArray(v.results))show(v);status.textContent="未完成：HTTP "+r.status+"（本页不自动重试）"}}catch{if(sample==="all")done.add(sample);status.textContent="请求失败（本页不自动重试）"}finally{running=false;for(const t of buttons)t.disabled=done.has(t.dataset.sample==="all"?"all":Number(t.dataset.sample))}});</script></html>';
 return new Response(html,{status:200,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'",'Permissions-Policy':'camera=(), microphone=(), geolocation=()'}});
}
export function createFormalPopulationReviewInspection({authorize,readClock,c38,populationIndexInfo,now=()=>Date.now(),timeoutMs=20000}={}){
 const reader=createFormalPopulationReviewBatchReader({c38,populationIndexInfo,readVerifiedScope:(env,q)=>verifiedScope(env,q,readClock),readVerifiedScopeGroup:(env,qs)=>verifiedScopeGroup(env,qs,readClock),now});
 let activeConfig=null,busy=false,parallelAttempted=false;const cache=new Set();
 return async function review(request,env){
  const requestStarted=Date.now();const cfg=parsePopulationReviewInspection(env?.WORLD63_POP_REVIEW_INSPECTION,now());if(!cfg)return bad('not-open',404);
  const u=new URL(request.url),q=u.searchParams;
  if(request.method==='GET'&&u.origin===host&&u.pathname===path&&q.get('feed')===formalPopulationReviewInspectionFeed&&q.getAll('feed').length===1&&q.get('view')==='control'&&q.getAll('view').length===1&&[...q.keys()].length===2){
   if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||typeof authorize!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID||!['same-origin','none',''].includes(request.headers.get('Sec-Fetch-Site')??'')||(request.headers.get('Origin')!==null&&request.headers.get('Origin')!==host))return bad('not-open',404);
   let uid;try{uid=await authorize(request,env)}catch{return bad('not-open',404)}if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return bad('not-open',404);
   return controlPage(cfg)
  }
  if(u.origin!==host||u.pathname!==path||q.get('feed')!==formalPopulationReviewInspectionFeed||q.getAll('feed').length!==1||[...q.keys()].length!==1||request.method!=='POST'||request.headers.get('Origin')!==host||request.headers.get('X-Xile-Map-Mode')!=='national-63'||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled')return bad('invalid-owner-request',400);
  if(typeof authorize!=='function'||typeof readClock!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return bad('owner-authority-unavailable',503);
  let uid;try{uid=await authorize(request,env)}catch{return bad('owner-authority-unavailable',503)}if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return bad('not-authorized',403);
  let body;try{const r=request.body?.getReader();if(!r)return bad('invalid-request',400);let bytes=0,parts=[];for(;;){const v=await r.read();if(v.done)break;bytes+=v.value.length;if(bytes>128){await r.cancel();return bad('invalid-request',400)}parts.push(v.value)}let merged=new Uint8Array(bytes),off=0;for(const p of parts){merged.set(p,off);off+=p.length}body=JSON.parse(new TextDecoder().decode(merged))}catch{return bad('invalid-request',400)}
  const parallel=cfg.mode==='owner-inspection-pop-batch-parallel-v2';
  if(parallel?(!keys(body,['op'])||body.op!=='inspect-all'):(!keys(body,['op','sample'])||body.op!=='inspect'||!N(body.sample,0,cfg.samples.length-1)))return bad('invalid-sample',400);
  const configKey=JSON.stringify(cfg),s=cfg.samples[body.sample];
  if(activeConfig!==configKey){if(busy)return bad('review-busy',409);cache.clear();parallelAttempted=false;activeConfig=configKey}
  if(busy)return bad('review-busy',409);
  // All replay responses are aggregate only and require current same active
  // scope again. A revoked archive cannot be replayed from this cache.
  const ownerGateMs=Math.max(0,Math.min(120000,Date.now()-requestStarted));busy=true;const job=(async()=>{
   if(parallel){
    // One authorized operation per explicit v2 config, up to three independent
    // districts. No durable replay or reauthorization; root controls global
    // concurrency. Each lane verifies its current scope and archival proof.
    if(parallelAttempted)return bad('already-reviewed',409);
    parallelAttempted=true;const started=now();
    const drafts=cfg.samples.map((s,i)=>({...Object.fromEntries(immutable.map(k=>[k,cfg[k]])),...s,campaignId:'owner-pop-inspection-parallel',partitionId:'sample-'+i}));
    if(!parsePopulationReviewInspection(env.WORLD63_POP_REVIEW_INSPECTION,now())||activeConfig!==configKey)return bad('not-open',404);
    const group=await reader.group(env,drafts,formalPopulationReviewReadAuthority),values=group??drafts.map(()=>null);
    if(!parsePopulationReviewInspection(env.WORLD63_POP_REVIEW_INSPECTION,now())||activeConfig!==configKey)return bad('not-open',404);
    const results=values.map((v,sample)=>v?.ok===true?{ok:true,sample,identityReviewed:v.identityReviewed,checkedAge:v.checkedAge,checkedAdults:v.checkedAdults,materialized:v.materialized,counts:v.counts,qualificationReviewed:v.qualificationReviewed,verifiedOpportunitySlots:v.verifiedOpportunitySlots,observedWorldVersion:v.observedWorldVersion,elapsedMs:v.elapsedMs,writes:0,actualEmploymentAdded:0}:{ok:false,sample,code:v?.retryable?'review-retryable':'review-unverified',identityReviewed:0,writes:0,actualEmploymentAdded:0});
    const complete=results.filter(x=>x.ok===true),ok=complete.length===cfg.samples.length;
    const sum=k=>complete.reduce((n,x)=>n+(Number.isSafeInteger(x[k])?x[k]:0),0),counts={};for(const x of complete)for(const [k,v]of Object.entries(x.counts))counts[k]=(counts[k]||0)+v;
    return Response.json({ok,contract:'formal-population-review-parallel-inspection-v2',code:ok?'reviewed':'review-incomplete',requestedLanes:cfg.samples.length,completedLanes:complete.length,identityReviewed:sum('identityReviewed'),checkedAge:sum('checkedAge'),checkedAdults:sum('checkedAdults'),materialized:sum('materialized'),qualificationReviewed:sum('qualificationReviewed'),counts,results,totalWallMs:Math.max(0,now()-started),sameWorldSnapshot:false,phaseTimings:ok?Object.freeze({...group?.phaseTimings,ownerGateMs,wholeRequestMs:Math.max(0,Math.min(120000,Date.now()-requestStarted))}):null,verifiedOpportunitySlots:null,writes:0,actualEmploymentAdded:0,authorizesPay:false},{status:ok?200:409,headers});
   }
   const draft={...Object.fromEntries(immutable.map(k=>[k,cfg[k]])),...s};
   const scope=await verifiedScope(env,draft,readClock);if(!scope)return bad('scope-unverified',409);
   if(!parsePopulationReviewInspection(env.WORLD63_POP_REVIEW_INSPECTION,now())||activeConfig!==configKey)return bad('not-open',404);
   // Do not expose cached evidence after possible private archive revocation.
   // Duplicate inspection is rejected without another identity RPC.
   if(cache.has(body.sample))return bad('already-reviewed',409);
   const planned={...scope,...s,campaignId:'owner-pop-inspection',partitionId:'sample-'+body.sample};
   const r=await reader(env,planned,formalPopulationReviewReadAuthority);if(!r?.ok)return bad(r?.retryable?'review-retryable':'review-unverified',r?.retryable?503:409);
   if(!parsePopulationReviewInspection(env.WORLD63_POP_REVIEW_INSPECTION,now())||activeConfig!==configKey)return bad('not-open',404);
   const result={ok:true,contract:'formal-population-review-inspection-v1',sample:body.sample,mode:r.mode,identityReviewed:r.identityReviewed,checkedAge:r.checkedAge,checkedAdults:r.checkedAdults,materialized:r.materialized,counts:r.counts,qualificationReviewed:r.qualificationReviewed,verifiedOpportunitySlots:r.verifiedOpportunitySlots,observedWorldVersion:r.observedWorldVersion,elapsedMs:r.elapsedMs,replayed:false,remoteReadPerformed:true,writes:0,actualEmploymentAdded:0,authorizesPay:false};
   cache.add(body.sample);return Response.json(result,{headers});
  })().catch(()=>bad('review-unavailable',503)).finally(()=>{busy=false});
  // If the caller times out, keep the in-process job busy until it resolves;
  // do not create a second RPC while the first may still be active.
  let timer;try{return await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>resolve(bad('review-timeout',504)),timeoutMs)})])}finally{clearTimeout(timer)}
 }
}
