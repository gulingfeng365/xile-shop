// Read-only bounded bridge from durable NPC initialization and activity to the
// existing public visual scene. Does not admit, materialize, move, or employ NPCs.
import {makeNationalQualificationRanges,previousWindows} from './world63-pop-national-600k-ranges.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,modelDailyActivity} from './world63-pop-national-daily-activity.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
export const committedLocalSceneAuthority=Symbol('server local scene committed state reader');
const MAX_PARTITIONS=4,MAX_CANDIDATES=12,MAX_PER_TILE=4;
const ranges=new Map();for(const r of [...previousWindows.map(([originDistrict,firstOrdinal,lastOrdinal])=>({originDistrict,firstOrdinal,lastOrdinal})),...makeNationalQualificationRanges()]){if(!ranges.has(r.originDistrict))ranges.set(r.originDistrict,[]);ranges.get(r.originDistrict).push(r)}
for(const rs of ranges.values())rs.sort((a,b)=>a.firstOrdinal-b.firstOrdinal);
const N=n=>Number.isSafeInteger(n)&&n>=0,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h};
const bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
// Fixed approved ordinal union, not current coverage: later committed waves do
// not shift existing people into other tiles. Only one origin index owns a rank.
export function committedSceneOrdinals(origin){
 const rs=ranges.get(origin?.district);if(!rs||!N(origin.index)||!N(origin.count)||origin.count<1||origin.index>=origin.count||!N(origin.slot??0)||!N(origin.slots??1)||(origin.slot??0)>=(origin.slots??1))return [];
 const total=rs.reduce((n,r)=>n+r.lastOrdinal-r.firstOrdinal+1,0),a=Math.floor(total*origin.index/origin.count),b=Math.floor(total*(origin.index+1)/origin.count),slot=origin.slot??0,slots=origin.slots??1;
 const first=a+Math.floor((b-a)*slot/slots),last=a+Math.floor((b-a)*(slot+1)/slots),n=last-first;if(n<1)return [];
 const start=hash(origin.district+':'+origin.anchorKey+':'+origin.index+':'+slot)%n,out=[];
 for(let i=0;i<Math.min(MAX_PER_TILE,n);i++){let rank=first+(start+i)%n;for(const r of rs){const size=r.lastOrdinal-r.firstOrdinal+1;if(rank<size){out.push(r.firstOrdinal+rank);break}rank-=size}}
 return out;
}
const lookupSQL=`SELECT r.receipt_id receiptId,r.epoch_id epochId,r.epoch_at epochAt,r.manifest_id manifestId,r.source_identity_root sourceIdentityRoot,r.allocation_hash allocationHash,r.base_range_plan_hash baseRangePlanHash,r.append_tranche_id appendTrancheId,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal
 FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id
 WHERE r.epoch_id=? AND r.epoch_at=? AND r.origin_district=? AND r.first_ordinal<=? AND r.last_ordinal>=? LIMIT 2`;
