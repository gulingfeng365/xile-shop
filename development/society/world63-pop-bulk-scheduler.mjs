// Source-only internal bulk coordinator. No public route, cron, deployment or gameplay state mutation.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {compactIdentityReviewCampaignHash} from './world63-pop-compact-identity-review.mjs';
import {compactSimulationAdmissionApprovalHash} from './world63-pop-compact-simulation-admission.mjs';
import {createCompactSimulationAdmissionGroup,compactSimulationGroupAuthority} from './world63-pop-compact-simulation-admission-group.mjs';
export const compactBulkSchedulerAuthority=Symbol('owner-approved formal bulk scheduling eligibility');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const mf=['mode','jobId','formalDatabaseHash','migrationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs',...pins,'worldVersion','worldMs','ranges'];
const rf=['originDistrict','firstOrdinal','lastOrdinal','campaignId','approvalId'];
const pf=['verified','verifiedFormalDatabase','manifestHash','jobId','formalDatabaseHash','migrationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs'];
const K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0,strict=(x,f)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===f.length&&f.every(k=>Object.hasOwn(x,k));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const ds=new Map(populationIndexInfo().districts.map(d=>[d.district,d])),mode='formal-bulk-scheduler-eligibility-v1',leaseMs=120000;
const row=(db,s,...a)=>db.prepare(s).bind(...a).first(),rows=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results,changed=v=>v?.success===true&&v.meta?.changes===1;
const fail=code=>({ok:false,code,formalSchedulerEligibilityOnly:true,actualActiveResidentsAdded:0,identityMembersAdded:0,actualEmploymentAdded:0,lifeEventsAdded:0,rightsAuthority:false});
const scopeKey=s=>sha(['formal-bulk-scheduler-scope-v1',...pins.map(k=>s[k])]);
export const formalBulkManifestHash=s=>sha([mode,...mf.filter(k=>k!=='mode'&&k!=='ranges').map(k=>s[k]),s.ranges.map(r=>rf.map(k=>r[k]))]);
const feasible=a=>{const total=a.reduce((n,q)=>n+q.left,0);return total===0||total>=2&&a.every(q=>q.left<=total-q.left)};
// Deterministic exact <=512 lanes, 2–3 distinct districts. Oldest-served preference;
// if imbalance would strand a district, take largest counts first. No singleton fallback.
export function makeBulkGroupPlan(s){
 let total=0;const by=new Map(),ranges=s.ranges;if(!Array.isArray(ranges)||!ranges.length||ranges.length>1024)throw Error('invalid ranges');
 for(let i=0;i<ranges.length;i++){const r=ranges[i],d=ds.get(r?.originDistrict);if(!strict(r,rf)||!d||!N(r.firstOrdinal)||!N(r.lastOrdinal)||r.firstOrdinal<d.ordinalFirst||r.lastOrdinal>d.ordinalLast||r.firstOrdinal>r.lastOrdinal||!K(r.campaignId)||!K(r.approvalId))throw Error('invalid approved range');
  if(i&&(ranges[i-1].originDistrict>r.originDistrict||(ranges[i-1].originDistrict===r.originDistrict&&ranges[i-1].lastOrdinal>=r.firstOrdinal)))throw Error('noncanonical or overlapping range');
  total+=r.lastOrdinal-r.firstOrdinal+1;if(total>2000000)throw Error('job capacity');let a=by.get(r.originDistrict);if(!a){a={district:r.originDistrict,left:0,turn:-1,lanes:[]};by.set(r.originDistrict,a)}
  for(let n=r.firstOrdinal;n<=r.lastOrdinal;n+=512)a.lanes.push({rangeIndex:i,firstOrdinal:n,count:Math.min(512,r.lastOrdinal-n+1)});a.left=a.lanes.length;
 }
 if(total<2)throw Error('job capacity');let remaining=[...by.values()],groups=[];if(!feasible(remaining))throw Error('unbalanced district lanes; approve another district or single-slice workflow');
 while(remaining.length){const age=[...remaining].sort((a,b)=>a.turn-b.turn||b.left-a.left||a.district.localeCompare(b.district)),largest=[...remaining].sort((a,b)=>b.left-a.left||a.turn-b.turn||a.district.localeCompare(b.district));let chosen;
  for(const order of [age,largest])for(const n of [3,2]){if(chosen||order.length<n)continue;const candidate=order.slice(0,n);candidate.forEach(d=>d.left--);const yes=feasible(remaining);candidate.forEach(d=>d.left++);if(yes)chosen=candidate}
  if(!chosen)throw Error('unschedulable range placement');
  groups.push(chosen.map(d=>{d.left--;d.turn=groups.length;return d.lanes.shift()}));remaining=remaining.filter(d=>d.left);
 }
 return {total,groups};
}
async function validated(s,pin,now){
 if(!strict(s,mf)||s.mode!==mode||!K(s.jobId)||!K(s.epochId)||!N(s.epochAt)||!H(s.formalDatabaseHash)||!pins.slice(2).every(k=>H(s[k]))||!K(s.migrationApprovalReceipt)||!K(s.bulkApprovalReceipt)||s.migrationApprovalReceipt===s.bulkApprovalReceipt||!N(s.worldVersion)||s.worldVersion<1||!N(s.worldMs)||s.worldMs<s.epochAt||!N(s.issuedRealMs)||!N(s.expiresRealMs)||s.expiresRealMs-s.issuedRealMs>6*3600000||now<s.issuedRealMs||now>=s.expiresRealMs||!strict(pin,pf)||pin.verified!==true||pin.verifiedFormalDatabase!==true||!H(pin.manifestHash)||!['jobId','formalDatabaseHash','migrationApprovalReceipt','bulkApprovalReceipt','issuedRealMs','expiresRealMs'].every(k=>pin[k]===s[k]))return null;
 const plan=makeBulkGroupPlan(s),digest=await formalBulkManifestHash(s);if(digest!==pin.manifestHash)return null;return {digest,key:await scopeKey(s),...plan};
}
const groupHash=(digest,index,lanes)=>sha(['formal-bulk-scheduler-group-v1',digest,index,lanes.map(x=>[x.rangeIndex,x.firstOrdinal,x.count])]);
const approvalReadSQL='SELECT c.campaign_hash,c.approval_receipt reviewReceipt,c.first_ordinal reviewFirst,c.last_ordinal reviewLast,a.approval_hash,a.approval_receipt simReceipt,a.first_ordinal simFirst,a.last_ordinal simLast,c.epoch_id epochId,c.epoch_at epochAt,c.manifest_id manifestId,c.source_identity_root sourceIdentityRoot,c.allocation_hash allocationHash,c.base_range_plan_hash baseRangePlanHash,c.append_tranche_id appendTrancheId FROM world63_pop_compact_review_campaign_v1 c JOIN world63_pop_simulation_admission_approval_v1 a ON a.campaign_id=c.campaign_id AND a.campaign_hash=c.campaign_hash AND a.origin_district=c.origin_district AND a.epoch_id=c.epoch_id AND a.epoch_at=c.epoch_at AND a.manifest_id=c.manifest_id AND a.source_identity_root=c.source_identity_root AND a.allocation_hash=c.allocation_hash AND a.base_range_plan_hash=c.base_range_plan_hash AND a.append_tranche_id=c.append_tranche_id WHERE c.campaign_id=? AND a.approval_id=? AND c.origin_district=? AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=c.campaign_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)';
const statusSQL='SELECT * FROM world63_pop_bulk_scheduler_job_v1 WHERE job_id=?',overlappingSQL='SELECT count(*) n FROM world63_pop_compact_identity_review_v1 WHERE epoch_id=? AND epoch_at=? AND manifest_id=? AND append_tranche_id=? AND origin_district=? AND first_ordinal<=? AND last_ordinal>=?';
const qFor=(s,l)=>({...Object.fromEntries(pins.map(k=>[k,s[k]])),campaignId:s.ranges[l.rangeIndex].campaignId,approvalId:s.ranges[l.rangeIndex].approvalId,originDistrict:s.ranges[l.rangeIndex].originDistrict,firstOrdinal:l.firstOrdinal,count:l.count,worldVersion:s.worldVersion,worldMs:s.worldMs});
const count=g=>g.reduce((n,q)=>n+q.count,0),distinct=(s,a,b)=>a.every(x=>b.every(y=>s.ranges[x.rangeIndex].originDistrict!==s.ranges[y.rangeIndex].originDistrict));
const copy=x=>JSON.parse(JSON.stringify(x));
export function createFormalBulkScheduler({manifest,deploymentApproval=null,c38:C,readApprovedReviewScope,readApprovedSimulationScope,now=()=>Date.now()}={}){
 const pin=deploymentApproval&&Object.isFrozen(deploymentApproval)?copy(deploymentApproval):null,s=manifest?copy(manifest):null;let cached;
 const live=()=>s&&pin&&now()>=s.issuedRealMs&&now()<s.expiresRealMs;
 async function context(env,authority){if(authority!==compactBulkSchedulerAuthority||!live()||!env?.XILE_DB?.batch||!C?.readFormalPopIdentityBatches||typeof readApprovedReviewScope!=='function'||typeof readApprovedSimulationScope!=='function')return null;try{return cached??=await validated(s,pin,now())}catch{return null}}
 const json=()=>JSON.stringify(Object.fromEntries(mf.map(k=>[k,k==='ranges'?s.ranges.map(r=>Object.fromEntries(rf.map(f=>[f,r[f]]))):s[k]])));
 const matches=(j,c)=>j?.manifest_hash===c.digest&&j.scope_key===c.key&&j.manifest_json===json()&&j.approved_count===c.total&&j.group_count===c.groups.length;
 async function progress(env,authority){const c=await context(env,authority);if(!c)return fail('bulk-scope-required');const db=env.XILE_DB,j=await row(db,statusSQL,s.jobId);if(!j)return {...fail('bulk-not-registered'),approvedCount:c.total};if(!matches(j,c))return fail('bulk-manifest-drift');
  const r=await row(db,"SELECT coalesce(sum(CASE WHEN status='durable' THEN people_count ELSE 0 END),0) durable,coalesce(sum(CASE WHEN status='durable' AND confirmed_new IS NOT NULL THEN confirmed_new ELSE 0 END),0) knownNew,coalesce(sum(CASE WHEN status='durable' AND confirmed_new IS NULL THEN people_count ELSE 0 END),0) unknownNew,coalesce(sum(CASE WHEN status='blocked' THEN people_count ELSE 0 END),0) blocked,coalesce(sum(CASE WHEN status='reserved' THEN people_count ELSE 0 END),0) reserved,count(*) groups FROM world63_pop_bulk_scheduler_group_v1 WHERE job_id=?",s.jobId);
  return {...fail('bulk-progress'),ok:true,approvedCount:c.total,groupCount:c.groups.length,reservedGroups:r.groups,nextIndex:j.next_index,confirmedHistoricalDurable:r.durable,confirmedNewLowerBound:r.knownNew,durableWithUnknownNovelty:r.unknownNew,blockedCount:r.blocked,reservedCount:r.reserved,undispatchedCount:c.total-r.durable-r.blocked-r.reserved,allGroupsReserved:j.next_index===c.groups.length,complete:r.durable===c.total,countsAreHistoricalNotCurrentActive:true};
 }
 async function approvedRanges(env){
  const db=env.XILE_DB,shared=Object.fromEntries(pins.map(k=>[k,s[k]]));
  for(let i=0;i<s.ranges.length;i+=48){const rs=s.ranges.slice(i,i+48),out=await db.batch(rs.map(r=>db.prepare(approvalReadSQL).bind(r.campaignId,r.approvalId,r.originDistrict)));if(out.length!==rs.length)return false;
   const accepted=await Promise.all(rs.map(async(r,j)=>{const x=out[j]?.results?.[0];if(!x||out[j].results.length!==1||!pins.every(k=>x[k]===s[k])||r.firstOrdinal<x.reviewFirst||r.lastOrdinal>x.reviewLast||r.firstOrdinal<x.simFirst||r.lastOrdinal>x.simLast||x.reviewReceipt===x.simReceipt||!K(x.reviewReceipt)||!K(x.simReceipt))return false;
    const q={...shared,...r,count:Math.min(512,r.lastOrdinal-r.firstOrdinal+1),worldVersion:s.worldVersion,worldMs:s.worldMs},c={...shared,campaignId:r.campaignId,originDistrict:r.originDistrict,firstOrdinal:x.reviewFirst,lastOrdinal:x.reviewLast,approvalReceipt:x.reviewReceipt,campaignHash:x.campaign_hash},a={...shared,campaignId:r.campaignId,campaignHash:x.campaign_hash,approvalId:r.approvalId,originDistrict:r.originDistrict,firstOrdinal:x.simFirst,lastOrdinal:x.simLast,approvalReceipt:x.simReceipt,approvalHash:x.approval_hash};
    const [tc,ta]=await Promise.all([readApprovedReviewScope(env,q),readApprovedSimulationScope(env,q)]);
    return tc?.verified===true&&ta?.verified===true&&Object.keys(c).every(k=>tc[k]===c[k])&&Object.keys(a).every(k=>ta[k]===a[k])&&await compactIdentityReviewCampaignHash(c)===c.campaignHash&&await compactSimulationAdmissionApprovalHash(a)===a.approvalHash
   }));if(!accepted.every(Boolean)||!live())return false
  }return true;
 }
 async function register(env,authority){const c=await context(env,authority);if(!c)return fail('bulk-scope-required');const db=env.XILE_DB;let j=await row(db,statusSQL,s.jobId);if(!j){try{if(!await approvedRanges(env))return fail('bulk-range-approval-unverified');await db.prepare('INSERT INTO world63_pop_bulk_scheduler_job_v1 VALUES(?,?,?,?,?,?,0,?)').bind(s.jobId,c.digest,c.key,json(),c.total,c.groups.length,now()).run()}catch{/* exact readback only */}j=await row(db,statusSQL,s.jobId)}return matches(j,c)?progress(env,authority):fail('bulk-registration-conflict-or-unknown')}
 async function owned(db,token){const r=await row(db,'SELECT token,job_id,expires_real_ms FROM world63_pop_bulk_scheduler_lease_v1 WHERE singleton=1');return !!(live()&&r?.token===token&&r.job_id===s.jobId&&r.expires_real_ms>now())}
 // Reserved rows prevent lease takeover; #941 rechecks live scope before sink.
 // A read-only recovery instance cannot obtain an identity-batch proof.
 function groupsFor(deadline,recovery=false){const wrap=fn=>(env,q)=>live()&&(recovery||now()<deadline)?fn(env,q):null;
  const options={readApprovedReviewScope:wrap(readApprovedReviewScope),readApprovedSimulationScope:wrap(readApprovedSimulationScope)},readOnlyC={...C,readFormalPopIdentityBatches:async()=>null};
  return {writer:createCompactSimulationAdmissionGroup({c38:C,...options}),reader:createCompactSimulationAdmissionGroup({c38:readOnlyC,...options})}
 }
 const exactResult=(r,qs)=>r?.ok===true&&r.allDurable===true&&r.simulationAdmitted===count(qs)&&r.lanes?.length===qs.length&&r.lanes.every((l,i)=>l.originDistrict===qs[i].originDistrict&&l.firstOrdinal===qs[i].firstOrdinal&&l.count===qs[i].count&&H(l.receiptId))&&r.identityMembersAdded===0&&r.actualActiveResidentsAdded===0&&r.actualEmploymentAdded===0&&r.lifeEventsAdded===0&&r.rightsAuthority===false;
 async function reserve(env,c,j,token,wave){const db=env.XILE_DB,t=now(),stmts=[];for(let i=0;i<wave.length;i++){const ix=j.next_index+i,g=wave[i];stmts.push(db.prepare("INSERT INTO world63_pop_bulk_scheduler_group_v1 VALUES(?,?,?,?,?,?,'reserved',NULL,?,NULL,NULL)").bind(s.jobId,ix,await groupHash(c.digest,ix,g),JSON.stringify(g),count(g),token,t))}stmts.push(db.prepare('UPDATE world63_pop_bulk_scheduler_job_v1 SET next_index=? WHERE job_id=? AND next_index=?').bind(j.next_index+wave.length,s.jobId,j.next_index));try{const result=await db.batch(stmts);return Array.isArray(result)&&result.length===stmts.length&&result.every(changed)}catch{return false}}
 async function mark(db,idx,h,token,state,newCount,detail){return changed(await db.prepare("UPDATE world63_pop_bulk_scheduler_group_v1 SET status=?,confirmed_new=?,finished_real_ms=?,detail=? WHERE job_id=? AND group_index=? AND group_hash=? AND token=? AND (status='reserved' OR (status='blocked' AND ?='durable'))").bind(state,newCount,now(),detail,s.jobId,idx,h,token,state).run())}
 async function runOne(env,c,idx,g,token,group){const db=env.XILE_DB,h=await groupHash(c.digest,idx,g),qs=g.map(l=>qFor(s,l));if(!await owned(db,token))return fail('bulk-reserved-not-dispatched');
  const states=await db.batch(qs.map(q=>db.prepare(overlappingSQL).bind(q.epochId,q.epochAt,q.manifestId,q.appendTrancheId,q.originDistrict,q.firstOrdinal+q.count-1,q.firstOrdinal))),found=states.map(x=>x.results?.[0]?.n);if(found.length!==qs.length||found.some(n=>!N(n)))return fail('bulk-readback-unknown');
  const prior=found.every(n=>n===1),none=found.every(n=>n===0);if(!prior&&!none){await mark(db,idx,h,token,'blocked',null,'mixed-or-overlapping-prior-receipts');return fail('bulk-prior-overlap')}
  if(!await owned(db,token))return fail('bulk-reserved-not-dispatched');
  const r=await (prior?group.reader:group.writer).admitGroup(env,qs,compactSimulationGroupAuthority);if(!exactResult(r,qs)){await mark(db,idx,h,token,'blocked',null,String(r?.code??'group-outcome-unknown').slice(0,100));return fail('bulk-group-blocked')}
  const novel=prior?0:r.replayed===true?null:r.newSimulationAdmitted===count(g)?count(g):null;const marked=await mark(db,idx,h,token,'durable',novel,prior?'verified-existing-no-source':novel===null?'durable-recovered-unknown-new':'confirmed-new');return marked?{ok:true,count:count(g),confirmedNew:novel,verifiedExisting:prior}:fail('bulk-progress-write-unknown')
 }
 async function runWave(env,authority){const c=await context(env,authority);if(!c)return fail('bulk-scope-required');const db=env.XILE_DB,token=crypto.randomUUID(),t=now(),deadline=Math.min(t+leaseMs,s.expiresRealMs);let lock;
  try{lock=await db.prepare("INSERT INTO world63_pop_bulk_scheduler_lease_v1 VALUES(1,?,?,?) ON CONFLICT(singleton) DO UPDATE SET token=excluded.token,job_id=excluded.job_id,expires_real_ms=excluded.expires_real_ms WHERE world63_pop_bulk_scheduler_lease_v1.expires_real_ms<=? AND NOT EXISTS(SELECT 1 FROM world63_pop_bulk_scheduler_group_v1 WHERE status='reserved')").bind(token,s.jobId,deadline,t).run()}catch{return fail('bulk-lease-unknown')}
  if(!changed(lock))return fail('bulk-busy-or-unresolved-reservation');
  try{const j=await row(db,statusSQL,s.jobId);if(!matches(j,c))return fail('bulk-register-first');const reserved=await row(db,"SELECT count(*) n FROM world63_pop_bulk_scheduler_group_v1 WHERE status='reserved'");if(reserved.n!==0)return fail('bulk-unresolved-reservation');
   if(j.next_index===c.groups.length)return await progress(env,authority);
   const a=c.groups[j.next_index],b=c.groups[j.next_index+1],wave=b&&distinct(s,a,b)?[a,b]:[a];if(!await owned(db,token)||!await reserve(env,c,j,token,wave))return fail('bulk-reservation-unknown');
   const group=groupsFor(deadline),result=await Promise.allSettled(wave.map((g,i)=>runOne(env,c,j.next_index+i,g,token,group)));return {...await progress(env,authority),wave:result.map(x=>x.status==='fulfilled'?x.value:fail('bulk-reserved-outcome-unknown'))};
  }finally{await db.prepare("DELETE FROM world63_pop_bulk_scheduler_lease_v1 WHERE singleton=1 AND token=? AND NOT EXISTS(SELECT 1 FROM world63_pop_bulk_scheduler_group_v1 WHERE status='reserved' AND token=?)").bind(token,token).run().catch(()=>{})}
 }
 // Read-only receipt reconciliation cannot reissue source requests or sink writes.
 async function reconcile(env,authority){const c=await context(env,authority);if(!c)return fail('bulk-scope-required');const db=env.XILE_DB,j=await row(db,statusSQL,s.jobId);if(!matches(j,c))return fail('bulk-manifest-drift');const l=await row(db,'SELECT * FROM world63_pop_bulk_scheduler_lease_v1 WHERE singleton=1');if(l&&l.expires_real_ms>now())return fail('bulk-busy');
  const entries=await rows(db,"SELECT * FROM world63_pop_bulk_scheduler_group_v1 WHERE job_id=? AND status IN ('reserved','blocked') ORDER BY CASE status WHEN 'reserved' THEN 0 ELSE 1 END,group_index LIMIT 8",s.jobId),g=groupsFor(null,true);let recovered=0;
  for(const r of entries){const plan=c.groups[r.group_index];if(!plan||r.group_hash!==await groupHash(c.digest,r.group_index,plan)||r.lanes_json!==JSON.stringify(plan))return fail('bulk-reservation-drift');const qs=plan.map(q=>qFor(s,q)),v=await g.reader.admitGroup(env,qs,compactSimulationGroupAuthority);if(exactResult(v,qs)&&await mark(db,r.group_index,r.group_hash,r.token,'durable',null,'read-only-durable-reconciliation'))recovered+=count(plan)}
  return {...await progress(env,authority),recoveredHistoricalCount:recovered};
 }
 return Object.freeze({register,runWave,progress,reconcile});
}
