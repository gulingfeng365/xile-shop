// Read-only bounded bridge from durable NPC initialization and activity to the
// existing public visual scene. Does not admit, materialize, move, or employ NPCs.
import {makeNationalQualificationRanges,previousWindows} from './world63-pop-national-600k-ranges.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler,formalPopulationActivityAuthority,modelDailyActivity} from './world63-pop-national-daily-activity.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
export const committedLocalSceneAuthority=Symbol('server local scene committed state reader');
const MAX_PARTITIONS=4,MAX_CANDIDATES=12,MAX_PER_TILE=4;
export const COMMITTED_DENSITY_MODE="verified-activity-balanced-v1",DENSE_PARTITIONS=8,DENSE_CANDIDATES=48,DENSE_PER_TILE=8;
const ranges=new Map();for(const r of [...previousWindows.map(([originDistrict,firstOrdinal,lastOrdinal])=>({originDistrict,firstOrdinal,lastOrdinal})),...makeNationalQualificationRanges()]){if(!ranges.has(r.originDistrict))ranges.set(r.originDistrict,[]);ranges.get(r.originDistrict).push(r)}
for(const rs of ranges.values())rs.sort((a,b)=>a.firstOrdinal-b.firstOrdinal);
const N=n=>Number.isSafeInteger(n)&&n>=0,H=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h};
const bit=(b,i)=>(b[i>>3]&(1<<(i&7)))!==0;
// Fixed approved ordinal union, not current coverage: later committed waves do
// not shift existing people into other tiles. Only one origin index owns a rank.
export function committedSceneOrdinals(origin,limit=MAX_PER_TILE){
 const rs=ranges.get(origin?.district);if(!rs||!N(origin.index)||!N(origin.count)||origin.count<1||origin.index>=origin.count||!N(origin.slot??0)||!N(origin.slots??1)||(origin.slot??0)>=(origin.slots??1))return [];
 const total=rs.reduce((n,r)=>n+r.lastOrdinal-r.firstOrdinal+1,0),a=Math.floor(total*origin.index/origin.count),b=Math.floor(total*(origin.index+1)/origin.count),slot=origin.slot??0,slots=origin.slots??1;
 const first=a+Math.floor((b-a)*slot/slots),last=a+Math.floor((b-a)*(slot+1)/slots),n=last-first;if(n<1)return [];
 const start=hash(origin.district+':'+origin.anchorKey+':'+origin.index+':'+slot)%n,out=[];
 for(let i=0;i<Math.min(limit===DENSE_PER_TILE?DENSE_PER_TILE:MAX_PER_TILE,n);i++){let rank=first+(start+i)%n;for(const r of rs){const size=r.lastOrdinal-r.firstOrdinal+1;if(rank<size){out.push(r.firstOrdinal+rank);break}rank-=size}}
 return out;
}
const lookupSQL=`SELECT r.receipt_id receiptId,r.epoch_id epochId,r.epoch_at epochAt,r.manifest_id manifestId,r.source_identity_root sourceIdentityRoot,r.allocation_hash allocationHash,r.base_range_plan_hash baseRangePlanHash,r.append_tranche_id appendTrancheId,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal
 FROM world63_pop_compact_identity_review_v1 r JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id
 WHERE r.epoch_id=? AND r.epoch_at=? AND r.origin_district=? AND r.first_ordinal<=? AND r.last_ordinal>=? LIMIT 2`;
const lookupManySQL=`WITH wanted AS (SELECT json_extract(value,'$[0]') district,json_extract(value,'$[1]') ordinal,CAST(key AS INTEGER) priority FROM json_each(?1))
 SELECT r.receipt_id receiptId,r.epoch_id epochId,r.epoch_at epochAt,r.manifest_id manifestId,r.source_identity_root sourceIdentityRoot,r.allocation_hash allocationHash,r.base_range_plan_hash baseRangePlanHash,r.append_tranche_id appendTrancheId,r.first_ordinal firstOrdinal,r.last_ordinal lastOrdinal,r.origin_district originDistrict,min(w.priority) priority
 FROM wanted w JOIN world63_pop_compact_identity_review_v1 r ON r.epoch_id=?2 AND r.epoch_at=?3 AND r.origin_district=w.district AND r.first_ordinal<=w.ordinal AND r.last_ordinal>=w.ordinal JOIN world63_pop_initial_simulation_partition_v1 p ON p.receipt_id=r.receipt_id GROUP BY r.receipt_id ORDER BY priority LIMIT 9`;
