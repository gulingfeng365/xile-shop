// SOURCE-ONLY read-only hint directory on exact committed clock events.
// A returned job ID is not an activity approval or authority to run it.
export const formalActivityDueDirectoryAuthority=Symbol('internal read-only activity due directory');
export const DUE_DIRECTORY_MAX_ROWS=64,DUE_DIRECTORY_MAX_JOBS=8;
const N=(x,l=0)=>Number.isSafeInteger(x)&&x>=l,K=x=>typeof x==='string'&&/^[A-Za-z0-9:_./-]{1,128}$/.test(x),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fields=['epochId','epochAt','worldVersion','processedWorldMs','clockRevision'];
const same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]);
export const incrementalGlobalDueSQL=`SELECT job_id,state_id,due_world_ms FROM world63_pop_activity_queue_slot_v1 INDEXED BY world63_pop_activity_queue_global_due_v1 WHERE status='ready' AND due_world_ms<=? AND (due_world_ms,job_id,state_id)>(?,?,?) ORDER BY due_world_ms,job_id,state_id LIMIT ?`;
const jobSQL=`SELECT job_id,scope_digest,origin_district,issued_real_ms,expires_real_ms,json_extract(manifest_json,'$.epochId') epochId,json_extract(manifest_json,'$.epochAt') epochAt FROM world63_pop_activity_queue_job_v1 j WHERE job_id=?1 AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_revocation_v1 z WHERE z.activity_approval_id=j.job_id) AND NOT EXISTS(SELECT 1 FROM world63_pop_activity_queue_slot_v1 s INDEXED BY world63_pop_activity_queue_due_v1 WHERE s.job_id=j.job_id AND s.status='claimed' LIMIT 1) AND (SELECT COUNT(*) FROM world63_pop_activity_queue_claim_v1 c INDEXED BY world63_pop_activity_queue_hour_v1 WHERE c.job_id=j.job_id AND c.real_hour=?2)<j.max_claims_hour`;
const validHead=c=>c?.source==='formal-committed-processed-clock-v1'&&c.ok===true&&c.readyForActualActivities===true&&c.paused===false&&K(c.epochId)&&N(c.epochAt,1)&&N(c.worldVersion,1)&&N(c.processedWorldMs,c.epochAt)&&N(c.clockRevision)&&N(c.authoritativeWorldMs,c.processedWorldMs)&&c.lagMs===c.authoritativeWorldMs-c.processedWorldMs&&c.lagMs<=300000&&c.maxActualEventWorldMs===c.processedWorldMs&&c.tick===Math.floor(c.processedWorldMs/14400000);
const fail=code=>({ok:false,code,rightsAuthority:false,activityWrites:0,hintsOnly:true});
function cursorOK(c,h){return c&&same(c.head,h,fields)&&N(c.dueWorldMs)&&c.dueWorldMs<=h.processedWorldMs&&K(c.jobId)&&H(c.stateId)}
export function createIncrementalDueDirectory({readProcessedClock,now=Date.now}={}){
 return async function read(env,cursor,authority){
  if(authority!==formalActivityDueDirectoryAuthority||!env?.XILE_DB?.batch||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||typeof readProcessedClock!=='function')return fail('directory-unavailable');
  try{
   const db=env.XILE_DB,head=await readProcessedClock(env),w=await db.prepare("SELECT version worldVersion,json_extract(body,'$.now') processedWorldMs FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2").first();
   if(!validHead(head)||!same(head,w,['worldVersion','processedWorldMs']))return fail('directory-committed-clock-not-ready');
   const reset=cursor===null||cursor===undefined||!same(cursor.head,head,fields);if(!reset&&!cursorOK(cursor,head))return fail('directory-cursor-invalid');
   const after=reset?[-1,'','']:[cursor.dueWorldMs,cursor.jobId,cursor.stateId],r=await db.prepare(incrementalGlobalDueSQL).bind(head.processedWorldMs,...after,DUE_DIRECTORY_MAX_ROWS).all();
   if(r?.success!==true||!Array.isArray(r.results)||r.results.length>DUE_DIRECTORY_MAX_ROWS)return fail('directory-window-unverified');
   const selected=new Map();let consumed=0,last=null;
   for(const x of r.results){if(!K(x.job_id)||!H(x.state_id)||!N(x.due_world_ms)||x.due_world_ms>head.processedWorldMs)return fail('directory-row-unverified');if(!selected.has(x.job_id)&&selected.size===DUE_DIRECTORY_MAX_JOBS)break;
    if(!selected.has(x.job_id))selected.set(x.job_id,x);consumed++;last=x}
   const at=now(),hour=Math.floor(at/3600000),batch=selected.size?await db.batch([...selected.keys()].map(k=>db.prepare(jobSQL).bind(k,hour))):[],hints=[];
   if(batch.length!==selected.size||batch.some(x=>x?.success!==true||!Array.isArray(x.results)||x.results.length>1))return fail('directory-job-hints-unverified');
   for(const [i,k] of [...selected.keys()].entries()){const x=batch[i].results[0];if(x&&x.job_id===k&&H(x.scope_digest)&&K(x.origin_district)&&same(x,head,['epochId','epochAt'])&&N(x.issued_real_ms)&&N(x.expires_real_ms)&&x.issued_real_ms<=at&&at<x.expires_real_ms)hints.push({jobId:k,scopeDigest:x.scope_digest,originDistrict:x.origin_district,earliestSelectedDueWorldMs:selected.get(k).due_world_ms})}
   // A continuation is valid only for this committed head. The caller may
   // resume a bounded pass from the keyset; a new head starts a new pass.
   // No mutable cursor or scheduling action is installed by this reader.
   const latest=await readProcessedClock(env);if(!validHead(latest)||!same(latest,head,fields))return fail('directory-clock-changed');
   const cursorOut=last?{head:Object.fromEntries(fields.map(k=>[k,head[k]])),dueWorldMs:last.due_world_ms,jobId:last.job_id,stateId:last.state_id}:null;
   return {ok:true,hintsOnly:true,rightsAuthority:false,activityWrites:0,resultRowsBound:r.results.length,consumed,jobLookupsBound:selected.size,hints,head:cursorOut?.head??Object.fromEntries(fields.map(k=>[k,head[k]])),cursor:cursorOut,mayHaveMore:consumed<r.results.length||r.results.length===DUE_DIRECTORY_MAX_ROWS,reset};
  }catch{return fail('directory-read-unavailable')}
 }
}
