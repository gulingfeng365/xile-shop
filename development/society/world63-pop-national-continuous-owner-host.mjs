// Default-off owner-only national control using compiled private signed artifact.
// Original owner route verifies each per-job registration, original queue owns
// every transactional claim and tick. Browser never supplies identities/scopes.
import {nextNationalRegistrationJobs,readNationalRegisteredProgress,createParallelNationalDispatch,nationalParallelDispatchAuthority} from './world63-pop-approved-national-jobset.mjs';
export const nationalContinuousOwnerFeed='formal-national-pop-continuous-activity-national-owner-v1';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society';
const flags={simulationOnly:true,formalPresence:false,rightsAuthority:false,authorizesActualActivity:false,actualAttendanceAdded:0,actualEmploymentAdded:0,actualResidentsAdded:0,actualPurchasesAdded:0,actualAssetWrites:0,worldClockWrites:0};
const resp=(status,x)=>new Response(JSON.stringify({...x,...flags}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie, Accept'}});
const fail=(status,code)=>resp(status,{ok:false,code,noResubmit:true}),N=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const old=['WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE','WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'];
const scopeEnv=(env,job)=>Object.defineProperty(Object.create(env),'WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE',{value:job.scopeRaw,writable:false,enumerable:true,configurable:false});
async function op(request){
 const reader=request.body?.getReader();if(!reader)return null;let n=0,a=[];for(;;){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>96){await reader.cancel();return null}a.push(r.value)}let x=new Uint8Array(n),i=0;for(const r of a){x.set(r,i);i+=r.length}const q=JSON.parse(new TextDecoder().decode(x));if(Object.getPrototypeOf(q)!==Object.prototype)return null;
 if(q.op==='register-batch'&&Object.keys(q).length===2&&N(q.index))return q;if(q.op==='run-batch'&&Object.keys(q).length===1)return q;return null;
}
export function createNationalContinuousOwnerHandler({authorize,readApprovedSet,readDueHints,registerOriginalOwner,runOriginalQueue,readProgress=readNationalRegisteredProgress,now=Date.now}={}){
 let busy=false,waveCursor=null;
 const dispatch=createParallelNationalDispatch({readDueHints,runOriginalQueue,now,maxJobs:4,maxRounds:3,maxWallMs:45000});
 return async function handle(request,env){
  const u=new URL(request.url);
  if(u.origin!==host||u.pathname!==path||u.searchParams.get('feed')!==nationalContinuousOwnerFeed||u.searchParams.getAll('feed').length!==1||[...u.searchParams.keys()].length!==1)return fail(404,'not-found');
  if(!env?.XILE_DB?.batch||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||!env.XILE_OWNER_UID||old.some(k=>!!env[k])||typeof authorize!=='function'||typeof readApprovedSet!=='function'||typeof registerOriginalOwner!=='function')return fail(404,'not-open');
  let actor;try{actor=await authorize(request,env)}catch{}if(actor!==env.XILE_OWNER_UID)return fail(403,'owner-required');
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')return fail(400,'same-origin-required');
  let q={op:'status'};
  if(request.method==='POST'){if(request.headers.get('Origin')!==host||request.headers.get('X-Xile-Map-Mode')!=='national-63')return fail(400,'same-origin-required');try{q=await op(request)}catch{return fail(400,'operation-invalid')}if(!q)return fail(400,'operation-invalid')}else if(request.method!=='GET')return fail(405,'method-invalid');
  if(busy)return fail(409,'owner-operation-in-flight');busy=true;
  try{
   // Must reconstruct from root-signed immutable compiled artifact and
   // independent actual first-pilot completion (not a stale source plan).
   const set=await readApprovedSet(env);if(!set?.ok)return fail(409,set?.code??'approved-set-unavailable');
   if(q.op==='status'){
    if((request.headers.get('Accept')||'').split(',').some(x=>x.trim().split(';')[0]==='text/html'))return page();
    const progress=await readProgress(env,set,now());if(!progress?.ok)return fail(409,progress?.code??'actual-progress-unavailable');
    return resp(200,{...progress,totalApprovedCount:set.totalApprovedPeople,remainingCount:set.remainingPeople,jobCount:set.jobCount,partitionCount:set.partitionCount});
   }
   if(q.op==='register-batch'){
    const r=nextNationalRegistrationJobs(set,q.index,now(),4);if(!r)return fail(409,'national-registration-scope-invalid');
    const outcomes=await Promise.all(r.jobs.map(async j=>{try{return await registerOriginalOwner(request,scopeEnv(env,j),j)}catch{return null}}));
    if(outcomes.some(x=>x?.ok!==true||!['queue-registered','queue-registration-existing'].includes(x.code)))return resp(409,{ok:false,code:'national-registration-batch-unconfirmed',noResubmit:true,confirmedJobs:outcomes.filter(x=>x?.ok===true).length,attemptedJobs:r.jobs.length});
    return resp(200,{ok:true,code:'national-registration-batch-verified',confirmedJobs:r.jobs.length,nextIndex:r.nextIndex,jobCount:r.jobCount,exhausted:r.exhausted,noResubmit:false});
   }
   const v=await dispatch(env,set,waveCursor,nationalParallelDispatchAuthority);
   if(!v.ok)return resp(409,{ok:false,code:v.code,confirmedNewTicks:v.verifiedNew??0,confirmedDurableTicks:v.durable??0,noResubmit:true});
   waveCursor=v.nextCursor??null;
   return resp(200,{ok:true,code:v.code,confirmedNewTicks:v.verifiedNew,confirmedDurableTicks:v.durable,activeTickPeople:v.activeTickPeople,rounds:v.rounds,attemptedJobs:v.attempted,scanMayContinue:v.scanContinuation===true,noResubmit:false});
  }catch{return fail(409,'national-owner-operation-unconfirmed')}finally{busy=false}
 };
}
function ownerUi(){const by=k=>document.getElementById(k),status=by('status'),out=by('out'),reg=by('reg'),run=by('run'),stop=by('stop'),refresh=by('refresh');let busy=false,halt=false,ready=false,index=0,jobCount=0;function ui(){reg.disabled=busy||!ready||index>=jobCount;run.disabled=busy||!ready;stop.disabled=!busy;refresh.disabled=busy}
 async function call(q){const r=await fetch(location.pathname+location.search,{method:q?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json',...(q?{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'}:{})},...(q?{body:JSON.stringify(q)}:{})});const v=await r.json();out.textContent=JSON.stringify(v,null,2);if(!r.ok||!v.ok||v.noResubmit)throw Error(v.code??'核验失败');return v}
 async function recover(){if(busy)return;busy=true;ready=false;ui();try{const v=await call(null);if(!Number.isInteger(v.registrationResumeIndex)||!Number.isInteger(v.registeredJobs)||!Number.isInteger(v.jobCount)||v.registrationResumeIndex<0||v.registrationResumeIndex>v.registeredJobs||v.registeredJobs>v.jobCount)throw Error('注册前缀核验失败');index=v.registrationResumeIndex;jobCount=v.jobCount;ready=true;status.textContent='已独立核验注册前缀 '+index+' / '+jobCount+'，实际登记 '+v.registeredJobs+'。'}catch(e){status.textContent='核查失败，禁止继续：'+e.message}finally{busy=false;ui()}}
 async function loop(registration){if(busy||!ready)return;busy=true;halt=false;ui();try{while(!halt){const v=await call(registration?{op:'register-batch',index}:{op:'run-batch'});if(registration){index=v.nextIndex;status.textContent='已核验队列 '+index+' / '+v.jobCount;if(v.exhausted||!v.confirmedJobs)break}else{status.textContent='本批新确认模型回执 '+v.confirmedNewTicks;if(!v.confirmedNewTicks&&!v.scanMayContinue)break}await new Promise(r=>setTimeout(r,100))}}catch(e){ready=false;status.textContent='已停止，无自动重试，请重新核查：'+e.message}finally{busy=false;ui()}}
 reg.onclick=()=>loop(true);run.onclick=()=>loop(false);refresh.onclick=recover;stop.onclick=()=>{halt=true;status.textContent='停止下一批，等待在途结果。'};ui();recover();}
function page(){const nonce=crypto.randomUUID();return new Response('<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>全国持续人口模型活动</title><h1>全国持续人口模型活动</h1><p>仅已批准的模型活动、历史时间截止；不等于实际到场、就业、家庭资产或消费。</p><button id=refresh>核查并恢复注册前缀</button> <button id=reg disabled>逐批登记已批准队列</button> <button id=run disabled>并行运行新回执批次</button> <button id=stop disabled>停止后续</button><p id=status role=status></p><pre id=out></pre><script nonce="'+nonce+'">('+ownerUi.toString()+')()</script>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie, Accept','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});}
