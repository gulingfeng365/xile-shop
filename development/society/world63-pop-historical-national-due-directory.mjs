// Read-only directory for expressly approved historical national job-set.
// Does not lie about readyForActualActivities or mutate authoritative time.
// Uses the original #1021 due and hourly indexes; no new DDL.
import {isVerifiedNationalJobSetPin,nationalCommittedHeadAtOrAfter} from './world63-pop-approved-national-jobset.mjs';
const fields=['epochId','epochAt','worldVersion','processedWorldMs','clockRevision'];
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const fail=code=>({ok:false,code,hintsOnly:true,rightsAuthority:false,activityWrites:0,actualActivity:null});
export const historicalNationalGlobalDueSQL='SELECT job_id,state_id,due_world_ms FROM world63_pop_activity_queue_slot_v1 INDEXED BY world63_pop_activity_queue_global_due_v1 WHERE status=\'ready\' AND due_world_ms<=? AND (due_world_ms,job_id,state_id)>(?,?,?) ORDER BY due_world_ms,job_id,state_id LIMIT ?';
export const historicalNationalJobHintSQL=`SELECT job_id,scope_digest,origin_district,issued_real_ms,expires_real_ms,json_extract(manifest_json,'$.epochId') epochId,json_extract(manifest_json,'$.epochAt') epochAt FROM world63_pop_activity_queue_job_v1 j WHERE job_id=?1 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=j.job_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 s INDEXED BY world63_pop_activity_queue_due_v1 WHERE s.job_id=j.job_id AND s.status='claimed' LIMIT 1) AND (SELECT COUNT(*) FROM world63_pop_activity_queue_claim_v1 c INDEXED BY world63_pop_activity_queue_hour_v1 WHERE c.job_id=j.job_id AND c.real_hour=?2)<j.max_claims_hour`;
function verifyHead(c,actual,w,pin,now){
 return isVerifiedNationalJobSetPin(pin)&&now>=pin.issuedRealMs&&now<pin.expiresRealMs&&c?.ok===true&&c.source==='formal-committed-processed-clock-v1'&&c.paused===false&&nationalCommittedHeadAtOrAfter(c,pin)&&same(c,w,['worldVersion','processedWorldMs'])&&N(pin.committedCutoff,1)&&pin.committedCutoff<=c.processedWorldMs&&N(c.authoritativeWorldMs,c.processedWorldMs)&&c.lagMs===c.authoritativeWorldMs-c.processedWorldMs&&c.readyForActualActivities===(c.lagMs<=300000)&&c.maxActualEventWorldMs===c.processedWorldMs&&c.tick===Math.floor(c.processedWorldMs/14400000)&&actual?.protocol==='world63-dual-phase-v1'&&actual.paused===false&&[1.5,50].includes(actual.rate)&&N(actual.motionMs)&&actual.revision===c.clockRevision&&N(actual.worldMs,c.authoritativeWorldMs);
}
export function createHistoricalNationalDueDirectory({readProcessedClock,readClock,admittedClock,now=Date.now}={}){
 return async function read(env,cursor,pin){
  if(!isVerifiedNationalJobSetPin(pin)||!env?.XILE_DB?.batch||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE||typeof readProcessedClock!=='function'||typeof readClock!=='function'||typeof admittedClock!=='function')return fail('historical-directory-unavailable');
  try{
   const db=env.XILE_DB,readHead=async()=>{const c=await readProcessedClock(env),a=admittedClock(await readClock(env),{dual:true}),w=await db.prepare("SELECT version worldVersion,json_extract(body,'$.now') processedWorldMs FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2").first();return verifyHead(c,a,w,pin,now())?c:null};
   const head=await readHead();if(!head)return fail('historical-committed-head-unverified');
   const reset=cursor==null||!same(cursor.head,head,fields);
   if(!reset&&(!N(cursor.dueWorldMs)||cursor.dueWorldMs>pin.committedCutoff||!K(cursor.jobId)||!H(cursor.stateId)))return fail('historical-directory-cursor-invalid');
   const after=reset?[-1,'','']:[cursor.dueWorldMs,cursor.jobId,cursor.stateId],r=await db.prepare(historicalNationalGlobalDueSQL).bind(pin.committedCutoff,...after,64).all();
   if(r?.success!==true||!Array.isArray(r.results)||r.results.length>64)return fail('historical-directory-window-unverified');
   const selected=new Map();let consumed=0,last=null;
   for(const x of r.results){if(!K(x.job_id)||!H(x.state_id)||!N(x.due_world_ms)||x.due_world_ms>pin.committedCutoff)return fail('historical-directory-row-unverified');
    if(!selected.has(x.job_id)&&selected.size===8)break;if(!selected.has(x.job_id))selected.set(x.job_id,x);consumed++;last=x;}
   const timestamp=now(),batch=selected.size?await db.batch([...selected.keys()].map(k=>db.prepare(historicalNationalJobHintSQL).bind(k,Math.floor(timestamp/3600000)))):[],hints=[];
   if(batch.length!==selected.size||batch.some(x=>x?.success!==true||!Array.isArray(x.results)||x.results.length>1))return fail('historical-directory-job-hints-unverified');
   for(const [i,k] of [...selected.keys()].entries()){const x=batch[i].results[0];if(x&&x.job_id===k&&H(x.scope_digest)&&K(x.origin_district)&&same(x,head,['epochId','epochAt'])&&N(x.issued_real_ms)&&N(x.expires_real_ms)&&x.issued_real_ms<=timestamp&&timestamp<x.expires_real_ms)hints.push({jobId:k,scopeDigest:x.scope_digest,originDistrict:x.origin_district,earliestSelectedDueWorldMs:selected.get(k).due_world_ms})}
   const latest=await readHead();if(!latest||!same(latest,head,fields))return fail('historical-directory-clock-changed');
   const headOut=Object.fromEntries(fields.map(k=>[k,head[k]])),cursorOut=last?{head:headOut,dueWorldMs:last.due_world_ms,jobId:last.job_id,stateId:last.state_id}:null;
   return {ok:true,code:'historical-model-only-due-hints',hintsOnly:true,rightsAuthority:false,activityWrites:0,actualActivity:null,simulationOnly:true,readyForActualActivities:head.readyForActualActivities,actualGameLagMs:head.lagMs,historicalCommittedCutoff:pin.committedCutoff,resultRowsBound:r.results.length,consumed,jobLookupsBound:selected.size,hints,head:headOut,cursor:cursorOut,mayHaveMore:consumed<r.results.length||r.results.length===64,reset};
  }catch{return fail('historical-directory-read-unavailable')}
 };
}
