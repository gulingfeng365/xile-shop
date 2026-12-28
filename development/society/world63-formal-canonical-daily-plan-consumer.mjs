// Internal consumer of fresh #1438 continuous event evidence. The previously
// tested #762 planner and its existing immutable store remain the sole writer.
// No public route, queue claim, real action, attendance or payment authority.
import {createFormalCanonicalDayQueueRead,canonicalDayQueueReadAuthority} from './world63-formal-canonical-day-queue-read.mjs';
import {createFormalDayPlanReadAdapter,formalDayPlanReadAuthority} from './world63-formal-day-plan-read-adapter.mjs';
import {scheduleFormalNpcDay,formalDailyPlanAuthority} from './world63-formal-npc-day-plan.mjs';
export const canonicalDailyPlanConsumerAuthority=Symbol('internal authorized pending plan consumer');
const fields=['epoch_id','epoch_at','ordinal','cid','generation','day_index'];
const n=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const nope=code=>({ok:false,code,plansWritten:0,dispatchAllowed:false,authorizesMovement:false,authorizesAttendance:false,authorizesEmployment:false,authorizesPayment:false,actualActivity:null,rightsAuthority:false});
async function guard(db){
 // Provider/store must actually enforce uniqueness across ALL world heads,
 // not just the old revision+version UNIQUE. Check exact nonpartial index
 // shape, not a name or client assertion.
 const list=(await db.prepare("PRAGMA index_list('world63_formal_npc_day_plans')").all()).results;
 const i=list?.find(v=>v.name==='world63_formal_npc_day_plan_daily_identity_v1');
 if(i?.unique!==1||i.partial!==0)return false;
 const cols=(await db.prepare("PRAGMA index_info('world63_formal_npc_day_plan_daily_identity_v1')").all()).results;
 return cols?.length===fields.length&&cols.every((v,j)=>v.seqno===j&&v.name===fields[j]);
}
const lookupSQL=`SELECT request_id,member_revision,member_state_hash,world_version,world_ms,day_index
 FROM world63_formal_npc_day_plans WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND day_index=? LIMIT 2`;
async function existing(db,r,day){
 const rows=(await db.prepare(lookupSQL).bind(r.epochId,r.epochAt,r.ordinal,r.cid,r.generation,day).all()).results;
 if(!Array.isArray(rows)||rows.length>1)throw Error('ambiguous-day');
 return rows[0]??null;
}
const old=(row,r,m,day)=>({kind:'existing-day-no-rewrite',planId:row.request_id,day,memberRevision:row.member_revision,
 exactCurrentHead:row.world_version===r.worldVersion&&row.world_ms===r.worldMs&&row.member_revision===m,actualActivity:null,
 requiresFreshDomainRevalidation:true,dispatchAllowed:false});
export function createFormalCanonicalDailyPlanConsumer(options={}){
 // No caller-provided queue input/handoff JSON is accepted. The consumer
 // freshly obtains proof from the same controlled bridge and original owners.
 const eventRead=createFormalCanonicalDayQueueRead(options),domainRead=createFormalDayPlanReadAdapter(options);
 async function consumePending(env,event,cursor,authority){
  if(authority!==canonicalDailyPlanConsumerAuthority||!env?.XILE_DB?.prepare||event?.mode!=='continuous-queue-commit')return nope('continuous-event-authority-required');
  const db=env.XILE_DB,results=[];let plansWritten=0;
  try{
   if(!await guard(db))return nope('daily-store-guard-unavailable');
   const v=await eventRead.readAfterCommittedActivity(env,event,cursor,canonicalDayQueueReadAuthority);
   if(!v?.ok||v.previewOnly!==false||v.mode!=='continuous-queue-commit'||v.queueInputs.length>4)return nope(v?.code??'handoff-unverified');
   const readers=domainRead.readers(env,formalDayPlanReadAuthority);
   for(const input of v.queueInputs){
    const r=input.request,day=Math.floor((r.worldMs+28800000)/86400000),m=input.memberRevision;
    if(input.scope!=='pending-planning-only'||!n(day)||!n(m,1)||input.requiresFreshDomainRevalidation!==true)return {...nope('handoff-invalid'),plansWritten,results};
    const pre=await existing(db,r,day);
    if(pre){results.push(old(pre,r,m,day));continue}
    // Preserve exact original SQL payload/fingerprint and source checks.
    // Stable per-person/day request across event and member-state changes.
    const key='daily-'+await sha(['canonical-day-plan-v1',r.epochId,r.epochAt,r.ordinal,r.cid,r.generation,day]);
    // Original planner re-verifies formal C38 signature/birth, live clock,
    // source/world/member hash, and current domain-owner callbacks itself.
    let result;
    try{result=await scheduleFormalNpcDay(env,{...r,requestId:key},readers,formalDailyPlanAuthority)}catch{}
    // Never reissue on unknown write result. One exact current daily read
    // finds a concurrent receipt or the durable original store result.
    const saved=await existing(db,r,day);
    if(!saved)return {...nope(result?.code??'plan-write-unconfirmed-no-resubmit'),plansWritten,results};
    if(saved.request_id===key&&result?.ok===true&&result.planId===key&&result.dispatchAllowed===false&&result.authorizesMovement===false&&result.authorizesEmployment===false&&result.authorizesPayment===false&&hex(saved.member_state_hash)){
     const certain=result.writes===1;
     if(certain)plansWritten++;
     results.push({kind:certain?'new-pending-plan':'existing-or-durable-recovered',planId:key,day,memberRevision:saved.member_revision,
      exactCurrentHead:saved.world_version===r.worldVersion&&saved.world_ms===r.worldMs&&saved.member_revision===m,
      actualActivity:null,requiresFreshDomainRevalidation:true,dispatchAllowed:false});
    }else results.push(old(saved,r,m,day));
   }
   // Cursor remains event-scoped; downstream continuation is caller-owned,
   // never an automatic retry of an ambiguous write.
   return {...nope('pending-plan-store-only'),ok:true,plansWritten,results,nextCursor:v.nextCursor,
    examined:v.examined,unknownHome:v.unknownHome,unknownDomain:v.unknownDomain,unavailable:v.unavailable};
  }catch{return {...nope('daily-plan-store-unavailable-no-resubmit'),plansWritten,results}}
 }
 return Object.freeze({consumePending});
}