const tickActiveSQL=`SELECT 1 ok FROM world63_pop_activity_tick_v1 t JOIN world63_pop_activity_approval_v1 a ON a.approval_hash=t.approval_hash AND a.activity_approval_id=t.activity_approval_id JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=t.receipt_id JOIN world63_pop_simulation_admission_v1 j ON j.receipt_id=r.receipt_id WHERE t.state_id=? AND t.tick_hash=? AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=j.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id) AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=r.append_tranche_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=t.activity_approval_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=a.initialization_approval_id)`;
export function createCommittedLocalSceneReader({c38}={}){
 const state=createFormalPopulationStateInitializer({c38,readApprovedInitializationScope:async()=>null});
 return Object.freeze({open(env,scope,authority){
  if(authority!==committedLocalSceneAuthority||!env?.XILE_DB?.prepare||!Number.isSafeInteger(scope?.epochAt)||!N(scope.worldMs)||!N(scope.worldVersion))return null;
  const db=env.XILE_DB,parts=new Map(),heads=new Map(),lookup=new Map(),out=new Map();let checked=0;
  // The scheduler verifies the durable hash, scope and processed cursor. Its
  // partition dependency below is our one-request snapshot, not a cross-request cache.
  const scheduler=createFormalPopulationActivityScheduler({readInitializedPartition:async(_e,q)=>parts.get(q.receiptId)??null});
  async function find(ordinal,origin){
   if(out.has(ordinal))return out.get(ordinal);if(checked>=MAX_CANDIDATES)return null;checked++;
   try{
    let q=[...lookup.values()].find(x=>x.originDistrict===origin.district&&x.firstOrdinal<=ordinal&&x.lastOrdinal>=ordinal);
    if(!q){const rs=(await db.prepare(lookupSQL).bind(scope.epochId,scope.epochAt,origin.district,ordinal,ordinal).all()).results;if(rs?.length!==1)return null;q={...rs[0],originDistrict:origin.district};lookup.set(q.receiptId,q)}
    if(!parts.has(q.receiptId)){if(parts.size>=MAX_PARTITIONS)return null;const request=Object.fromEntries([...pins,'receiptId'].map(k=>[k,q[k]]));
     const p=await state.readInitializedPartition(env,request,formalPopulationStateAuthority);parts.set(q.receiptId,p);
    }
    const p=parts.get(q.receiptId);if(!p||p.worldVersion<scope.worldVersion||p.originDistrict!==origin.district||p.baselineCity!==origin.city||p.epochId!==scope.epochId||p.epochAt!==scope.epochAt||ordinal<p.firstOrdinal||ordinal>p.lastOrdinal)return null;
    const i=ordinal-p.firstOrdinal;if(!bit(p.activityBitmap,i))return null;
    const request=Object.fromEntries([...pins,'receiptId'].map(k=>[k,p[k]]));
    if(!heads.has(p.stateId))heads.set(p.stateId,await scheduler.readPartitionHead(env,request,formalPopulationActivityAuthority));
    const h=heads.get(p.stateId);
    // A baseline with no committed activity is not shown as a current active
    // person. Historical activity can drive an explicitly model-only local
    // scene, but its exact durable time must be shown; no extrapolated facts.
    if(!h||!H(h.tickHash)||h.stateId!==p.stateId||h.receiptId!==p.receiptId||!h.projectionCurrent||h.throughWorldMs>p.processedWorldMs||h.throughWorldMs>scope.worldMs||h.throughWorldMs<p.initializationWorldMs||scope.worldMs-h.throughWorldMs>86400000)return null;
    if((await db.prepare(tickActiveSQL).bind(p.stateId,h.tickHash).first())?.ok!==1)return null;
    const activity=modelDailyActivity(ordinal,bit(p.adultBitmap,i),p.sourceObservedWorldMs,h.throughWorldMs);
    if(!activity||activity.activity==='rest'||activity.activity==='self_care')return null;
    const cid=await generatedFormalCidProposal({...p,ordinal});if(!cid)return null;
    const result={ordinal,cid,generation:1,originDistrict:p.originDistrict,stateId:p.stateId,receiptId:p.receiptId,stateHash:p.stateHash,tickHash:h.tickHash,asOfWorldMs:h.throughWorldMs,activity:activity.activity,label:activity.label,formalPresence:false,rightsAuthority:false};out.set(ordinal,result);return result;
   }catch{return null}
  }
  return Object.freeze({ordinals:committedSceneOrdinals,find,async stillActive(proof){try{
   if(out.get(proof?.ordinal)!==proof)return false;const p=parts.get(proof.receiptId);if(!p)return false;
   const occupied=await db.prepare('SELECT 1 ok FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? LIMIT 1').bind(scope.epochId,scope.epochAt,proof.ordinal).first();
   if(occupied?.ok===1)return false;
   return (await db.prepare(tickActiveSQL).bind(proof.stateId,proof.tickHash).first())?.ok===1;
  }catch{return false}},stats:()=>({checkedIdentities:checked,verifiedPartitions:parts.size})});
 }});
}
export function annotateCommittedScenePlan(plan,proof){
 if(!proof||plan?.formalPresence!==false||plan.ordinal!==proof.ordinal||plan.registeredCid!==proof.cid||plan.registeredGeneration!==proof.generation||plan.originDistrict!==proof.originDistrict||proof.formalPresence!==false||proof.rightsAuthority!==false)return null;
 // Only public street origin, never a predicted residential address. Public
 // route geometry is simulated visual presentation of last committed routine.
 if(plan.originAnchor?.type!=='街区公共步行点'||plan.originAnchor.confirmedHome!==false||plan.destination?.confirmedAssignment!==false||plan.destination?.confirmedEnrollment!==false||plan.destination?.confirmedPurchase!==false)return null;
 return {...plan,phase:proof.label+' · 公共步行推演',committedRoutine:{source:'formal-committed-routine-visual-v1',activity:proof.activity,label:proof.label,asOfWorldMs:proof.asOfWorldMs,tickHash:proof.tickHash,simulationOnly:true,actualLocation:false,rightsAuthority:false}};
}