const tickActiveSQL=`SELECT 1 ok FROM world63_pop_activity_tick_v1 t JOIN world63_pop_activity_approval_v1 a ON a.approval_hash=t.approval_hash AND a.activity_approval_id=t.activity_approval_id JOIN world63_pop_compact_identity_review_v1 r ON r.receipt_id=t.receipt_id JOIN world63_pop_simulation_admission_v1 j ON j.receipt_id=r.receipt_id WHERE t.state_id=? AND t.tick_hash=? AND NOT EXISTS(SELECT 1 FROM world63_pop_compact_review_revocation_v1 z WHERE z.campaign_id=r.campaign_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_simulation_admission_revocation_v1 z WHERE z.approval_id=j.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations z WHERE z.manifest_id=r.manifest_id) AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations z WHERE z.tranche_id=r.append_tranche_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=t.activity_approval_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_initial_simulation_revocation_v1 z WHERE z.initialization_approval_id=a.initialization_approval_id)`;
export function createCommittedLocalSceneReader({c38}={}){
 return Object.freeze({open(env,scope,authority){
  if(authority!==committedLocalSceneAuthority||!env?.XILE_DB?.prepare||!Number.isSafeInteger(scope?.epochAt)||!N(scope.worldMs)||!N(scope.worldVersion))return null;
  const dense=env.WORLD63_COMMITTED_LOCAL_SCENE_DENSITY===COMMITTED_DENSITY_MODE;
  const maxCandidates=dense?DENSE_CANDIDATES:MAX_CANDIDATES,maxParts=dense?DENSE_PARTITIONS:MAX_PARTITIONS;
  // Share exactly one fresh verified archive summary throughout this bounded
  // read request only. Each immutable lane still checks current local C38,
  // eligibility/init revocations and live overlay; final tick/overlay recheck
  // stays mandatory. No cross-request credential or authority cache.
  let currentSummary=null;
  const scopedC38=c38&&{identityBridgeAuthority:c38.identityBridgeAuthority,async readFormalC38Bridge(e){
   if(e!==env)return null;
   currentSummary??=Promise.resolve().then(async()=>{const b=await c38.readFormalC38Bridge(env);return b?.bridge?.readVerifiedManifestSummary(c38.identityBridgeAuthority)}).catch(()=>null);
   const verified=await currentSummary;return verified?{bridge:{readVerifiedManifestSummary:async a=>a===c38.identityBridgeAuthority?verified:null}}:null;
  }};
  const state=createFormalPopulationStateInitializer({c38:scopedC38,readApprovedInitializationScope:async()=>null});
  const db=env.XILE_DB,parts=new Map(),heads=new Map(),activeHeads=new Map(),lookup=new Map(),out=new Map();let checked=0,prepared=false;
  const ordinals=origin=>committedSceneOrdinals(origin,dense?DENSE_PER_TILE:MAX_PER_TILE);
  async function prepare(origins){
   if(!dense||prepared||!Array.isArray(origins))return;prepared=true;
   try{
    const wanted=[],seen=new Set();for(const origin of origins.slice(0,12))for(const ordinal of ordinals(origin)){if(seen.has(ordinal)||wanted.length>=maxCandidates)continue;seen.add(ordinal);wanted.push([origin.district,ordinal])}
    if(!wanted.length)return;
    const rows=(await db.prepare(lookupManySQL).bind(JSON.stringify(wanted),scope.epochId,scope.epochAt).all()).results;
    if(!Array.isArray(rows)||rows.length>9)return;
    const records=rows.filter(q=>!rows.some(x=>x.receiptId!==q.receiptId&&x.originDistrict===q.originDistrict&&x.firstOrdinal<=q.lastOrdinal&&x.lastOrdinal>=q.firstOrdinal)).slice(0,maxParts);for(const q of records)lookup.set(q.receiptId,q);
    const groups=[];for(let i=0;i<records.length;i+=3)groups.push(records.slice(i,i+3));
    const results=await Promise.all(groups.map(async group=>{
     const requests=group.map(q=>Object.fromEntries([...pins,'receiptId'].map(k=>[k,q[k]]))),identical=requests.every(q=>pins.every(k=>q[k]===requests[0][k]));
     let values=group.length>1&&identical&&state.readInitializedPartitions?await state.readInitializedPartitions(env,requests,formalPopulationStateAuthority):null;
     if(!values)values=await Promise.all(requests.map(q=>state.readInitializedPartition(env,q,formalPopulationStateAuthority)));
     return group.map((q,k)=>[q.receiptId,values[k]??null]);
    }));
    for(const [id,p] of results.flat())parts.set(id,p);
    // Pre-read each exact bounded head concurrently, then active tick checks
    // in one native batch. Do not serially query once per rendered identity.
    const loaded=[...parts.values()].filter(Boolean);
    const hs=await Promise.all(loaded.map(p=>scheduler.readPartitionHead(env,Object.fromEntries([...pins,'receiptId'].map(k=>[k,p[k]])),formalPopulationActivityAuthority)));
    loaded.forEach((p,i)=>heads.set(p.stateId,hs[i]??null));
    const active=loaded.filter((p,i)=>H(hs[i]?.tickHash)).map(p=>[p.stateId,heads.get(p.stateId).tickHash]);
    if(active.length){const checks=await db.batch(active.map(([id,tick])=>db.prepare(tickActiveSQL).bind(id,tick)));active.forEach(([id],i)=>activeHeads.set(id,checks[i]?.results?.length===1&&checks[i].results[0].ok===1))}

   }catch{/* evidence unavailable: dense plan omitted; legacy remains */}
  }
  // The scheduler verifies the durable hash, scope and processed cursor. Its
  // partition dependency below is our one-request snapshot, not a cross-request cache.
  const scheduler=createFormalPopulationActivityScheduler({readInitializedPartition:async(_e,q)=>parts.get(q.receiptId)??null});
  async function find(ordinal,origin){
   if(out.has(ordinal))return out.get(ordinal);if(checked>=maxCandidates)return null;checked++;
   try{
    let q=[...lookup.values()].find(x=>x.originDistrict===origin.district&&x.firstOrdinal<=ordinal&&x.lastOrdinal>=ordinal);
    if(!q&&prepared)return null;
    if(!q){const rs=(await db.prepare(lookupSQL).bind(scope.epochId,scope.epochAt,origin.district,ordinal,ordinal).all()).results;if(rs?.length!==1)return null;q={...rs[0],originDistrict:origin.district};lookup.set(q.receiptId,q)}
    if(!parts.has(q.receiptId)){if(parts.size>=maxParts)return null;const request=Object.fromEntries([...pins,'receiptId'].map(k=>[k,q[k]]));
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
    if(!activeHeads.has(p.stateId))activeHeads.set(p.stateId,(await db.prepare(tickActiveSQL).bind(p.stateId,h.tickHash).first())?.ok===1);
    if(!activeHeads.get(p.stateId))return null;
    const activity=modelDailyActivity(ordinal,bit(p.adultBitmap,i),p.sourceObservedWorldMs,h.throughWorldMs);
    if(!activity||activity.activity==='rest'||activity.activity==='self_care')return null;
    const cid=await generatedFormalCidProposal({...p,ordinal});if(!cid)return null;
    const result={ordinal,cid,generation:1,originDistrict:p.originDistrict,stateId:p.stateId,receiptId:p.receiptId,stateHash:p.stateHash,tickHash:h.tickHash,asOfWorldMs:h.throughWorldMs,activity:activity.activity,label:activity.label,formalPresence:false,rightsAuthority:false};out.set(ordinal,result);return result;
   }catch{return null}
  }
  return Object.freeze({dense,ordinals,prepare,find,async stillActiveMany(proofs){try{
   if(!dense||!Array.isArray(proofs)||proofs.length>maxCandidates||proofs.some(p=>out.get(p?.ordinal)!==p))return new Set();
   const unique=new Map(proofs.map(p=>[p.stateId,p])),ids=proofs.map(p=>p.ordinal);
   if(!ids.length)return new Set();
   const results=await db.batch([db.prepare("SELECT ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal IN (SELECT value FROM json_each(?))").bind(scope.epochId,scope.epochAt,JSON.stringify(ids)),...[...unique.values()].map(p=>db.prepare(tickActiveSQL).bind(p.stateId,p.tickHash))]);
   if(results?.length!==unique.size+1||!Array.isArray(results[0]?.results))return new Set();
   const occupied=new Set(results[0].results.map(r=>r.ordinal)),valid=new Set([...unique.keys()].filter((_,i)=>results[i+1]?.results?.length===1&&results[i+1].results[0].ok===1));
   return new Set(proofs.filter(p=>!occupied.has(p.ordinal)&&valid.has(p.stateId)).map(p=>p.ordinal));
  }catch{return new Set()}},async stillActive(proof){try{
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
