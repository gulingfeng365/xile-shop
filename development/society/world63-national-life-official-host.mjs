// Independently mountable #1316 owner. Deployment defaults to no reads/writes.
// Keeps canonical model archive/inputs separate from existing real-world identity and assets.
import {continueNationalLife,consumeNationalLifeContinuation} from './world63-national-life-official-continuation.mjs';
import {withNationalLifeLease} from './world63-national-life-official-lease.mjs';
import {runNationalLifeBatch,nationalLifeBatchAuthority,readNationalFamily,nationalFamilyAuthority} from './world63-national-life-service.mjs';
import {readSchedulerClock} from './world63-national-life-binding.mjs';
import {lifeNamespace,lifeCalendar,readSealedLifeReport,lifeReportMode,lifeMetrics} from './world63-national-life-report.mjs';
import {validLifeProgress} from './world63-national-life-closure.mjs';
import {fingerprint,parseBytes} from './world63-national-life-checkpoint.mjs';
import {createD1ModelArchive} from './world63-national-life-d1-archive.mjs';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ready=e=>e?.SOCIETY==='enabled'&&e.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&e.WORLD63_DUAL_PHASE==='cutover-v1';
const flag='owner-approved-model-d1-archive-v1';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export function adaptLifeEnvironment(env,{write=false}={}){
 if(!ready(env)||!sha(env.WORLD63_NATIONAL_LIFE_SOURCE))return null;
 const root=env.WORLD63_NATIONAL_LIFE_SOURCE;
 // Original R2 shape stays unchanged. D1 is explicit fallback only, and cannot use XILE_DB.
 if(env.WORLD63_NATIONAL_LIFE_ARCHIVE?.get&&env.WORLD63_NATIONAL_LIFE_INPUTS?.get)
  return write&&!env.WORLD63_NATIONAL_LIFE_ARCHIVE.put?null:env;
 const db=env.MODEL_LIFE_DB;
 if(env.WORLD63_NATIONAL_LIFE_D1_ARCHIVE!==flag||!db?.prepare||
  [env.XILE_DB,env.POP_NATIONAL_DB,env.POP_LIFECYCLE_DB].includes(db))return null;
 const active=()=>ready(env)&&env.MODEL_LIFE_DB===db&&env.WORLD63_NATIONAL_LIFE_SOURCE===root&&env.WORLD63_NATIONAL_LIFE_D1_ARCHIVE===flag;
 const inputs=createD1ModelArchive(db,{namespace:'inputs:'+root,enabled:active});
 const archive=createD1ModelArchive(db,{namespace:'archive:'+root,enabled:active,write});
 return new Proxy(env,{get(t,k){if(k==='WORLD63_NATIONAL_LIFE_ARCHIVE')return archive;if(k==='WORLD63_NATIONAL_LIFE_INPUTS')return inputs;return Reflect.get(t,k)}});
}
// Only the root owner explicit scheduled authorization can advance existing model checkpoints.
export async function stepOfficialLife(env,run=runNationalLifeBatch,clock=readSchedulerClock){
 if(!ready(env)||env.WORLD63_NATIONAL_LIFE_PROGRESS!=='owner-approved-model-day-v1'||
  env.WORLD63_NATIONAL_LIFE_SCHEDULED!=='owner-approved-model-batches-v1')return {ok:false,formal:false,code:'disabled'};
 const effective=adaptLifeEnvironment(env,{write:true});if(!effective)return {ok:false,formal:false,code:'archive-unconfigured'};
 const h=await clock(effective);
 if(h?.ok!==true||h.source!=='formal-committed-processed-clock-v1'||h.readyForActualActivities!==true||h.paused!==false)return {ok:false,formal:false,code:'clock-unavailable'};
 if(h.epochId!==env.WORLD63_NATIONAL_LIFE_EPOCH_ID||String(h.epochAt)!==env.WORLD63_NATIONAL_LIFE_EPOCH_AT)return {ok:false,formal:false,code:'epoch-pin-required'};
 const root=effective.WORLD63_NATIONAL_LIFE_SOURCE,active=()=>ready(env)&&env.WORLD63_NATIONAL_LIFE_PROGRESS==='owner-approved-model-day-v1'&&env.WORLD63_NATIONAL_LIFE_SCHEDULED==='owner-approved-model-batches-v1'&&env.WORLD63_NATIONAL_LIFE_SOURCE===root;
 return withNationalLifeLease({archive:effective.WORLD63_NATIONAL_LIFE_ARCHIVE,scope:{...h,root},active,run:async scoped=>{
  const scope={...h,root},prefix=lifeNamespace(scope,root),cal=lifeCalendar(h.epochAt,h.processedWorldMs);
  if(!prefix||!cal)return {ok:false,formal:false,code:'elapsed-cursor-invalid'};
  const file=await scoped.get(prefix+'progress');
  if(file){
   if(file.size<1||file.size>2048)return {ok:false,formal:false,code:'elapsed-cursor-invalid'};
   const raw=new Uint8Array(await file.arrayBuffer());
   if(raw.length!==file.size||await fingerprint(raw)!==file.customMetadata?.digest)return {ok:false,formal:false,code:'elapsed-cursor-invalid'};
   const p=parseBytes(raw);
   if(!validLifeProgress(p,scope)||h.processedWorldMs<p.processedWorldMs||h.worldVersion<p.worldVersion||h.clockRevision<p.clockRevision||
    h.worldVersion===p.worldVersion&&h.processedWorldMs!==p.processedWorldMs)return {ok:false,formal:false,code:'elapsed-cursor-changed'};
  }else{
   const admitted=Number(env.WORLD63_NATIONAL_LIFE_INITIAL_BACKLOG_DAYS??1);
   if(!Number.isSafeInteger(admitted)||admitted<1||admitted>366||cal.days>admitted)return {ok:false,formal:false,code:'initial-backlog-approval-required'};
  }
  return run(new Proxy(effective,{get(t,k){return k==='WORLD63_NATIONAL_LIFE_ARCHIVE'?scoped:Reflect.get(t,k)}}),nationalLifeBatchAuthority);
 }});
}
export async function readOfficialLifeSummary(env,{clock=readSchedulerClock,readSealed=readSealedLifeReport}={}){
 if(!ready(env)||env.WORLD63_NATIONAL_LIFE_VIEW!==lifeReportMode)return null;
 const effective=adaptLifeEnvironment(env);if(!effective)return null;
 const archive=effective.WORLD63_NATIONAL_LIFE_ARCHIVE,root=effective.WORLD63_NATIONAL_LIFE_SOURCE;
 const active=()=>ready(env)&&env.WORLD63_NATIONAL_LIFE_VIEW===lifeReportMode&&root===env.WORLD63_NATIONAL_LIFE_SOURCE;
 try{
  const h=await clock(effective);
  if(!active()||h?.ok!==true||h.source!=='formal-committed-processed-clock-v1')return null;
  const scope={...h,root},prefix=lifeNamespace(scope,root),calendar=lifeCalendar(h.epochAt,h.processedWorldMs);
  if(!prefix||!calendar)return null;
  const file=await archive.get(prefix+'progress');
  if(!active()||!file||file.size<1||file.size>2048)return null;
  const raw=new Uint8Array(await file.arrayBuffer());
  if(raw.length!==file.size||await fingerprint(raw)!==file.customMetadata?.digest)return null;
  const p=parseBytes(raw);
  const model=await readSealed(archive,scope,p,active);
  if(!model||!active())return null;
  // Explicit whitelist: never return private household, slot, individual location or formal entitlements.
  return {source:model.source,modelOnly:true,formal:false,actualAssignment:false,
   districtCoverage:296,day:model.day,through:model.through,seal:model.seal,
   modelLagDays:calendar.days-model.day,
   ...Object.fromEntries(lifeMetrics.map(k=>[k,model[k]]))};
 }catch{return null}
}
export async function officialLifeRequest(request,env){
 const u=new URL(request.url);
 if(u.pathname!=='/api/world63/national-life-summary'||u.search||request.method!=='GET')return reply({ok:false,code:'not-found'},404);
 const summary=await readOfficialLifeSummary(env);
 return summary?reply({ok:true,...summary}):reply({ok:false,code:'model-summary-unavailable',formal:false},503);
}
// Private named service entrypoint remains in original build owner; no public family method.
export async function readOfficialLifeFamily(env,query,authority){
 if(authority!==nationalFamilyAuthority)return null;
 const effective=adaptLifeEnvironment(env);return effective?readNationalFamily(effective,query,authority):null;
}
export default {fetch:officialLifeRequest,async scheduled(_event,env){
 const r=await continueNationalLife(env,stepOfficialLife);
 if(!r.ok&&!['disabled','clock-unavailable','clock-changed','busy'].includes(r.code))throw Error('national life: '+r.code);
},async queue(batch,env){await consumeNationalLifeContinuation(batch,env,stepOfficialLife)}};

