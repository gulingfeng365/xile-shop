// Source-only, internal bounded read model. This deliberately does not seed or
// advance the existing persisted activity tick cursor, and does not replay gaps.
import {formalPopulationStateAuthority} from '../../society/world63-pop-initial-simulation-state.mjs';
import {activityNames,modelDailyActivity} from '../../society/world63-pop-national-daily-activity.mjs';

export const currentProjectionAuthority=Symbol('internal current compact model aggregate reader');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x), H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min, eq=(a,b,ks)=>a&&b&&ks.every(k=>a[k]===b[k]);
const exact=(o,ks)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const counts=()=>Object.fromEntries(activityNames.map(n=>[n,0]));
const flags=Object.freeze({simulationOnly:true,projectionOnly:true,currentContinuousSimulationProven:false,formalPresence:false,rightsAuthority:false,historicalWindowComputed:false,currentActivityPersisted:false,writes:0,actualResidentsAdded:0,actualEmploymentAdded:0,actualAttendanceAdded:0,actualPurchasesAdded:0,actualTravelAdded:0,actualOccupancyWrites:0,assetWrites:0,worldClockWrites:0});
const unknown=code=>({ok:false,code,modelIntentCounts:null,asOfWorldMs:null,...flags});
const refsOK=r=>exact(r,[...pins,'receiptId'])&&K(r.epochId)&&N(r.epochAt,1)&&pins.slice(2).every(k=>H(r[k]))&&H(r.receiptId);
const clockOK=c=>c?.ok===true&&c.source==='formal-committed-processed-clock-v1'&&K(c.epochId)&&N(c.epochAt,1)&&N(c.worldVersion,1)&&N(c.processedWorldMs,c.epochAt)&&N(c.authoritativeWorldMs,c.processedWorldMs)&&c.lagMs===c.authoritativeWorldMs-c.processedWorldMs&&N(c.clockRevision)&&c.paused===false&&c.maxActualEventWorldMs===c.processedWorldMs&&c.readyForActualActivities===(c.lagMs<=300000)&&c.writes===0&&c.clockWrites===0;
const clockKeys=['epochId','epochAt','worldVersion','processedWorldMs','clockRevision'];
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const fenceSQL=`SELECT 1 ok FROM world63_pop_initial_simulation_partition_v1 p
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=p.receipt_id
 JOIN world63_pop_simulation_admission_v1 a ON a.receipt_id=r.receipt_id
 JOIN world63_pop_simulation_admission_approval_v1 sa ON sa.approval_id=a.approval_id AND sa.approval_hash=a.approval_hash AND sa.campaign_id=r.campaign_id AND sa.campaign_hash=r.campaign_hash AND sa.origin_district=r.origin_district
 JOIN world63_pop_initial_simulation_approval_v1 i ON i.receipt_id=p.receipt_id AND i.initialization_approval_id=p.initialization_approval_id AND i.approval_hash=p.initialization_approval_hash AND i.policy_id=p.policy_id
 JOIN society_pop_generated_policy g ON g.epoch_id=r.epoch_id AND g.epoch_at=r.epoch_at AND g.plan_hash=r.base_range_plan_hash
 JOIN world63_c38_allocation_manifest m ON m.manifest_id=r.manifest_id AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.range_plan_hash=r.base_range_plan_hash AND m.allocation_hash=r.allocation_hash AND json_extract(m.manifest_json,'$.sourceIdentityRoot')=r.source_identity_root
 JOIN society_pop_append_tranche_scope v ON v.tranche_id=r.append_tranche_id AND v.epoch_id=r.epoch_id AND v.epoch_at=r.epoch_at AND v.c38_manifest_id=r.manifest_id AND v.old_range_plan_hash=g.plan_hash AND v.old_range_hash=m.district_ranges_hash AND v.old_allocation_hash=m.allocation_hash
 JOIN society_pop_append_tranche_activations x ON x.tranche_id=v.tranche_id AND x.epoch_id=v.epoch_id AND x.epoch_at=v.epoch_at
 JOIN society_pop_append_tranche_approvals k ON k.approval_id=x.approval_id AND k.tranche_id=v.tranche_id AND k.expected_world_version=x.world_version
 JOIN society_pop_append_tranche_shards sh ON sh.tranche_id=v.tranche_id AND sh.origin_district=r.origin_district
 CROSS JOIN (${epochSQL}) e JOIN society_world w ON w.singleton=1
 WHERE p.receipt_id=? AND p.state_id=? AND p.state_hash=? AND p.source_digest=? AND r.epoch_id=e.request_id AND r.epoch_at=e.world_ms
   AND r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.source_identity_root=? AND r.allocation_hash=? AND r.base_range_plan_hash=? AND r.append_tranche_id=?
   AND r.origin_district=? AND r.first_ordinal=? AND r.last_ordinal=? AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2
   AND w.version>=p.initialization_world_version AND w.version>=g.world_version AND w.version>=x.world_version AND json_extract(w.body,'$.now')>=p.initialization_world_ms
   AND g.generated_count=600000 AND g.linked_old_count=0 AND v.scope_kind='all-complement' AND v.selected_count=24400000 AND v.total_admitted=25000000 AND r.first_ordinal>=sh.ordinal_first AND r.last_ordinal<=sh.ordinal_last
   AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id)
   AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=a.approval_id)
   AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=p.initialization_approval_id)
   AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id)
   AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=v.tranche_id OR z.approval_id=x.approval_id)`;
