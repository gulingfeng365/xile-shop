// Isolated #840/#849 review queue candidate. No production binding, public
// endpoint, approval, salary, appointment or population writes. Only the
// existing private assessment owner + isolated immutable checkpoint can finish.
import {planPopulationReviewPartitions,reconcilePopulationReviewPartitionReceipts,acknowledgePopulationReviewPartitions,populationReviewPartitionAuthority as PA} from './world63-population-review-partitions.mjs';
import {populationBaselineV1} from './world63-pop-generated-baseline-v1.mjs';
export const populationReviewQueueCandidateAuthority=Symbol('isolated population review queue candidate');
const U={actualEmployment:null,realVacancies:null,approvedPayrollBudget:null,authorizesEmployment:false,authorizesPay:false,authorizesAttendance:false,productionWrites:0};
const N=x=>Number.isSafeInteger(x)&&x>=0,K=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const base=populationBaselineV1.map(r=>r.slice(0,3)),fields=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const scopeFields=['epochId','epochAt','worldVersion','worldMs','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const outcomes=['identity-unverified','underage','age-unverified','life-unverified','life-incapacitated','life-injured-or-recovering','deceased','employment-unverified','already-employed','no-verified-vacancy','qualification-unverified','qualification-not-met','eligible-to-apply'];
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]),asJSON=x=>JSON.stringify(x),read=x=>{try{return JSON.parse(x)}catch{return null}};
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(asJSON(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const fail=reason=>({ok:false,reason,actualReviewed:0,cursorAdvanced:false,...U});
function scoped(config){const s=config?.scope,i=config?.identityScope;return K(config?.campaignId)&&i&&s&&s.scopeHash===i.appendTrancheId&&same(s,i,['epochId','epochAt'])&&s.version===i.worldVersion&&s.worldMs===i.worldMs&&[i.manifestId,i.sourceIdentityRoot,i.allocationHash,i.baseRangePlanHash,i.appendTrancheId].every(H)&&N(config.target)&&config.target>=1&&config.target<=2000000&&N(config.batchSize)&&config.batchSize>=1&&config.batchSize<=512}
function planOf(c,cursor){return scoped(c)?planPopulationReviewPartitions({scope:c.scope,baseline:base,cursor,target:c.target,batchSize:c.batchSize},PA):null}
const configJSON=c=>asJSON({campaignId:c.campaignId,scope:c.scope,identityScope:Object.fromEntries(scopeFields.map(k=>[k,c.identityScope[k]])),target:c.target,batchSize:c.batchSize});
const rowScope=(v,c)=>same(v,c.identityScope,fields)&&N(v.worldVersion)&&v.worldVersion>=c.identityScope.worldVersion&&N(v.worldMs)&&v.worldMs>=c.identityScope.worldMs;
const matchCounts=(x,n)=>x&&Object.keys(x).join(',')===outcomes.join(',')&&outcomes.every(k=>N(x[k]))&&outcomes.reduce((a,k)=>a+x[k],0)===n;
// #849 and #1440 accept snapshot receipts up to 180 characters. Keep
// local request and campaign IDs on their independent 160 character limit.
const validOfferReceipt=x=>typeof x==='string'&&x.length>0&&x.length<=180&&x.trim()===x;
const countScope=(x,n)=>matchCounts(x?.counts,n)&&N(x.checkedAge)&&N(x.checkedAdults)&&x.checkedAdults<=x.checkedAge&&x.checkedAge<=n&&N(x.verifiedOpportunitySlots)&&x.verifiedOpportunitySlots<=512&&H(x.identityBatchReceipt)&&validOfferReceipt(x.offerSnapshotReceipt);
const queryFor=(c,s)=>({...c.identityScope,campaignId:c.campaignId,partitionId:s.sliceId,originDistrict:s.originDistrict,city:s.city,firstOrdinal:s.first,count:s.count});
async function assessmentDigest(c,s,v){return digest([scopeFields.map(k=>v.scope[k]),c.campaignId,s.sliceId,s.originDistrict,s.city,s.first,s.count,v.identityBatchReceipt,v.offerSnapshotReceipt,v.verifiedOpportunitySlots,v.counts,v.checkedAge,v.checkedAdults])}
function matchingPartition(p,c,s,complete){return p&&p.partition_id===s.sliceId&&p.origin_district===s.originDistrict&&p.city===s.city&&p.first_ordinal===s.first&&p.last_ordinal===s.last&&asJSON(read(p.scope_json))===asJSON(c.identityScope)&&p.next_ordinal===(complete?s.last+1:s.first)&&p.processed===(complete?s.count:0)&&N(p.last_world_version)&&N(p.last_world_ms)&&p.last_world_version>=c.identityScope.worldVersion&&p.last_world_ms>=c.identityScope.worldMs}
async function receipt(c,s,p){
 // Null result is genuinely uncommitted; any partial/corrupt persisted result
 // is a hard blocker, not a missing slot that may be silently overwritten.
 if(p?.digest==null){if(p?.partition_id!=null&&!matchingPartition(p,c,s,false))throw Error('partition-scope-conflict');return null}
 const v=read(p.summary_json);
 if(!matchingPartition(p,c,s,true)||p.batch_first!==s.first||p.batch_count!==s.count||!H(p.digest)||!v||!rowScope(v.scope,c)||p.last_world_version!==v.scope.worldVersion||p.last_world_ms!==v.scope.worldMs||v.originDistrict!==s.originDistrict||v.city!==s.city||!countScope(v,s.count)||p.digest!==await assessmentDigest(c,s,v))throw Error('checkpoint-receipt-unverified');
 return {source:'formal-population-review-batch-owner',committed:true,verified:true,scopeHash:s.scopeHash,epochId:s.epochId,epochAt:s.epochAt,originDistrict:s.originDistrict,first:s.first,last:s.last,count:s.count,sliceId:s.sliceId,receiptId:p.digest,actualReviewed:s.count,identityBatchReceipt:v.identityBatchReceipt};
}
const listSQL=`WITH ids AS(SELECT value id FROM json_each(?1))
 SELECT ids.id,p.partition_id,p.origin_district,p.city,p.scope_json,p.first_ordinal,p.last_ordinal,p.next_ordinal,p.processed,p.last_world_version,p.last_world_ms,b.first_ordinal batch_first,b.count batch_count,b.digest,b.summary_json
 FROM ids LEFT JOIN formal_assessment_partition p ON p.campaign_id=?2 AND p.partition_id=ids.id LEFT JOIN formal_assessment_batch b ON b.campaign_id=?2 AND b.partition_id=ids.id`;
async function listReceipts(db,c,slices){
 const receipts=[],missing=[];for(let i=0;i<slices.length;i+=128){const batch=slices.slice(i,i+128),rows=await all(db,listSQL,asJSON(batch.map(x=>x.sliceId)),c.campaignId),map=new Map(rows.map(x=>[x.id,x]));
  if(rows.length!==batch.length||map.size!==batch.length)throw Error('checkpoint-receipt-cardinality');for(const s of batch){if(!map.has(s.sliceId))throw Error('checkpoint-receipt-cardinality');const r=await receipt(c,s,map.get(s.sliceId));if(r)receipts.push(r);else missing.push(s)}}
 if(new Set(receipts.map(r=>r.identityBatchReceipt)).size!==receipts.length)throw Error('duplicate-identity-batch-receipt');
 return {receipts,missing}
}
const rowSQL='SELECT campaign_id,config_json,cursor_json,revision,last_request,last_reviewed FROM formal_review_queue_candidate WHERE campaign_id=?';
export async function initializePopulationReviewQueueCandidate(db,config,authority){
 if(authority!==populationReviewQueueCandidateAuthority||!db?.prepare||!scoped(config))return fail('isolated-authority-or-domain');
 try{
  const p=planOf(config,null);if(!p?.ok)return fail('invalid-domain');
  const json=configJSON(config),cursor=asJSON(p.startCursor);
  const prior=await get(db,rowSQL,config.campaignId);if(prior)return prior.config_json===json?{ok:true,replayed:true,revision:prior.revision,writes:0,...U}:fail('campaign-config-conflict');
  await get(db,'INSERT INTO formal_review_queue_candidate(campaign_id,config_json,cursor_json,revision,last_request,last_reviewed) VALUES(?,?,?,0,NULL,0) RETURNING revision',config.campaignId,json,cursor);
  const after=await get(db,rowSQL,config.campaignId);if(after?.config_json!==json||after.cursor_json!==cursor||after.revision!==0)return fail('queue-initialization-conflict');
  return {ok:true,revision:0,writes:1,...U}
 }catch{return fail('queue-initialization-unavailable')}
}
export async function runPopulationReviewQueueCandidate({db,campaignId,expectedRevision,requestId,maxSlices=8,attemptOffset=0,readAssessment,storeAssessment}={},authority){
 if(authority!==populationReviewQueueCandidateAuthority||!db?.prepare||!K(campaignId)||!K(requestId)||!N(expectedRevision)||!N(attemptOffset)||!N(maxSlices)||maxSlices<1||maxSlices>32||typeof readAssessment!=='function'||typeof storeAssessment!=='function')return fail('isolated-authority-or-request');
 let writes=0;
 try{
  const row=await get(db,rowSQL,campaignId),c=read(row?.config_json),cursor=read(row?.cursor_json);
  if(!row||!scoped(c)||c.campaignId!==campaignId||!cursor||!N(row.revision)||!N(row.last_reviewed))return fail('queue-unavailable');
  if(row.revision!==expectedRevision){if(row.revision===expectedRevision+1&&row.last_request===requestId)return {ok:true,replayed:true,actualReviewed:0,previousRoundReviewed:row.last_reviewed,revision:row.revision,cursor,cursorAdvanced:false,writes:0,...U};return fail('queue-cursor-revision-conflict')}
  if(row.last_request===requestId)return fail('request-already-used');
  const plan=planOf(c,cursor);if(!plan?.ok)return fail('queue-plan-conflict');
  if(plan.planned===0)return {ok:true,exhausted:true,actualReviewed:0,revision:row.revision,cursor,cursorAdvanced:false,writes:0,...U};
  const existing=await listReceipts(db,c,plan.slices),knownIdentity=new Set(existing.receipts.map(r=>r.identityBatchReceipt));let attempted=0,held=0,newVerified=0;
  const offset=existing.missing.length?attemptOffset%existing.missing.length:0,window=existing.missing.slice(offset).concat(existing.missing.slice(0,offset)).slice(0,maxSlices);
  for(const s of window){
   attempted++;let o;try{o=await readAssessment(queryFor(c,s))}catch{held++;continue}
   const v=o?.assessment;if(o?.ok!==true||o.contract!=='formal-assessment-owner-preflight-v1'||o.state!=='assessment-candidate'||o.checkpointPermitted!==true||o.actualEmploymentAdded!==0||o.authorizesEmployment!==false||o.authorizesPay!==false||o.approvedPayrollBudget!==null||o.actualAvailableVacancies!==null||o.writes!==0||o.authorizesAttendance!==false||!v){held++;continue}
   if(v.ok!==true||v.contract!=='formal-job-assessment-batch-v1'||v.actualEmploymentAdded!==0||v.writes!==0||v.authorizesEmployment!==false||v.authorizesPay!==false||v.authorizesAttendance!==false||v.campaignId!==c.campaignId||v.partitionId!==s.sliceId||v.originDistrict!==s.originDistrict||v.city!==s.city||v.firstOrdinal!==s.first||v.count!==s.count||!rowScope(v.scope,c)||!countScope(v,s.count)||o.qualifiedToApply!==v.counts['eligible-to-apply']||knownIdentity.has(v.identityBatchReceipt)||v.digest!==await assessmentDigest(c,s,v)){held++;continue}
   // Register a one-slice partition; this lets independent out-of-order
   // results recover while the round cursor stays unchanged. Existing owner
   // checkpoint schema guards overlap, immutability, exact cursor and digest.
   let partition=await get(db,'SELECT * FROM formal_assessment_partition WHERE campaign_id=? AND partition_id=?',c.campaignId,s.sliceId);
   if(!partition){try{const p=await get(db,'INSERT INTO formal_assessment_partition VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING partition_id',c.campaignId,s.sliceId,s.originDistrict,s.city,asJSON(c.identityScope),s.first,s.last,s.first,0,c.identityScope.worldVersion,c.identityScope.worldMs);if(p)writes++}catch{}partition=await get(db,'SELECT * FROM formal_assessment_partition WHERE campaign_id=? AND partition_id=?',c.campaignId,s.sliceId)}
   if(!matchingPartition(partition,c,s,false)){const recovered=await listReceipts(db,c,[s]);if(recovered.receipts.length===1&&recovered.receipts[0].receiptId===v.digest){knownIdentity.add(v.identityBatchReceipt);continue}held++;continue}
   let stored;try{stored=await storeAssessment(db,v)}catch{}
   const actual=await listReceipts(db,c,[s]);if(actual.receipts.length!==1||actual.receipts[0].receiptId!==v.digest){held++;continue}
   // Checkpoint readback, not callback status, is the commit receipt. Recover
   // transport-loss after a successful commit, but never invent a receipt.
   writes+=stored?.writes??0;newVerified+=s.count;knownIdentity.add(v.identityBatchReceipt)
  }
  const final=await listReceipts(db,c,plan.slices),check=reconcilePopulationReviewPartitionReceipts(plan,final.receipts,PA);
  if(!check.ok)return {...fail('review-receipt-conflict'),writes};
  // Rotate over the remaining slices. Successful items disappeared from
  // the list, so adding 'attempted' to the old offset would skip work.
  const pendingIndex=new Map(check.pending.map((s,i)=>[s.sliceId,i]));
  let nextAttemptOffset=0;
  for(let i=0;i<existing.missing.length&&pendingIndex.size;i++){
   const id=existing.missing[(offset+attempted+i)%existing.missing.length].sliceId;
   if(pendingIndex.has(id)){nextAttemptOffset=pendingIndex.get(id);break}
  }
  if(!check.complete)return {ok:true,revision:row.revision,cursor,cursorAdvanced:false,actualReviewed:0,verifiedInPendingRound:check.verifiedReviewed,newVerifiedInPendingRound:newVerified,remainingSlices:check.pending.length,nextAttemptOffset,attempted,held,writes,...U};
  const a=acknowledgePopulationReviewPartitions(plan,final.receipts,PA);if(!a.ok||a.actualReviewed!==plan.planned)return {...fail('round-incomplete'),writes};
  const next=asJSON(a.cursor);let advanced;
  try{advanced=await get(db,'UPDATE formal_review_queue_candidate SET cursor_json=?,revision=revision+1,last_request=?,last_reviewed=? WHERE campaign_id=? AND revision=? AND cursor_json=? RETURNING revision',next,requestId,a.actualReviewed,campaignId,row.revision,row.cursor_json)}catch{}
  const current=await get(db,rowSQL,campaignId);if(current?.revision!==row.revision+1||current.cursor_json!==next||current.last_request!==requestId||current.last_reviewed!==a.actualReviewed)return {...fail('round-cursor-commit-conflict'),writes};
  return {ok:true,revision:current.revision,cursor:a.cursor,cursorAdvanced:!!advanced,recoveredRoundCommit:!advanced,actualReviewed:advanced?a.actualReviewed:0,previousRoundReviewed:a.actualReviewed,attempted,held,remainingSlices:0,writes:writes+(advanced?1:0),...U}
 }catch{return {...fail('queue-source-or-checkpoint-unavailable'),writes}}
}
