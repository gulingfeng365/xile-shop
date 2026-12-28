// Unmounted government feed adapter. The existing owner entry must explicitly
// approve its use and inject the EXISTING session & clock authority readers.
// No public endpoint, client-supplied role, new permission, mutation or fallback.
import {municipalView} from './world63-municipal-formal.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {walkingPresenceSince} from './presence.mjs';
import {address} from '../../site/city2d-jobs.js';
import {publicSafetyStatisticsAuthority,readPublicSafetyStatistics} from './world63-g10-public-safety-statistics.mjs';
import {readCapturedPublicSafetyClosures} from './world63-g10-public-safety-closure-history.mjs';

export const governmentPublicSafetyEntryAuthority=Symbol('owner-approved municipal feed adapter');
export const governmentPublicSafetyFeed='government-public-safety';
const activation='owner-approved-current-city-municipal-read-v1';
const endpoint='/api/world/world63/society';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, X-Xile-Map-Mode, X-Xile-Visual-Scope, X-Xile-World-Version',
 'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
const response=(status,body,extra={})=>Response.json(body,{status,headers:{...headers,...extra}});
const fail=(status,code,extra)=>response(status,{ok:false,code},extra);
const safeNat=v=>Number.isSafeInteger(v)&&v>=0;
const scopePattern=/^[a-f0-9]{64}$/;
const scopes=['awaitingReview','underReview','deskReviewCompleted','dispatchAssigned','departed','arrived','fieldCompleted','needsReassignment','unverifiedProgress'];
const parse=v=>{try{return JSON.parse(v)}catch{return null}};
const own=(x,k)=>x!=null&&Object.hasOwn(x,k);
const desk={1:[107,244],2:[704,244]}; // exact existing municipalFormalAct workstations

// This is public information/methodology, NOT current operational metrics.
// It may be displayed without an account, but neither calls an endpoint nor
// aggregates from storage. Do not expose government response or cache.
export const publicSafetyPublicInformation=Object.freeze({
 audience:'public-information',
 statistics:'restricted-government-aggregate',
 explanation:'治安统计包含受保护的政府汇总，普通角色仍可查看本人接警记录。',
 satisfaction:'unknown'
});

// The same existing formal-v2 head, own actor, original fixed government
// employer, and own recent walking presence. No other actor rows/cases, full
// world, bank, private police service, or personal records are fetched here.
const ROLE_SQL=`
WITH e AS (
 SELECT request_id,command,version,world_ms FROM society_receipts
 WHERE actor='' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
  OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1
)
SELECT w.version, json_extract(w.body,'$.now') AS processedMs,
 e.request_id AS epochId,e.world_ms AS epochAt,
 p.revision AS personRevision,f.revision AS firmRevision,
 json_object('generation',p.body->'$.generation','cid',p.body->'$.cid',
  'firm',p.body->'$.firm','role',p.body->'$.role','suspended',p.body->'$.suspended',
  'deceased',p.body->'$.deceased','lifeStatus',p.body->'$.lifeStatus',
  'caseStage',json_extract(p.body,'$.armory.case.stage'),
  'incident',CASE WHEN json_type(p.body,'$.incident') IN ('object','array','true') THEN 1
                 ELSE json_extract(p.body,'$.incident') END,
  'work',CASE WHEN json_type(p.body,'$.work')='object' THEN json_object(
    'done',p.body->'$.work.done','elapsed',p.body->'$.work.elapsed',
    'last',p.body->'$.work.last','offSite',p.body->'$.work.offSite') END) actor,
 json_object('city',f.body->'$.city','sector',f.body->'$.sector','form',f.body->'$.form',
  'open',f.body->'$.open','sealed',f.body->'$.sealed','publicOffice',f.body->'$.publicOffice',
  'owner',f.body->'$.owner','privateOwner',f.body->'$.privateOwner','staff',f.body->'$.staff') firm,
 sp.room,sp.x,sp.y,sp.seen,sp.vehicle
 FROM society_world w CROSS JOIN e
 JOIN society_entities p ON p.kind='people' AND p.entity_id=?1
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=?2
 JOIN society_presence sp ON sp.actor=?1
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND e.command='initial-national-world'
 AND w.version>=e.version AND json_extract(w.body,'$.now')>=e.world_ms
 AND p.revision BETWEEN 0 AND w.version AND f.revision BETWEEN 0 AND w.version
`;

