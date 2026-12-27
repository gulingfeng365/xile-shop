// Protected, prospective owner control. No public registration, clock writer,
// migration runner or player/NPC legal authority. One bounded wave per request.
import {makeNationalQualificationRanges,previousWindows,nationalQualificationRangeDigest} from './world63-pop-national-600k-ranges.mjs';
import {formalNationalActivityOwnerPage} from './world63-pop-national-activity-owner-page.mjs';
import {formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {ACTIVITY_POLICY,ACTIVITY_MAX_STEP_MS,createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,formalPopulationActivityApprovalHash} from './world63-pop-national-daily-activity.mjs';
export const formalActivityOwnerFeed='formal-national-pop-activity-owner-v1';
const mode='formal-national-pop-activity-control-v1',maxWave=12,budgetMs=20000,host='https://xn--fjqs1p.shop';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const approvalPinKeys=['verified','verifiedFormalDatabase','scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','initializationJobId','initializationApprovalId','issuedRealMs','expiresRealMs'];
const fields=['mode','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','initializationJobId','initializationApprovalId','issuedRealMs','expiresRealMs',...pins,'approvedCount','sourcePlanDigest','startWorldMs','endWorldMs','minimumActivityMs'];
const K=v=>typeof v==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(v),H=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),N=(v,l=0,u=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=l&&v<=u;
const strict=(o,ks)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
const previousScopes=['WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_NPC_ECONOMY_ZERO_OPEN','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE','WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE'];
const previousWriterOpen=env=>previousScopes.some(k=>!!env[k]&&env[k]!=='disabled');
const canonicalPins=s=>Object.fromEntries(pins.map(k=>[k,s[k]]));
const windows=Object.freeze([...previousWindows.map(([originDistrict,firstOrdinal,lastOrdinal])=>({originDistrict,firstOrdinal,lastOrdinal})),...makeNationalQualificationRanges().map(({originDistrict,firstOrdinal,lastOrdinal})=>({originDistrict,firstOrdinal,lastOrdinal}))].sort((a,b)=>a.firstOrdinal-b.firstOrdinal).map(Object.freeze));
const plan=Object.freeze(windows.flatMap((w,wi)=>{const out=[];for(let first=w.firstOrdinal;first<=w.lastOrdinal;first+=512)out.push(Object.freeze([wi,w.originDistrict,first,Math.min(first+511,w.lastOrdinal)]));return out}));
export const formalActivityOwnerPlan=()=>({approvedCount:600000,priorCount:32256,newCount:567744,windows:windows.length,partitions:plan.length,maxWave,plan:plan.map(p=>p.slice())});
export const formalActivityOwnerScopeDigest=async s=>sha([mode,...fields.map(k=>s[k])]);
export async function parseFormalActivityOwnerScope(raw,now=Date.now()){
 try{
  if(typeof raw!=='string'||raw.length>20000)return null;const s=JSON.parse(raw);
  if(!strict(s,[...fields,'scopeDigest'])||s.mode!==mode||![s.jobId,s.migrationApprovalReceipt,s.activityApprovalReceipt,s.initializationJobId,s.initializationApprovalId,s.epochId].every(K)||![s.formalDatabaseHash,s.sourcePlanDigest,...pins.slice(2).map(k=>s[k]),s.scopeDigest].every(H)||s.approvedCount!==600000||s.migrationApprovalReceipt===s.activityApprovalReceipt||s.initializationJobId!==s.initializationApprovalId||!N(s.epochAt,1)||!N(s.issuedRealMs)||!N(s.expiresRealMs,s.issuedRealMs+1)||s.expiresRealMs-s.issuedRealMs>21600000||now<s.issuedRealMs||now>=s.expiresRealMs||!N(s.startWorldMs,s.epochAt)||!N(s.endWorldMs,s.startWorldMs+1)||!N(s.minimumActivityMs,1,ACTIVITY_MAX_STEP_MS)||s.endWorldMs-s.startWorldMs<s.minimumActivityMs||s.sourcePlanDigest!==await nationalQualificationRangeDigest()||s.scopeDigest!==await formalActivityOwnerScopeDigest(s))return null;
  if(plan.reduce((n,p)=>n+p[3]-p[2]+1,0)!==600000||windows.some((w,i)=>i>0&&w.firstOrdinal<=windows[i-1].lastOrdinal))return null;
  return Object.freeze({...s});
 }catch{return null}
}
function pinOK(s,p){return Object.isFrozen(p)&&strict(p,approvalPinKeys)&&p.verified===true&&p.verifiedFormalDatabase===true&&same(s,p,approvalPinKeys.slice(2))}
// Bind exact persisted initializer receipt and approval hashes to every planned
// window. This is a trusted server adapter result, never caller input.
function pinnedPlan(init){
 if(!Array.isArray(init?.slotProofs)||init.slotProofs.length!==plan.length)return null;
 const by=new Map(init.slotProofs.map(x=>[x.firstOrdinal,x]));
 if(by.size!==plan.length)return null;
 const out=[],receipts=new Set();
 for(const p of plan){const v=by.get(p[2]),window=windows[p[0]];if(!v||v.originDistrict!==p[1]||v.firstOrdinal!==p[2]||v.lastOrdinal!==p[3]||!H(v.receiptId)||!H(v.approvalHash)||receipts.has(v.receiptId))return null;receipts.add(v.receiptId);out.push([...p,v.receiptId,v.approvalHash])}
 return JSON.stringify(out);
}
// Each exact, disjoint reviewed window is split into canonical <=512 receipts;
// stored head rows count one participant at most once even after many ticks.
// Probe exact receipt primary keys from the immutable plan; do not materialize
// the national qualified set before its LEFT JOIN. EXISTS is equivalent to
// the prior inner join under receipt PK and approval (id,district) uniqueness.
const manifestCTE=`WITH plan AS (SELECT json_extract(value,'$[0]') wi,json_extract(value,'$[1]') district,json_extract(value,'$[2]') first,json_extract(value,'$[3]') last,json_extract(value,'$[4]') pinned_receipt,json_extract(value,'$[5]') pinned_init_hash FROM json_each(?)),
 matches AS (
 SELECT p.*,r.receipt_id,r.reviewed_count,r.observed_world_ms,i.state_id,i.initialization_world_ms,i.initialized_count,i.reserved_count,
 t.sequence,t.through_world_ms,t.active_count,t.tick_hash,t.world_version activity_world_version,
 (p.last-p.first+1) expected_count
 FROM plan p LEFT JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=p.pinned_receipt AND r.origin_district=p.district AND r.first_ordinal=p.first AND r.last_ordinal=p.last
 AND r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.source_identity_root=? AND r.allocation_hash=? AND r.base_range_plan_hash=? AND r.append_tranche_id=?
 AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
 AND EXISTS(SELECT 1 FROM world63_pop_simulation_admission_v1 ad JOIN world63_pop_simulation_admission_approval_v1 aa ON aa.approval_id=ad.approval_id AND aa.approval_hash=ad.approval_hash AND aa.origin_district=r.origin_district AND aa.campaign_id=r.campaign_id AND aa.campaign_hash=r.campaign_hash WHERE ad.receipt_id=r.receipt_id AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=ad.approval_id))
 LEFT JOIN world63_pop_initial_simulation_partition_v1 i ON i.receipt_id=r.receipt_id AND i.initialization_approval_id=? AND i.initialization_approval_hash=p.pinned_init_hash
 LEFT JOIN world63_pop_initial_simulation_approval_v1 ia ON ia.receipt_id=i.receipt_id AND ia.initialization_approval_id=i.initialization_approval_id AND ia.approval_hash=i.initialization_approval_hash
 LEFT JOIN world63_pop_activity_tick_v1 t ON t.state_id=i.state_id AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_activity_tick_v1 z WHERE z.state_id=i.state_id)
 WHERE (i.state_id IS NULL OR ia.approval_hash IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=?)
 )`;
const totalsSQL=manifestCTE+` SELECT COUNT(*) partitions,SUM(expected_count) plan_count,
 COALESCE(SUM(reviewed_count),0) eligible,COALESCE(SUM(initialized_count),0) initialized,COALESCE(SUM(reserved_count),0) initialization_reserved,
 COALESCE(SUM(CASE WHEN sequence IS NOT NULL THEN active_count ELSE 0 END),0) latest_tick_actors,
 COALESCE(SUM(CASE WHEN through_world_ms>=initialization_world_ms+? THEN active_count ELSE 0 END),0) minimum_duration_actors,
 COALESCE(SUM(CASE WHEN sequence IS NOT NULL THEN 1 ELSE 0 END),0) ticked_partitions,
 COALESCE(SUM(CASE WHEN through_world_ms>=initialization_world_ms+? THEN 1 ELSE 0 END),0) duration_partitions,
 COALESCE(SUM(CASE WHEN state_id IS NOT NULL AND (sequence IS NULL OR through_world_ms<initialization_world_ms+?) AND initialization_world_ms+?<=? AND initialization_world_ms+?<=? AND COALESCE(through_world_ms,initialization_world_ms)>=? THEN 1 ELSE 0 END),0) ready_partitions,
 COALESCE(SUM(CASE WHEN state_id IS NOT NULL AND (sequence IS NULL OR through_world_ms<initialization_world_ms+?) AND (initialization_world_ms+?>? OR COALESCE(through_world_ms,initialization_world_ms)<?) THEN 1 ELSE 0 END),0) outside_approved_window,
 MIN(through_world_ms) min_through_world_ms,MAX(through_world_ms) max_through_world_ms
 FROM matches`;
const readySQL=manifestCTE+` SELECT wi,district,first,last,receipt_id,state_id,initialization_world_ms,COALESCE(sequence,0) expected_sequence FROM matches
 WHERE state_id IS NOT NULL AND (sequence IS NULL OR through_world_ms<initialization_world_ms+?) AND initialization_world_ms+?<=? AND initialization_world_ms+?<=? AND COALESCE(through_world_ms,initialization_world_ms)>=?
 ORDER BY CASE WHEN sequence IS NULL THEN 0 ELSE 1 END,first LIMIT ?`;
const globalSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') processedWorldMs
 FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e
 JOIN society_pop_generated_policy p ON p.epoch_id=e.request_id AND p.epoch_at=e.world_ms AND p.plan_hash=?
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=? AND m.epoch_id=p.epoch_id AND m.epoch_at=p.epoch_at AND m.range_plan_hash=p.plan_hash AND m.allocation_hash=? AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=?
 JOIN society_pop_append_tranche_scope t ON t.tranche_id=? AND t.epoch_id=p.epoch_id AND t.epoch_at=p.epoch_at AND t.c38_manifest_id=m.manifest_id AND t.old_range_plan_hash=p.plan_hash AND t.old_range_hash=m.district_ranges_hash AND t.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations v ON v.tranche_id=t.tranche_id AND v.epoch_id=p.epoch_id AND v.epoch_at=p.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=v.approval_id AND k.tranche_id=t.tranche_id AND k.expected_world_version=v.world_version
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.request_id=? AND e.world_ms=? AND w.version>=p.world_version AND w.version>=v.world_version AND p.generated_count=600000 AND p.linked_old_count=0 AND t.scope_kind='all-complement' AND t.selected_count=24400000 AND t.total_admitted=25000000
 AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=m.manifest_id)
 AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.approval_id=v.approval_id OR z.tranche_id=t.tranche_id)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=?)
 AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=?)`;
const approvalSelect='SELECT approval_hash FROM world63_pop_activity_approval_v1 WHERE activity_approval_id=? AND origin_district=? AND first_ordinal=? AND last_ordinal=?';
const approvalInsert='INSERT INTO world63_pop_activity_approval_v1 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM world63_pop_activity_approval_v1 WHERE activity_approval_id=? AND origin_district=? AND first_ordinal=?)';
const bound=(db,q,...v)=>db.prepare(q).bind(...v);
const baseArgs=(s,tablePlan)=>[tablePlan,...pins.map(k=>s[k]),s.initializationApprovalId,s.initializationApprovalId];
const outFlags={rightsAuthority:false,actualResidentsAdded:0,actualEmploymentAdded:0,actualAttendanceAdded:0,actualPurchasesAdded:0,worldClockWrites:0};
const failure=code=>({ok:false,code,...outFlags});
function result(status,body){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
function approvalValues(a){return [a.activityApprovalId,a.initializationApprovalId,a.approvalReceipt,a.policyId,...pins.map(k=>a[k]),a.originDistrict,a.firstOrdinal,a.lastOrdinal,a.startWorldMs,a.endWorldMs,a.issuedRealMs,a.expiresRealMs,a.approvalHash]}
async function scopeApproval(s,w){const a={activityApprovalId:s.jobId,initializationApprovalId:s.initializationApprovalId,approvalReceipt:s.activityApprovalReceipt,policyId:ACTIVITY_POLICY,...canonicalPins(s),...w,startWorldMs:s.startWorldMs,endWorldMs:s.endWorldMs,issuedRealMs:s.issuedRealMs,expiresRealMs:s.expiresRealMs};a.approvalHash=await formalPopulationActivityApprovalHash(a);return {...a,verified:true}}
async function snapshot(db,s){
 const row=await bound(db,globalSQL,s.baseRangePlanHash,s.manifestId,s.allocationHash,s.sourceIdentityRoot,s.appendTrancheId,s.epochId,s.epochAt,s.jobId,s.initializationApprovalId).first();
 return row&&N(row.worldVersion,1)&&N(row.processedWorldMs,s.epochAt)?row:null
}
async function totals(db,s,w,tablePlan){
 const n=s.minimumActivityMs;
 const r=await bound(db,totalsSQL,...baseArgs(s,tablePlan),n,n,n,n,w.processedWorldMs,n,s.endWorldMs,s.startWorldMs,n,n,s.endWorldMs,s.startWorldMs).first();
 if(!r||r.partitions!==plan.length||r.plan_count!==600000||![r.eligible,r.initialized,r.initialization_reserved,r.latest_tick_actors,r.minimum_duration_actors,r.ticked_partitions,r.duration_partitions,r.ready_partitions,r.outside_approved_window].every(x=>N(x))||r.initialized+r.initialization_reserved>r.eligible||r.latest_tick_actors>r.initialized||r.minimum_duration_actors>r.latest_tick_actors)return null;
 return {ok:true,jobId:s.jobId,approvedScopePeople:600000,eligiblePersistedPeople:r.eligible,initializedSimulationActors:r.initialized,canonicalReserveAtInitialization:r.initialization_reserved,distinctActorsAtLatestCommittedTicks:r.latest_tick_actors,actorsWithMinimumCommittedDuration:r.minimum_duration_actors,plannedPartitions:r.partitions,tickedPartitions:r.ticked_partitions,minimumDurationPartitions:r.duration_partitions,readyPartitions:r.ready_partitions,outsideApprovedWindowPartitions:r.outside_approved_window,worldVersion:w.worldVersion,processedWorldMs:w.processedWorldMs,minCommittedThroughWorldMs:r.min_through_world_ms,maxCommittedThroughWorldMs:r.max_through_world_ms,minimumActivityMs:n,countsAreDistinctPerPartition:true,actualCurrentPhysicalPresence:null,...outFlags};
}
// Ordinary current-time readiness retains the original <=5-minute #970
// condition. Only a fully committed fixed first 2h historical scope may use
// the already signed, actually settled manual catch-up bound. No world write,
// calendar reset, cron, wider window or current physical assertion is granted.
const historicalProofKeys=['approvalId','epochId','epochAt','throughWorldMs','issuedRealMs','expiresRealMs','settledThroughWorldMs','settledWorldVersion','receipt','worldVersion','processedWorldMs'];
export function classifyFormalActivityClock(s,w,clock,bound=null,now=Date.now()){
 if(clock?.source!=='formal-committed-processed-clock-v1'||clock.epochId!==s.epochId||clock.epochAt!==s.epochAt||clock.worldVersion!==w.worldVersion||clock.processedWorldMs!==w.processedWorldMs||clock.paused===true)return null;
 if(clock.readyForActualActivities===true)return {mode:'live-processed-ready'};
 const end=s.endWorldMs,lag=clock.authoritativeWorldMs-w.processedWorldMs;
 if(s.minimumActivityMs!==ACTIVITY_MAX_STEP_MS||!N(w.worldVersion,1)||!N(w.processedWorldMs,end)||clock.ok!==true||clock.paused!==false||!N(clock.authoritativeWorldMs,w.processedWorldMs)||!N(clock.clockRevision)||!N(clock.tick)||clock.tick!==Math.floor(w.processedWorldMs/14400000)||clock.maxActualEventWorldMs!==w.processedWorldMs||!N(lag,300001)||clock.lagMs!==lag||clock.readyForActualActivities!==false)return null;
 if(bound?.ok!==true||bound.source!=='formal-approved-catchup-bound-v1'||bound.verifiedSignedScope!==true||bound.allowScheduled!==false||bound.receiptConfirmed!==true||bound.worldClockWrites!==0||bound.writes!==0||bound.worldVersion!==w.worldVersion||bound.processedWorldMs!==w.processedWorldMs||(typeof bound.approvalId!=='string'||!bound.approvalId.length||bound.approvalId.length>160)||typeof bound.receipt!=='string'||!/^formal-idle-catchup:[a-f0-9]{64}$/.test(bound.receipt)||!same(bound,s,['epochId','epochAt'])||!N(bound.issuedRealMs)||!N(bound.expiresRealMs,bound.issuedRealMs+1)||now<bound.issuedRealMs||now>=bound.expiresRealMs||!N(bound.throughWorldMs,end)||!N(bound.settledThroughWorldMs,end,bound.throughWorldMs)||bound.settledThroughWorldMs>w.processedWorldMs||!N(bound.settledWorldVersion,1,w.worldVersion))return null;
 return {mode:'historical-first-cycle-committed',proof:Object.freeze(Object.fromEntries(historicalProofKeys.map(k=>[k,bound[k]]))),clockRevision:clock.clockRevision,clockWorldMs:clock.authoritativeWorldMs}
}
const clockFlags=(mode,s,clock)=>({activityClockMode:mode.mode,historicalFirstCycleOnly:mode.mode==='historical-first-cycle-committed',frozenActivityWindowEndWorldMs:s.endWorldMs,authoritativeLagMs:N(clock.lagMs)?clock.lagMs:null,currentContinuousSimulationProven:false});
export function createFormalNationalActivityOwnerControl({authorize,stateInitializer,readClock,readProcessedClock,readApprovedCatchupBound=null,readApprovedInitializationJob, deploymentApproval,now=Date.now}={}){
 const busy=new Set(),planCache=new WeakMap();
 return async function handler(request,env){
  const url=new URL(request.url);if(url.origin!==host||url.pathname!=='/api/world/world63/society'||url.searchParams.get('feed')!==formalActivityOwnerFeed||[...url.searchParams.keys()].some(k=>k!=='feed')||url.searchParams.getAll('feed').length!==1)return result(404,failure('not-found'));
  if(typeof authorize!=='function'||typeof readClock!=='function'||typeof readProcessedClock!=='function'||typeof readApprovedInitializationJob!=='function'||!stateInitializer?.readInitializedPartition||!stateInitializer?.readState||!env?.XILE_DB?.batch||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||previousWriterOpen(env))return result(404,failure('unavailable'));
  const s=await parseFormalActivityOwnerScope(env.WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE,now());if(!s||!pinOK(s,deploymentApproval))return result(404,failure('unavailable'));
  let uid;try{uid=await authorize(request,env)}catch{}if(uid!==env.XILE_OWNER_UID)return result(403,failure('owner-required'));
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')return result(400,failure('same-origin-required'));
  let op='status';if(request.method==='POST'){if(request.headers.get('Origin')!==url.origin||request.headers.get('X-Xile-Map-Mode')!=='national-63')return result(400,failure('same-origin-required'));let q;try{const reader=request.body?.getReader();if(!reader)throw Error('body');let n=0,parts=[];for(;;){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>64){await reader.cancel();throw Error('body')};parts.push(r.value)}const b=new Uint8Array(n);let pos=0;for(const v of parts){b.set(v,pos);pos+=v.length}q=JSON.parse(new TextDecoder().decode(b))}catch{return result(400,failure('request-invalid'))}if(!strict(q,['op'])||q.op!=='next-wave')return result(400,failure('request-invalid'));op=q.op}else if(request.method!=='GET')return result(405,failure('method-invalid'));
  // Verify initialization controller's independently approved exact scope,
  // not inferred from an eligibility campaign or historic first-600k range.
  let init;try{init=await readApprovedInitializationJob(env,{jobId:s.initializationJobId,initializationApprovalId:s.initializationApprovalId,formalDatabaseHash:s.formalDatabaseHash,...canonicalPins(s)})}catch{}
  if(init?.verified!==true||init.jobId!==s.initializationJobId||init.initializationApprovalId!==s.initializationApprovalId||init.approvedCount!==600000||init.sourcePlanDigest!==s.sourcePlanDigest||!same(init,s,pins))return result(409,failure('initialization-job-unverified'));
  let tablePlan=Object.isFrozen(init)?planCache.get(init):null;if(!tablePlan){tablePlan=pinnedPlan(init);if(tablePlan&&Object.isFrozen(init)&&Object.isFrozen(init.slotProofs)&&init.slotProofs.every(Object.isFrozen))planCache.set(init,tablePlan)}if(!tablePlan)return result(409,failure('initializer-receipt-plan-unverified'));
  const db=env.XILE_DB,before=now();let w,status;
  try{w=await snapshot(db,s);status=w&&await totals(db,s,w,tablePlan)}catch{}
  if(!status)return result(409,failure('source-or-scope-unavailable'));
  if(op==='status'){if((request.headers.get('Accept')||'').split(',').some(x=>x.trim().split(';')[0]==='text/html'))return formalNationalActivityOwnerPage();return result(200,status);}
  if(busy.has(s.jobId))return result(409,failure('wave-in-flight'));
  busy.add(s.jobId);
  try{
   if(now()-before>=budgetMs)return result(409,failure('wave-budget-spent-before-work'));
   const clock=await readProcessedClock(env);
   // Do not inspect approval/receipt evidence on the ordinary readiness path.
   const proofBound=clock?.readyForActualActivities!==true&&typeof readApprovedCatchupBound==='function'?await readApprovedCatchupBound(env):null;
   const mode=classifyFormalActivityClock(s,w,clock,proofBound,now());
   if(!mode)return result(409,{...status,code:'ordinary-committed-world-clock-catchup-needed',ok:false});
   const historical=mode.mode==='historical-first-cycle-committed';
   const proofStillExact=async(e,commitClock=null)=>{
    const current=await snapshot(db,s),live=await readProcessedClock(e);
    if(!current||current.worldVersion!==w.worldVersion||current.processedWorldMs!==w.processedWorldMs)return false;
    const signed=historical&&typeof readApprovedCatchupBound==='function'?await readApprovedCatchupBound(e):null,next=classifyFormalActivityClock(s,current,live,signed,now());
    if(!next||next.mode!==mode.mode)return false;
    if(historical&&(!same(next.proof,mode.proof,historicalProofKeys)||next.clockRevision!==mode.clockRevision||next.clockWorldMs<mode.clockWorldMs||commitClock&&(next.clockRevision!==commitClock.revision||next.clockWorldMs<commitClock.worldMs)))return false;
    return true;
   };
   const n=s.minimumActivityMs,selected=(await bound(db,readySQL,...baseArgs(s,tablePlan),n,n,w.processedWorldMs,n,s.endWorldMs,s.startWorldMs,maxWave).all()).results;
   if(!Array.isArray(selected)||selected.length>maxWave)return result(409,failure('planned-wave-unavailable'));
   if(!selected.length)return result(200,{...status,...clockFlags(mode,s,clock),code:status.outsideApprovedWindowPartitions?'activity-window-scope-incomplete':'no-ready-partitions',confirmedNewTicks:0,confirmedDurableTicks:0,waitingForEligibilityOrInitialization:status.eligiblePersistedPeople<600000||status.initializedSimulationActors+status.canonicalReserveAtInitialization<600000});
   const allowed=new Map(),approvalCache=new Map();
   for(const x of selected){
    const part=plan.find(p=>p[0]===x.wi&&p[1]===x.district&&p[2]===x.first&&p[3]===x.last),window=windows[x.wi];
    if(!part||!window||!H(x.receipt_id)||!H(x.state_id)||!N(x.expected_sequence)||allowed.has(x.receipt_id))return result(409,failure('planned-receipt-mismatch'));
    let a=approvalCache.get(x.wi);if(!a){a=await scopeApproval(s,window);approvalCache.set(x.wi,a)}allowed.set(x.receipt_id,{a,x});
   }
   const seeds=[...new Map([...allowed.values()].map(v=>[v.a.approvalHash,v.a])).values()];
   const statements=seeds.map(a=>bound(db,approvalInsert,...approvalValues(a),a.activityApprovalId,a.originDistrict,a.firstOrdinal));
   try{await db.batch(statements)}catch{}
   const checked=await db.batch(seeds.map(a=>bound(db,approvalSelect,a.activityApprovalId,a.originDistrict,a.firstOrdinal,a.lastOrdinal)));
   if(checked.length!==seeds.length||checked.some((r,i)=>r.results?.length!==1||r.results[0].approval_hash!==seeds[i].approvalHash))return result(409,failure('activity-approval-write-unconfirmed'));
   if(now()-before>=budgetMs||!await parseFormalActivityOwnerScope(env.WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE,now()))return result(409,failure('wave-budget-or-scope-expired-before-tick'));
   const scheduler=createFormalPopulationActivityScheduler({
    readInitializedPartition:(e,q)=>stateInitializer.readInitializedPartition(e,q,formalPopulationStateAuthority),
    readInitializedPartitions:typeof stateInitializer.readInitializedPartitions==='function'?async(e,qs)=>{const groups=[];for(let i=0;i<qs.length;i+=3)groups.push(qs.slice(i,i+3));const r=await Promise.all(groups.map(g=>g.length===1?stateInitializer.readInitializedPartition(e,g[0],formalPopulationStateAuthority).then(v=>v?[v]:null):stateInitializer.readInitializedPartitions(e,g,formalPopulationStateAuthority)));return r.every(Array.isArray)?r.flat():null}:null,batchReads:typeof stateInitializer.readInitializedPartitions==='function',
    readPopulationState:(e,q)=>stateInitializer.readState(e,q,formalPopulationStateAuthority),
    readApprovedActivityScope:async(_e,q)=>{const p=allowed.get(q.receiptId);return p&&q.stateId===p.x.state_id&&q.firstOrdinal===p.x.first&&q.lastOrdinal===p.x.last&&q.initializationApprovalId===s.initializationApprovalId&&q.activityApprovalId===s.jobId&&same(q,s,pins)?p.a:null},
    readClock,now,expectedProcessedHead:{worldVersion:w.worldVersion,processedWorldMs:w.processedWorldMs},expectedHistoricalClock:historical?{revision:mode.clockRevision,worldMs:mode.clockWorldMs}:null,firstCycleMaxMs:s.minimumActivityMs,verifyHistoricalHeadBeforeCommit:historical?proofStillExact:null
   });
   const q=selected.map(x=>({...canonicalPins(s),receiptId:x.receipt_id,activityApprovalId:s.jobId,expectedSequence:x.expected_sequence}));
   const r=await scheduler.advanceWave(env,q,formalPopulationActivityAuthority);
   const latest=await snapshot(db,s),next=latest&&await totals(db,s,latest,tablePlan);
   if(!next)return result(409,{...failure('postwave-status-unconfirmed'),noResubmit:true,confirmedNewTicks:r.confirmedNewTicks??null,confirmedDurableTicks:r.confirmedDurableTicks??null});
   const consistentAfter=await proofStillExact(env);
   if(!consistentAfter)return result(409,{...next,...clockFlags(mode,s,clock),ok:false,code:'clock-head-or-approval-changed-after-wave',noResubmit:true,confirmedNewTicks:r.confirmedNewTicks??null,confirmedDurableTicks:r.confirmedDurableTicks??null,activePeopleAtCommittedWaveTicks:r.activePeopleAtCommittedTicks??0});
   return result(r.ok?200:409,{...next,...clockFlags(mode,s,clock),ok:r.ok,code:r.code,noResubmit:r.noResubmit===true||r.confirmedNewTicks===null,confirmedNewTicks:r.confirmedNewTicks,confirmedDurableTicks:r.confirmedDurableTicks??null,activePeopleAtCommittedWaveTicks:r.activePeopleAtCommittedTicks??0});
  }catch{return result(409,{...failure('wave-unconfirmed'),noResubmit:true})}finally{busy.delete(s.jobId)}
 };
}
