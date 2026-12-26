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
 if(!keys(x,configFields)||x.mode!=='owner-inspection-pop-batch-v1'||!N(x.issuedRealMs)||!N(x.expiresRealMs)||x.issuedRealMs>now||x.expiresRealMs<=now||x.expiresRealMs-x.issuedRealMs>1800000||!S(x.epochId)||!N(x.epochAt,1)||!immutable.slice(2).every(k=>H(x[k]))||!Array.isArray(x.samples)||x.samples.length<1||x.samples.length>3)return null;
 const seen=[];for(const s of x.samples){if(!keys(s,['originDistrict','city','firstOrdinal','count'])||!S(s.originDistrict)||!N(s.city,0,62)||!N(s.firstOrdinal,1,25000000)||!N(s.count,1,512)||s.firstOrdinal+s.count-1>25000000||seen.some(r=>r.originDistrict===s.originDistrict&&r.firstOrdinal<=s.firstOrdinal+s.count-1&&r.firstOrdinal+r.count-1>=s.firstOrdinal))return null;seen.push(s)}
 return x}catch{return null}
}
const scopeSQL=`WITH e AS(SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
 SELECT w.version worldVersion,json_extract(w.body,'$.now') processedMs,e.epoch_id epochId,e.epoch_at epochAt,p.plan_hash baseRangePlanHash,m.manifest_id manifestId,m.allocation_hash allocationHash,json_extract(m.manifest_json,'$.sourceIdentityRoot') sourceIdentityRoot,t.tranche_id appendTrancheId,s.ordinal_first ordinalFirst,s.ordinal_last ordinalLast FROM society_world w CROSS JOIN e JOIN society_pop_generated_policy p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at JOIN world63_c38_allocation_manifest m ON m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash JOIN society_pop_append_tranche_scope t ON t.c38_manifest_id=m.manifest_id AND t.old_allocation_hash=m.allocation_hash AND t.old_range_plan_hash=p.plan_hash JOIN society_pop_append_tranche_activations a ON a.tranche_id=t.tranche_id AND a.epoch_id=e.epoch_id AND a.epoch_at=e.epoch_at JOIN society_pop_append_tranche_shards s ON s.tranche_id=t.tranche_id
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.epoch_id=?1 AND e.epoch_at=?2 AND m.manifest_id=?3 AND t.tranche_id=?4 AND s.origin_district=?5 AND ?6>=s.ordinal_first AND ?7<=s.ordinal_last AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000 AND w.version>=p.world_version AND w.version>=a.world_version AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id) AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=a.approval_id)`;
async function verifiedScope(env,q,readClock){
 try{const r=await env.XILE_DB.prepare(scopeSQL).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,q.originDistrict,q.firstOrdinal,q.firstOrdinal+q.count-1).first();if(!r||!same(r,q)||!N(r.worldVersion,1)||!N(r.processedMs,r.epochAt)||r.ordinalFirst>q.firstOrdinal||r.ordinalLast<q.firstOrdinal+q.count-1)return null;const clock=await readClock(env);if(!clock||clock.paused!==false||!N(clock.worldMs,r.processedMs))return null;return {...Object.fromEntries(immutable.map(k=>[k,r[k]])),worldVersion:r.worldVersion,worldMs:clock.worldMs}}catch{return null}
}
export function createFormalPopulationReviewInspection({authorize,readClock,c38,populationIndexInfo,now=()=>Date.now(),timeoutMs=20000}={}){
 const reader=createFormalPopulationReviewBatchReader({c38,populationIndexInfo,readVerifiedScope:(env,q)=>verifiedScope(env,q,readClock),now});
 let activeConfig=null,busy=false;const cache=new Set();
 return async function review(request,env){
  const cfg=parsePopulationReviewInspection(env?.WORLD63_POP_REVIEW_INSPECTION,now());if(!cfg)return bad('not-open',404);
  const u=new URL(request.url),q=u.searchParams;if(u.origin!==host||u.pathname!==path||q.get('feed')!==formalPopulationReviewInspectionFeed||q.getAll('feed').length!==1||[...q.keys()].length!==1||request.method!=='POST'||request.headers.get('Origin')!==host||request.headers.get('X-Xile-Map-Mode')!=='national-63'||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled')return bad('invalid-owner-request',400);
  if(typeof authorize!=='function'||typeof readClock!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID)return bad('owner-authority-unavailable',503);
  let uid;try{uid=await authorize(request,env)}catch{return bad('owner-authority-unavailable',503)}if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return bad('not-authorized',403);
  let body;try{const r=request.body?.getReader();if(!r)return bad('invalid-request',400);let bytes=0,parts=[];for(;;){const v=await r.read();if(v.done)break;bytes+=v.value.length;if(bytes>128){await r.cancel();return bad('invalid-request',400)}parts.push(v.value)}let merged=new Uint8Array(bytes),off=0;for(const p of parts){merged.set(p,off);off+=p.length}body=JSON.parse(new TextDecoder().decode(merged))}catch{return bad('invalid-request',400)}
  if(!keys(body,['op','sample'])||body.op!=='inspect'||!N(body.sample,0,cfg.samples.length-1))return bad('invalid-sample',400);
  const configKey=JSON.stringify(cfg),s=cfg.samples[body.sample];
  if(activeConfig!==configKey){if(busy)return bad('review-busy',409);cache.clear();activeConfig=configKey}
  if(busy)return bad('review-busy',409);
  // All replay responses are aggregate only and require current same active
  // scope again. A revoked archive cannot be replayed from this cache.
  busy=true;const job=(async()=>{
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