function enabled(env){
 return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&
   env.WORLD63_G10_GOVERNMENT_SAFETY_READ===activation&&!!env.XILE_DB?.prepare;
}
const authorityUnavailable=Symbol('existing authority source unavailable');
async function entitlement(env,uid,city,expectedScope,readAuthority){
 const a=await readAuthority(env,uid);
 if(a?.ok!==true)return ['clock-unavailable','clock-behind-state','state-unavailable','world-not-initialized','state-invalid'].includes(a?.code)?authorityUnavailable:null;
 if(a.uid!==uid||a.clock?.paused!==false||!safeNat(a.clock.worldMs)||
  !safeNat(a.world?.version)||a.world.version===0||!safeNat(a.world?.processedMs)||a.clock.worldMs<a.world.processedMs)return null;
 const r=await env.XILE_DB.prepare(ROLE_SQL).bind(uid,String(city*12)).first();
 if(!r||r.version!==a.world.version||r.processedMs!==a.world.processedMs||
  !safeNat(r.epochAt)||r.epochAt>r.processedMs||!safeNat(r.personRevision)||!safeNat(r.firmRevision))return null;
 const p=parse(r.actor),f=parse(r.firm);
 if(!p||!f||typeof p.cid!=='string'||!p.cid||p.cid.trim()!==p.cid||p.cid.length>128||
  !safeNat(p.generation)||p.generation===0||p.firm!==city*12||f.city!==city||f.sector!==0||f.owner!=null||f.privateOwner||!own(desk,p.role)||
  ![1,2].includes(p.role)||p.lifeStatus==='incapacitated'||
  ['custody','criminalHold','sentence'].includes(p.caseStage))return null;
 // Apply the established municipalView role gate to the exact, minimal saved
 // actor/employer subset. Only its mayReview is consumed. No partial municipal
 // office or queue counts escape this adapter. Check BOTH processed and sampled
 // official clock; a stale processed world cannot prolong an expired shift.
 const state={now:r.processedMs,people:{[uid]:p},firms:{[p.firm]:f}};
 if(municipalView(state,uid,[city]).mayReview!==city||
  municipalView({...state,now:a.clock.worldMs},uid,[city]).mayReview!==city)return null;
 const now=Date.now(),point=desk[p.role];
 if(r.vehicle!==0||!safeNat(r.seen)||r.seen>now||r.seen<=walkingPresenceSince(now)||
  r.room!==address(city,0).id+':1'||!Number.isSafeInteger(r.x)||!Number.isSafeInteger(r.y)||
  Math.hypot(r.x-point[0],r.y-point[1])>70)return null;
 // Scope is a stale-screen rejection, NOT an authorization or location proof.
 const scope=await world63VisualReturnScope(env.XILE_DB,uid,p,{request_id:r.epochId,world_ms:r.epochAt});
 if(!scope||scope!==expectedScope)return null;
 return {version:r.version,processedMs:r.processedMs,epochId:r.epochId,epochAt:r.epochAt,
  personRevision:r.personRevision,firmRevision:r.firmRevision,cid:p.cid,generation:p.generation,role:p.role};
}
const same=(a,b)=>!!a&&!!b&&Object.keys(a).every(k=>a[k]===b[k]);
function band(value,responseTime=false){
 const low=responseTime?'lowerGameMinutes':'lower',high=responseTime?'upperExclusiveGameMinutes':'upper';
 if(value===null)return null;
 const min=value?.[low],max=value?.[high];
 if(!safeNat(min)||!safeNat(max)||min%5!==0||max-min!==(responseTime?5:4)||
    !responseTime&&min<5)throw Error('aggregate-band-invalid');
 return {[low]:min,[high]:max};
}
// Explicit re-projection of known bands. A future addition to #1092's return
// shape must not inadvertently propagate a private identifier into this feed.
function safeGovernmentResult(result,city,anchor){
 if(result?.ok!==true||result.area?.city!==city||result.snapshot?.worldVersion!==anchor.version||
   result.snapshot?.processedWorldMs!==anchor.processedMs)return null;
 try{
  const r=result.reports;
  return {ok:true,audience:'government-current-city',area:{city},
   snapshot:{worldVersion:anchor.version,processedWorldMs:anchor.processedMs},
   reports:{countBand:band(r?.countBand),progress:Object.fromEntries(scopes.map(k=>[k,band(r?.progress?.[k])])),
    response:{arrivalsSampleBand:band(r?.response?.arrivalsSampleBand),medianCallToArrival:band(r?.response?.medianCallToArrival,true),
     medianDispatchToArrival:band(r?.response?.medianDispatchToArrival,true)}},
   coverage:'latest-retained-call-per-character-not-a-complete-history',
   privacy:{smallCellsBelow:5,countBandWidth:5,responseBandGameMinutes:5},
   attendance:{status:'unknown',value:null},judiciary:{status:'unknown',value:null},satisfaction:{status:'unknown',value:null}};
 }catch{return null}
}

// Historical statistics and the retained-case report are overlapping sources.
// They must not be added together or combined across commits. A malformed,
// unavailable or missing history source never becomes a made-up zero.
const unknownHistory=()=>({status:'source-unavailable',coverage:'captured-field-closures-only',coverageUnknown:true,
 fieldCompletedBand:null,response:{sampleBand:null,p50CallToArrival:null,p50DispatchToArrival:null}});
