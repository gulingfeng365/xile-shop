// Source-only bridge from a real compact-activity commit to independent canonical
// day-plan candidates. The existing compact scheduler intentionally excludes
// these materialized members. Neither its tick nor this bridge authorizes a
// single real movement, appointment, attendance, purchase or plan write.
import {createFormalDayPlanReadAdapter,formalDayPlanReadAuthority,dayPlanReadBatchLimit} from './world63-formal-day-plan-read-adapter.mjs';
import {formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const canonicalDayQueueReadAuthority=Symbol('internal canonical pending day queue input only');
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','receiptId'];
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const K=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const same=(x,y,ks)=>!!x&&!!y&&ks.every(k=>x[k]===y[k]);
const pick=(x,ks)=>Object.fromEntries(ks.map(k=>[k,x[k]]));
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const fail=code=>({ok:false,code,writes:0,dispatchAllowed:false,actualActivity:null,rightsAuthority:false,compactActivityAuthority:false,actualCoverage:null,queueInputs:[]});
const tickFields=['receiptId','stateId','tickHash','sequence','currentWorldVersion','currentProcessedWorldMs','currentOverlayDigest','throughWorldMs','projectionCurrent'];
const eventFields=['mode','worldVersion','processedWorldMs','tickHash','sequence','jobId','claimId'];
// Exact last acknowledged continuous queue claim/outcome, joined to the
// canonical compact tick and slot. No claim insertion or requeue is done.
const queueSQL=`SELECT c.job_id jobId,c.claim_id claimId,c.state_id stateId,c.receipt_id receiptId,
 t.sequence sequence,t.tick_hash tickHash,c.world_version worldVersion,c.processed_world_ms processedWorldMs,
 t.through_world_ms throughWorldMs
 FROM world63_pop_activity_queue_claim_v1 c
 JOIN world63_pop_activity_queue_claim_outcome_v1 o ON o.claim_id=c.claim_id
 JOIN world63_pop_activity_tick_v1 t ON t.state_id=c.state_id AND t.receipt_id=c.receipt_id AND t.activity_approval_id=c.job_id
 AND t.sequence=c.expected_sequence+1 AND t.previous_hash=c.expected_hash AND t.from_world_ms=c.expected_from
 AND t.through_world_ms=c.target_through AND t.world_version=c.world_version AND t.processed_world_ms=c.processed_world_ms
 AND t.clock_revision=c.clock_revision AND t.clock_world_ms=c.clock_world_ms
 JOIN world63_pop_activity_queue_job_v1 j ON j.job_id=c.job_id AND j.approval_hash=t.approval_hash
 JOIN world63_pop_activity_queue_slot_v1 s ON s.job_id=c.job_id AND s.state_id=c.state_id AND s.receipt_id=c.receipt_id
 AND s.sequence=t.sequence AND s.cursor_hash=t.tick_hash AND s.through_world_ms=t.through_world_ms
 WHERE c.claim_id=? AND c.job_id=? AND c.receipt_id=? AND o.disposition='durable' AND o.resulting_sequence=t.sequence
 AND o.resulting_hash=t.tick_hash AND s.status IN('ready','complete') AND s.claim_id IS NULL
 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=j.job_id)`;
async function corroborate(db,q,h){
 if(q.mode==='compact-head-preview')return q.jobId===undefined&&q.claimId===undefined;
 if(q.mode!=='continuous-queue-commit'||!K(q.jobId)||!H(q.claimId))return false;
 try{const r=await db.prepare(queueSQL).bind(q.claimId,q.jobId,q.receiptId).first();
 return same(r,q,['jobId','claimId','receiptId','worldVersion','processedWorldMs','tickHash','sequence'])&&same(r,h,['stateId','throughWorldMs']);
 }catch{return false}
}
export function createFormalCanonicalDayQueueRead({stateOwner,activityReader,geometryCatalogueRaw,readCurrentWorksite}={}){
 const adapter=createFormalDayPlanReadAdapter({stateOwner,geometryCatalogueRaw,readCurrentWorksite});
 async function readAfterCommittedActivity(env,q,cursor,authority){
  if(authority!==canonicalDayQueueReadAuthority||!env?.XILE_DB?.prepare||!activityReader?.readPartitionHead||!q||!pins.slice(2).every(k=>H(q[k]))||!K(q.epochId)||!N(q.epochAt,1)||!N(q.worldVersion,1)||!N(q.processedWorldMs,q.epochAt)||!H(q.tickHash)||!N(q.sequence,1)||!['compact-head-preview','continuous-queue-commit'].includes(q.mode))return fail('scope-required');
  const db=env.XILE_DB,readQ=pick(q,pins),read=()=>activityReader.readPartitionHead(env,readQ,formalPopulationActivityAuthority);
  try{
   const h=await read();
   const current=t=>t?.simulationOnly===true&&t.rightsAuthority===false&&t.formalPresence===false&&same(t,q,['receiptId','tickHash','sequence'])&&t.currentWorldVersion===q.worldVersion&&t.currentProcessedWorldMs===q.processedWorldMs&&t.worldVersion===q.worldVersion&&N(t.throughWorldMs,q.epochAt)&&t.throughWorldMs<=q.processedWorldMs&&H(t.stateId)&&H(t.currentOverlayDigest);
   if(!current(h))return fail('committed-head-unverified-or-historical');
   if(!await corroborate(db,q,h))return fail('continuous-queue-outcome-unavailable');
   const eventScope=await sha(['canonical-planning-event-v1',...pins.map(k=>q[k]),...eventFields.map(k=>q[k]??null),h.stateId,h.currentOverlayDigest]);
   if(cursor!=null&&(!same(cursor,{eventScope},['eventScope'])||!cursor.partitionCursor))return fail('event-cursor-changed');
   const batch=await adapter.readBatch(env,{...readQ,worldVersion:q.worldVersion,processedWorldMs:q.processedWorldMs},cursor?.partitionCursor??null,formalDayPlanReadAuthority);
   if(!batch.ok||!Array.isArray(batch.requests)||batch.requests.length>dayPlanReadBatchLimit)return fail(batch.code??'bounded-source-unavailable');
   const r=adapter.readers(env,formalDayPlanReadAuthority),queueInputs=[];
   let unknownHome=0,unknownDomain=0;
   for(const req of batch.requests){
    const m=await readFormalPopMember(db,req,formalPopDurableAuthority);
    if(!m?.materialized||m.registeredCid!==req.cid||m.registeredGeneration!==req.generation||m.populationReference!==req.populationReference||m.sourceKind!=='generated-npc'||!['active','injured','recovering'].includes(m.current?.lifeState))return fail('canonical-member-changed');
    const s={...req,memberRevision:m.overlayRevision,day:Math.floor((req.worldMs+28800000)/86400000),district:m.current.district,householdId:m.current.household,homeId:m.current.homeId};
    const id='day-plan-'+await sha([s.epochId,s.epochAt,s.ordinal,s.cid,s.generation,s.memberRevision,s.worldVersion,s.worldMs]);
    if(id!==req.requestId)return fail('canonical-member-changed');
    const home=await r.readVerifiedHome(s);
    if(!home){unknownHome++;continue}
    let work=null,job=null,school=null,shopping=null;
    if(m.current.lifeState==='active'){
     if(m.current.occupation)work=await r.readVerifiedWorkShift(s);
     else{job=await r.readVerifiedJobCandidate(s);school=await r.readVerifiedSchoolSession(s)}
     shopping=await r.readVerifiedShoppingNeed(s);
    }
    if(!work&&!job&&!school)unknownDomain++;
    // Only references to verified legal destinations/receipts. The actual
    // planning owner must revalidate age, live clock and domains again before
    // storing anything. Consumers are not authorized by this read contract.
    const describe=v=>v?{receiptId:v.receiptId,source:v.source}:null;
    queueInputs.push(Object.freeze({request:Object.freeze({...req}),memberRevision:m.overlayRevision,
      scope:'pending-planning-only',home:describe(home),work:describe(work),job:describe(job),school:describe(school),shopping:describe(shopping),
      requiresFreshDomainRevalidation:true,actualAttendance:null,actualWork:null,actualMovement:null}));
   }
   const last=await read();
   if(!current(last)||!same(h,last,tickFields)||!await corroborate(db,q,last))return fail('event-head-changed-no-handoff');
   return {...fail('canonical-planning-inputs'),ok:true,internalOnly:true,mode:q.mode,eventScope,
    compactTickUsedOnlyAsEvent:true,examined:batch.examined,unavailable:batch.unavailable,unknownHome,unknownDomain,
    queueInputs:Object.freeze(queueInputs),nextCursor:batch.nextCursor?Object.freeze({eventScope,partitionCursor:batch.nextCursor}):null,
    durableQueueWrite:false,previewOnly:q.mode==='compact-head-preview'};
  }catch{return fail('event-source-unavailable')}
 }
 return Object.freeze({readAfterCommittedActivity});
}