const overlaySQL=`SELECT m.ordinal,m.cid,m.generation,m.revision,m.state_hash FROM society_pop_members m
 JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=? AND m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.ordinal BETWEEN r.first_ordinal AND r.last_ordinal
 ORDER BY m.ordinal`;
const unresolvedSQL="SELECT 1 blocked FROM world63_pop_activity_queue_slot_v1 WHERE (state_id=? OR receipt_id=?) AND status='claimed' LIMIT 1";
const activeOldSQL=`SELECT 1 blocked FROM world63_pop_activity_approval_v1 a WHERE a.epoch_id=? AND a.epoch_at=? AND a.manifest_id=? AND a.origin_district=? AND a.first_ordinal<=? AND a.last_ordinal>=? AND a.expires_real_ms>?
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=a.activity_approval_id) LIMIT 1`;
function partitionOK(p,r,c){
 if(p?.ok!==true||p.contract!=='formal-population-simulation-partition-v1'||!eq(p,r,[...pins,'receiptId'])||!eq(p,c,['worldVersion','processedWorldMs'])||!H(p.stateId)||!H(p.stateHash)||!H(p.sourceDigest)||!H(p.currentOverlayDigest)||p.rightsAuthority!==false||!N(p.count,1)||p.count>512||!N(p.firstOrdinal,1)||!N(p.lastOrdinal,p.firstOrdinal)||p.lastOrdinal>25000000||p.lastOrdinal-p.firstOrdinal+1!==p.count||!N(p.sourceObservedWorldMs,1)||p.sourceObservedWorldMs>c.processedWorldMs||!N(p.initializationWorldMs,p.epochAt)||p.initializationWorldMs>c.processedWorldMs)return false;
 const bs=[p.initializedBitmap,p.adultBitmap,p.reservedOverlayBitmap,p.currentOverlayBitmap];if(bs.some(b=>!(b instanceof Uint8Array)||b.length!==Math.ceil(p.count/8)))return false;
 let initialized=0;for(let i=0;i<bs[0].length*8;i++){const [a,b,d,o]=bs.map(x=>bit(x,i));if(i>=p.count){if(a||b||d||o)return false;continue}if(a&&d||b&&!a)return false;if(a)initialized++}
 return initialized===p.initializedSimulationActors;
}
export function projectPresentIntentCounts(p,at){
 const out=counts();let eligible=0;const cohorts=new Map();
 for(let i=0;i<p.count;i++){
  if(!bit(p.initializedBitmap,i)||bit(p.reservedOverlayBitmap,i)||bit(p.currentOverlayBitmap,i))continue;
  eligible++;const ordinal=p.firstOrdinal+i,adult=bit(p.adultBitmap,i),key=(ordinal%8)+':'+Number(adult);
  const prior=cohorts.get(key);if(prior)prior.n++;else cohorts.set(key,{ordinal,adult,n:1});
 }
 for(const c of cohorts.values()){const s=modelDailyActivity(c.ordinal,c.adult,p.sourceObservedWorldMs,at);if(!s||!Object.hasOwn(out,s.modelIntent))return null;out[s.modelIntent]+=c.n}
 return Object.values(out).reduce((a,b)=>a+b,0)===eligible?{eligible,modelIntentCounts:out,cohortCount:cohorts.size}:null;
}
// Server-controlled refs ONLY: not a route, not a client-ID lookup. Each
// result is an aggregate of the supplied exact source partitions, never a
// national estimate. Fresh owner clock + original initializer + atomic local
// fence; old unresolved claims are never resolved or reinterpreted here.
export function createCurrentCompactModelProjection({stateInitializer,readProcessedClock,now=Date.now}={}){
 return async function read(env,refs,authority){
  if(authority!==currentProjectionAuthority||!env?.XILE_DB?.batch||typeof readProcessedClock!=='function'||typeof stateInitializer?.readInitializedPartition!=='function'||!Array.isArray(refs)||refs.length<1||refs.length>3||!refs.every(r=>refsOK(r)&&eq(r,refs[0],pins))||new Set(refs.map(r=>r.receiptId)).size!==refs.length)return unknown('invalid-internal-scope');
  refs=refs.map(r=>Object.freeze({...r}));
  try{
   const c=await readProcessedClock(env);if(!clockOK(c)||!eq(c,refs[0],['epochId','epochAt']))return unknown('clock-unverified-or-paused');
   const partitions=refs.length>1&&typeof stateInitializer.readInitializedPartitions==='function'
     ?await stateInitializer.readInitializedPartitions(env,refs,formalPopulationStateAuthority)
     :await Promise.all(refs.map(r=>stateInitializer.readInitializedPartition(env,r,formalPopulationStateAuthority)));
   if(!Array.isArray(partitions)||partitions.length!==refs.length||!partitions.every((p,i)=>partitionOK(p,refs[i],c)))return unknown('initialized-source-unverified');
   if(new Set(partitions.map(p=>p.stateId)).size!==partitions.length||partitions.some((p,i)=>partitions.some((q,j)=>j<i&&p.firstOrdinal<=q.lastOrdinal&&q.firstOrdinal<=p.lastOrdinal)))return unknown('overlapping-scope');
   const at=now();if(!N(at,1))return unknown('real-clock-unverified');
   const db=env.XILE_DB,st=(s,...a)=>db.prepare(s).bind(...a);
   const rows=await db.batch(partitions.flatMap(p=>[
    st(fenceSQL,p.receiptId,p.stateId,p.stateHash,p.sourceDigest,...pins.map(k=>p[k]),p.originDistrict,p.firstOrdinal,p.lastOrdinal,c.worldVersion,c.processedWorldMs),
    st(overlaySQL,p.receiptId),st(unresolvedSQL,p.stateId,p.receiptId),
    st(activeOldSQL,p.epochId,p.epochAt,p.manifestId,p.originDistrict,p.lastOrdinal,p.firstOrdinal,at)
   ]));
   const end=await readProcessedClock(env);if(!clockOK(end)||!eq(c,end,clockKeys))return unknown('current-head-changed');
   if(!Array.isArray(rows)||rows.length!==4*partitions.length||rows.some(v=>!Array.isArray(v?.results)))return unknown('source-fence-unavailable');
   let eligibleModelPeople=0,initializedPeopleInScope=0,excludedUnresolvedPartitions=0,excludedActiveOwnerPartitions=0,excludedModelPeople=0,canonicalOverlayExcluded=0,cohortCount=0;const modelIntentCounts=counts();
   for(let i=0;i<partitions.length;i++){
    const p=partitions[i],[f,over,claimed,active]=rows.slice(i*4,i*4+4).map(x=>x.results);
    if(f.length!==1||f[0].ok!==1||over.length>p.count||claimed.length>1||active.length>1)return unknown('source-fence-changed');
    if(await sha(['formal-initial-simulation-overlay-v1',p.receiptId,over.map(m=>[m.ordinal,m.cid,m.generation,m.revision,m.state_hash])])!==p.currentOverlayDigest)return unknown('overlay-changed');
    const x=projectPresentIntentCounts(p,c.processedWorldMs);if(!x)return unknown('model-projection-invalid');
    initializedPeopleInScope+=p.initializedSimulationActors;canonicalOverlayExcluded+=p.initializedSimulationActors-x.eligible;
    if(claimed.length||active.length){excludedModelPeople+=x.eligible;if(claimed.length)excludedUnresolvedPartitions++;else excludedActiveOwnerPartitions++;continue;}
    eligibleModelPeople+=x.eligible;cohortCount+=x.cohortCount;for(const n of activityNames)modelIntentCounts[n]+=x.modelIntentCounts[n];
   }
   if(eligibleModelPeople+excludedModelPeople+canonicalOverlayExcluded!==initializedPeopleInScope)return unknown('conservation-failed');
   return {ok:true,source:'current-compact-model-intent-preview-v1',scopePartitions:refs.length,asOfWorldMs:c.processedWorldMs,clockLagMs:end.lagMs,currentToAuthorityClock:end.readyForActualActivities,initializedPeopleInScope,eligibleModelPeople,excludedModelPeople,excludedUnresolvedPartitions,excludedActiveOwnerPartitions,canonicalOverlayExcluded,cohortCount,modelIntentCounts,...flags};
  }catch{return unknown('source-read-failed')}
 };
}