function historyTime(value,call){
 if(value===null)return null;
 if(call&&value?.lowerGameMinutes===60&&value?.upperExclusiveGameMinutes===null)
  return {lowerGameMinutes:60,upperExclusiveGameMinutes:null};
 const out=band(value,true);
 if(out.lowerGameMinutes>=(call?60:30))throw Error('history-time-band-invalid');
 return out;
}
function safeHistory(raw,anchor){
 if(raw?.ok!==true||raw.snapshot?.worldVersion!==anchor.version||
    raw.coverage!=='captured-field-closures-only'||raw.coverageUnknown!==true)return unknownHistory();
 try{
  const completed=band(raw.fieldCompletedBand),sample=band(raw.response?.sampleBand),
   call=historyTime(raw.response?.p50CallToArrival,true),dispatch=historyTime(raw.response?.p50DispatchToArrival,false);
  if(JSON.stringify(completed)!==JSON.stringify(sample)|| (!!sample)!==!!call || (!!sample)!==!!dispatch)return unknownHistory();
  return {status:'source-checked',coverage:'captured-field-closures-only',coverageUnknown:true,
   fieldCompletedBand:completed,response:{sampleBand:sample,p50CallToArrival:call,p50DispatchToArrival:dispatch}};
 }catch{return unknownHistory()}
}

// Use the EXISTING owner entry's authorizeWorld63 and readAuthority; wrapping
// them at composition time is trusted server code. Browser input cannot pass
// alternate callbacks, change the capability, or activate a flag.
export function createGovernmentPublicSafetyReader({authorize,readAuthority}={}){
 return async function readGovernmentSafety(request,env,authority){
  if(authority!==governmentPublicSafetyEntryAuthority||!enabled(env)||typeof authorize!=='function'||typeof readAuthority!=='function')
   return fail(404,'not-open');
  try{
   const url=new URL(request.url),params=url.searchParams;
   if(url.pathname!==endpoint||params.getAll('feed').length!==1||params.get('feed')!==governmentPublicSafetyFeed)return fail(404,'not-open');
   if(request.method!=='GET')return fail(405,'read-only',{Allow:'GET'});
   if(request.headers.has('Origin')&&request.headers.get('Origin')!==url.origin||
      request.headers.get('X-Xile-Map-Mode')!=='national-63'||request.headers.get('Sec-Fetch-Site')==='cross-site')
    return fail(403,'government-read-denied');
   const cityText=params.get('city'),scope=request.headers.get('X-Xile-Visual-Scope');
   // Existing visual scope is not CID-bound. Reject stale same-generation
   // screens before aggregate reads; this version pin grants no authority.
   const worldText=request.headers.get('X-Xile-World-Version'),expectedVersion=Number(worldText);
   if(!/^[1-9]\d{0,15}$/.test(worldText??'')||!Number.isSafeInteger(expectedVersion))return fail(400,'invalid-selection');
   if(params.getAll('city').length!==1||!/^(?:0|[1-9]\d?)$/.test(cityText??'')||Number(cityText)>=63||
      [...params.keys()].some(k=>!['city','feed'].includes(k))||!scopePattern.test(scope??''))return fail(400,'invalid-selection');
   const uid=await authorize(request,env);
   if(typeof uid!=='string'||!uid)return uid instanceof Response&&uid.status>=500?fail(503,'authority-unavailable'):fail(401,'sign-in-required');
   const city=Number(cityText),anchor=await entitlement(env,uid,city,scope,readAuthority);
   if(anchor===authorityUnavailable)return fail(503,'authority-unavailable');
   if(!anchor)return fail(403,'government-read-denied');
   if(anchor.version!==expectedVersion)return fail(409,'government-context-stale');
   const raw=await readPublicSafetyStatistics(env.XILE_DB,{city},publicSafetyStatisticsAuthority);
   const projected=safeGovernmentResult(raw,city,anchor);
   // Read the bounded history only after retained data passes the exact same
   // snapshot projection. No separate permission or request selection.
   const history=projected?safeHistory(await readCapturedPublicSafetyClosures(env.XILE_DB,{city},publicSafetyStatisticsAuthority),anchor):null;
   // No sticky session/role authority. Confirm the same login and current
   // role/epoch/identity/world version after the potentially delayed read.
   const again=await authorize(request,env);
   if(again instanceof Response&&again.status>=500)return fail(503,'authority-unavailable');
   if(!enabled(env)||again!==uid)return fail(403,'government-read-denied');
   const current=await entitlement(env,uid,city,scope,readAuthority);
   if(current===authorityUnavailable)return fail(503,'authority-unavailable');
   if(!same(anchor,current))return fail(403,'government-read-denied');
   if(!projected)return fail(503,'statistics-unavailable');
   return response(200,{...projected,closureHistory:history});
  }catch{return fail(503,'statistics-unavailable')}
 };
}
