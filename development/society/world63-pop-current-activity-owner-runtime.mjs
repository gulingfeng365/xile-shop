// Source-only, existing national-continuous owner feed adapter. No public or
// alternate route, clock writer, queue trigger, identity or economy authority.
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createActivityInitializationJobVerifier} from './world63-pop-national-activity-owner-runtime.mjs';
import {createCurrentModelSegmentOwner,currentSegmentAuthority,currentSegmentScopeDigest,CURRENT_SEGMENT_MODE} from './world63-pop-current-activity-epoch.mjs';
export const currentModelOwnerFeed='formal-national-pop-continuous-activity-national-owner-v1';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society';
const oldWriteScopes=['WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_NPC_ECONOMY_ZERO_OPEN','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE','WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE'];
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const flags={simulationOnly:true,formalPresence:false,rightsAuthority:false,actualResidentsAdded:0,actualEmploymentAdded:0,actualAttendanceAdded:0,actualPurchasesAdded:0,actualAssetWrites:0,actualOccupancyWrites:0,worldClockWrites:0};
const response=(status,x)=>new Response(JSON.stringify({...x,...flags}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie, Accept'}});
const fail=(status,code)=>response(status,{ok:false,code,noResubmit:true});
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const committedHeadSQL="SELECT w.version worldVersion,json_extract(w.body,'$.now') processedWorldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
const tickPlanSQL=`SELECT json_extract(x.value,'$.receiptId') receiptId,COALESCE(t.sequence,0) expectedSequence,
 COALESCE(t.through_world_ms,json_extract(x.value,'$.currentThroughWorldMs')) throughWorldMs
 FROM world63_pop_current_activity_epoch_v1 e JOIN json_each(e.scope_json,'$.entries') x
 LEFT JOIN world63_pop_current_activity_tick_v1 t ON t.state_id=json_extract(x.value,'$.stateId')
 AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_current_activity_tick_v1 WHERE state_id=json_extract(x.value,'$.stateId'))
 WHERE e.scope_id=? AND e.scope_digest=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=e.scope_id)
 AND COALESCE(t.through_world_ms,json_extract(x.value,'$.currentThroughWorldMs'))<MIN(?,e.end_world_ms)
 ORDER BY throughWorldMs ASC,json_extract(x.value,'$.firstOrdinal') ASC LIMIT 12`;
const summarySQL=`SELECT a.scope_id,a.scope_digest,a.approved_partition_count,a.approved_initialized_count,
 COUNT(t.state_id) currentPartitionsWithReceipts,COALESCE(SUM(t.active_count),0) modelActorsAtLastReceipts,
 MIN(COALESCE(t.through_world_ms,json_extract(x.value,'$.currentThroughWorldMs'))) minCurrentThrough,
 MAX(COALESCE(t.through_world_ms,json_extract(x.value,'$.currentThroughWorldMs'))) maxCurrentThrough
 FROM world63_pop_current_activity_epoch_v1 a JOIN json_each(a.scope_json,'$.entries') x
 LEFT JOIN world63_pop_current_activity_tick_v1 t ON t.state_id=json_extract(x.value,'$.stateId')
 AND t.sequence=(SELECT MAX(sequence) FROM world63_pop_current_activity_tick_v1 WHERE state_id=json_extract(x.value,'$.stateId'))
 WHERE a.scope_id=? AND a.scope_digest=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=a.scope_id)
 GROUP BY a.scope_id`;
async function opBody(request){
 const reader=request.body?.getReader();if(!reader)return null;try{let n=0,parts=[];for(;;){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>64){await reader.cancel();return null};parts.push(r.value)}
 const b=new Uint8Array(n);let pos=0;for(const v of parts){b.set(v,pos);pos+=v.length}const q=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return q&&Object.getPrototypeOf(q)===Object.prototype&&Object.keys(q).length===1&&['open','advance'].includes(q.op)?q.op:null}catch{return null}
}
export function createCurrentModelSegmentRuntime({authorize,c38,readClock,readProcessedClock,initializationDeploymentApproval,privateScopeJson=null,deploymentApproval=null,physicalBindingProof=null,now=Date.now}={}){
 // All three are compiled server-only artifacts from the verified release
 // operation. No scope or database proof is drawn from HTTP or mutable env text.
 if(typeof privateScopeJson!=='string'||privateScopeJson.length>1500000||!Object.isFrozen(deploymentApproval)||!Object.isFrozen(physicalBindingProof)||physicalBindingProof?.verified!==true||physicalBindingProof.bindingName!=='XILE_DB'||physicalBindingProof.databaseHash!==deploymentApproval?.databaseHash||initializationDeploymentApproval?.verifiedFormalDatabase!==true||initializationDeploymentApproval.formalDatabaseHash!==physicalBindingProof.databaseHash||deploymentApproval?.mode!==CURRENT_SEGMENT_MODE)return null;
 let s;try{s=JSON.parse(privateScopeJson)}catch{return null}
 if(!s||s.scopeDigest!==deploymentApproval.scopeDigest||!Array.isArray(s.entries)||!s.entries.length||s.entries.some(e=>e.initializationApprovalId!==initializationDeploymentApproval.jobId))return null;
 const stateInitializer=createFormalPopulationStateInitializer({c38,readApprovedInitializationScope:async()=>null});
 const verifyInit=createActivityInitializationJobVerifier({initializationDeploymentApproval});
 const verifyDatabase=async env=>{
  if(!env?.XILE_DB?.batch)return null;
  const p=await verifyInit(env,{jobId:initializationDeploymentApproval.jobId,initializationApprovalId:initializationDeploymentApproval.jobId,formalDatabaseHash:physicalBindingProof.databaseHash,...Object.fromEntries(pins.map(k=>[k,s[k]]))});
  if(p?.verified!==true||!exact(p,s,pins))return null;
  const slots=new Map(p.slotProofs.map(x=>[x.receiptId,x]));
  if(s.entries.some(e=>!exact(slots.get(e.receiptId),{receiptId:e.receiptId,originDistrict:e.originDistrict,firstOrdinal:e.firstOrdinal,lastOrdinal:e.lastOrdinal,approvalHash:e.initializationApprovalHash},['receiptId','originDistrict','firstOrdinal','lastOrdinal','approvalHash'])))return null;
  return {verified:true,databaseHash:physicalBindingProof.databaseHash};
 };
 const readPartition=(env,q)=>stateInitializer.readInitializedPartition(env,q,formalPopulationStateAuthority);
 const readPartitions=(env,qs)=>stateInitializer.readInitializedPartitions(env,qs,formalPopulationStateAuthority);
 const owner=createCurrentModelSegmentOwner({deploymentApproval,privateScope:s,readVerifiedDatabaseIdentity:verifyDatabase,readInitializedPartition:readPartition,readInitializedPartitions:readPartitions,readClock,now});
 let busy=false;
 return async function handle(request,env){
  let u;try{u=new URL(request.url)}catch{return fail(404,'not-found')};
  if(u.origin!==host||u.pathname!==path||u.searchParams.get(currentModelOwnerFeed)!==null||u.searchParams.get('feed')!==currentModelOwnerFeed||u.searchParams.getAll('feed').length!==1||[...u.searchParams.keys()].length!==1)return fail(404,'not-found');
  if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||typeof authorize!=='function'||typeof readClock!=='function'||typeof readProcessedClock!=='function'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID||oldWriteScopes.some(k=>!!env[k]&&env[k]!=='disabled'))return fail(404,'not-open');
  let uid;try{uid=await authorize(request,env)}catch{}if(uid!==env.XILE_OWNER_UID)return fail(403,'owner-required');
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')return fail(400,'same-origin-required');
  if(request.method!=='GET'&&request.method!=='POST')return fail(405,'method-not-allowed');
  let op='status';if(request.method==='POST'){if(request.headers.get('Origin')!==u.origin||request.headers.get('X-Xile-Map-Mode')!=='national-63')return fail(400,'same-origin-required');op=await opBody(request);if(!op)return fail(400,'invalid-op')}
  if(busy)return fail(409,'wave-in-flight');busy=true;
  try{
   if(await currentSegmentScopeDigest(s)!==s.scopeDigest||!H(s.scopeDigest)||now()<s.issuedRealMs)return fail(409,'signed-private-scope-or-initializer-unverified');
   if(now()>=s.expiresRealMs){
    if(op!=='status')return fail(409,'current-model-scope-expired-read-only');
    const durable=await owner.inspectDurable(env,s,currentSegmentAuthority);if(!durable.ok)return response(409,durable);
    const summary=await env.XILE_DB.prepare(summarySQL).bind(s.scopeId,s.scopeDigest).first();if(!summary)return fail(409,'expired-durable-baseline-unverified');
    if((request.headers.get('Accept')||'').split(',').some(x=>x.trim().split(';')[0]==='text/html'))return currentModelOwnerPage();
    return response(200,{ok:true,code:'read-only-expired-model-status',scopeOpened:true,expired:true,readOnly:true,approvedPartitions:s.approvedPartitionCount,approvedInitializedCount:s.approvedInitializedCount,baselineWorldMs:s.baselineWorldMs,modelCurrentPartitionsWithReceipts:summary.currentPartitionsWithReceipts,modelActorsAtLastReceipts:summary.modelActorsAtLastReceipts,firstCurrentThrough:summary.minCurrentThrough,lastCurrentThrough:summary.maxCurrentThrough,historicalGapModeledPersonMs:0});
   }
   if(!await verifyDatabase(env))return fail(409,'signed-private-scope-or-initializer-unverified');
   const state=await owner.inspect(env,s,currentSegmentAuthority);if(!state.ok)return response(409,state);
   const db=env.XILE_DB;
   const committed=await db.prepare(committedHeadSQL).first();if(!committed||!exact(committed,s,['epochId','epochAt'])||!N(committed.worldVersion)||!N(committed.processedWorldMs))return fail(409,'committed-model-head-unverified');
   let c;try{c=await readProcessedClock(env)}catch{}
   const activityReady=!(c?.ok!==true||c.source!=='formal-committed-processed-clock-v1'||!exact(c,s,['epochId','epochAt'])||!N(c.worldVersion)||!N(c.processedWorldMs)||!N(c.authoritativeWorldMs)||!N(c.clockRevision)||c.paused!==false||c.readyForActualActivities!==true||c.authoritativeWorldMs<c.processedWorldMs||c.authoritativeWorldMs-c.processedWorldMs>300000||!exact(c,committed,['worldVersion','processedWorldMs']));
   if(op==='status'){const summary=await db.prepare(summarySQL).bind(s.scopeId,s.scopeDigest).first();if(state.scopeOpened!==!!summary)return fail(409,'durable-baseline-summary-mismatch');if((request.headers.get('Accept')||'').split(',').some(x=>x.trim().split(';')[0]==='text/html'))return currentModelOwnerPage();return response(200,{ok:true,code:'read-only-model-status',scopeOpened:state.scopeOpened,approvedPartitions:s.approvedPartitionCount,approvedInitializedCount:s.approvedInitializedCount,baselineWorldMs:s.baselineWorldMs,modelCurrentPartitionsWithReceipts:summary?.currentPartitionsWithReceipts??0,modelActorsAtLastReceipts:summary?.modelActorsAtLastReceipts??0,firstCurrentThrough:summary?.minCurrentThrough??null,lastCurrentThrough:summary?.maxCurrentThrough??null,committedWorldMs:committed.processedWorldMs,worldVersion:committed.worldVersion,activityReady,registrationReady:(s.registrationClockPolicy==='committed-head-only'||activityReady)&&committed.worldVersion===s.baselineWorldVersion&&committed.processedWorldMs===s.baselineWorldMs,historicalGapModeledPersonMs:0})}
   if(op==='open'){if(s.registrationClockPolicy!=='committed-head-only'&&!activityReady)return fail(409,'ordinary-committed-world-clock-catchup-needed');const out=await owner.open(env,s,currentSegmentAuthority);return response(out.ok?200:409,out)}
   if(!activityReady)return fail(409,'ordinary-committed-world-clock-catchup-needed');
   const opened=await db.prepare('SELECT scope_id FROM world63_pop_current_activity_epoch_v1 WHERE scope_id=? AND scope_digest=? AND NOT EXISTS(SELECT 1 FROM world63_pop_current_activity_revocation_v1 z WHERE z.scope_id=?)').bind(s.scopeId,s.scopeDigest,s.scopeId).first();if(!opened)return fail(409,'baseline-missing-or-revoked');
   const due=(await db.prepare(tickPlanSQL).bind(s.scopeId,s.scopeDigest,c.processedWorldMs).all()).results;
   if(!Array.isArray(due))return fail(409,'due-plan-unverified');if(!due.length)return response(200,{ok:true,code:'no-positive-current-interval-due',confirmedNewTicks:0,noResubmit:true});
   const out=await owner.advanceWave(env,{scopeId:s.scopeId,partitions:due.map(({receiptId,expectedSequence})=>({receiptId,expectedSequence}))},currentSegmentAuthority);
   // Do not return per-actor state/receipt details on an HTTP surface.
   const {ticks,unchanged,...publicSummary}=out;return response(out.ok?200:409,publicSummary);
  }catch{return fail(503,'current-model-owner-result-unknown')}finally{busy=false}
 };
}

function currentModelOwnerUI(){
 const by=id=>document.getElementById(id),status=by('status'),out=by('out'),refresh=by('refresh'),open=by('open'),advance=by('advance'),stop=by('stop');
 let busy=false,ready=false,opened=false,halt=false,expired=false,lastStatus=null;
 function ui(){refresh.disabled=busy;open.disabled=busy||!ready||opened||expired||lastStatus?.registrationReady!==true;advance.disabled=busy||!ready||!opened||expired||lastStatus?.activityReady!==true;stop.disabled=!busy}
 async function call(op){const r=await fetch(location.pathname+location.search,{method:op?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json',...(op?{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'}:{})},...(op?{body:JSON.stringify({op})}:{})});const v=await r.json();out.textContent=JSON.stringify(v,null,2);if(!r.ok||v.ok!==true){const error=Error(v.code||'核验失败');error.result=v;throw error}return v}
 async function read(){const v=await call(null);if(!['read-only-model-status','read-only-expired-model-status'].includes(v.code)||typeof v.scopeOpened!=='boolean'||!Number.isSafeInteger(v.approvedPartitions)||!Number.isSafeInteger(v.approvedInitializedCount)||!Number.isSafeInteger(v.modelCurrentPartitionsWithReceipts)||!Number.isSafeInteger(v.modelActorsAtLastReceipts)||v.historicalGapModeledPersonMs!==0)throw Error('当前模型状态未核实');opened=v.scopeOpened;expired=v.code==='read-only-expired-model-status';lastStatus=v;ready=true;status.textContent=(expired?'授权期限已结束，仅可读取正式模型回执':opened?'正式当前模型基线已核验':'正式当前模型基线尚未登记')+'；当前模型活动回执覆盖 '+v.modelCurrentPartitionsWithReceipts+' / '+v.approvedPartitions+' 分区，'+v.modelActorsAtLastReceipts+' 人（模型）。'+(!expired&&v.activityReady!==true?' 活动推进暂停；无需为登记或查阅强制结算。':'');return v}
 async function recover(){if(busy)return;busy=true;ready=false;ui();try{await read()}catch(e){status.textContent='核验失败，禁止写入：'+e.message}finally{busy=false;ui()}}
 async function start(){if(busy||!ready||opened||expired)return;busy=true;ready=false;ui();try{const v=await call('open');if(!['baseline-opened-no-history-ticks','baseline-already-durable-no-resubmit','baseline-durable-recovered-no-resubmit'].includes(v.code)||v.confirmedNewTicks!==0)throw Error('基线回执尚未核实');await read();if(!opened)throw Error('基线未持久化')}catch(e){ready=false;status.textContent='已停止，无自动重试，请重新核查：'+e.message}finally{busy=false;ui()}}
 async function run(){if(busy||!ready||!opened||expired)return;busy=true;halt=false;ready=false;ui();try{
  let freshRequestAfterHeadChange=false;
  for(let i=0;i<108&&!halt;i++){
   let v;
   try{v=await call('advance')}catch(error){
    const x=error.result,before=lastStatus;
    // Only this exact server-certified PRE-WRITE branch is eligible. It
    // performed zero D1 write attempts and returned zero confirmed ticks.
    // Re-read the real durable status and a strictly advanced committed head;
    // then one fresh request may be issued within the same 108-request action.
    // A second consecutive race or any unknown/ambiguous commit stops.
    if(!freshRequestAfterHeadChange&&['current-source-head-changed-before-write','current-scope-or-clock-changed-before-commit'].includes(x?.code)&&x.preWriteHeadChanged===true&&x.noResubmit===true&&x.confirmedNewTicks===0&&x.confirmedDurableTicks===0&&Number.isSafeInteger(x.expectedWorldVersion)&&Number.isSafeInteger(x.observedWorldVersion)&&x.observedWorldVersion>x.expectedWorldVersion&&before?.scopeOpened===true&&!halt){
     const checked=await read();ready=false;
     if(!halt&&checked.code==='read-only-model-status'&&checked.activityReady===true&&checked.scopeOpened===true&&checked.baselineWorldMs===before.baselineWorldMs&&checked.approvedPartitions===before.approvedPartitions&&checked.approvedInitializedCount===before.approvedInitializedCount&&checked.modelCurrentPartitionsWithReceipts>=before.modelCurrentPartitionsWithReceipts&&Number.isSafeInteger(checked.worldVersion)&&checked.worldVersion>=x.observedWorldVersion&&Number.isSafeInteger(checked.committedWorldMs)&&checked.committedWorldMs>=before.committedWorldMs){
      freshRequestAfterHeadChange=true;status.textContent='已核验正常时钟推进，上一请求尚未尝试写入；下一批按新已提交时间处理。';continue
     }
    }
    throw error
   }
   freshRequestAfterHeadChange=false;
   if(v.noResubmit===true){status.textContent='已停止，无自动重试，请重新核查：'+v.code;return}
   if(!Number.isSafeInteger(v.confirmedNewTicks)||v.confirmedNewTicks<0||v.confirmedNewTicks>12)throw Error('新回执数量未核实');
   status.textContent='本轮第 '+(i+1)+' 批，新确认模型回执 '+v.confirmedNewTicks;
   if(!v.confirmedNewTicks)break;await new Promise(r=>setTimeout(r,100))
  }
  await read();
 }catch(e){ready=false;status.textContent='已停止，无自动重试，请重新核查：'+e.message}finally{busy=false;ui()}}
 refresh.onclick=recover;open.onclick=start;advance.onclick=run;stop.onclick=()=>{halt=true;status.textContent='停止下一批，等待在途结果。'};ui();recover()
}
function currentModelOwnerPage(){
 const nonce=crypto.randomUUID();
 return new Response('<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>全国当前人口模型</title><h1>全国当前人口模型</h1><p>仅已批准的当前模型基线和活动；不补历史缺口，不等于实际在场、就业、资产、工资或消费。</p><button id=refresh>核查正式当前模型状态</button> <button id=open disabled>登记一次当前模型基线</button> <button id=advance disabled>推进当前模型（最多108请求）</button> <button id=stop disabled>停止后续</button><p id=status role=status></p><pre id=out></pre><script nonce="'+nonce+'">('+currentModelOwnerUI.toString()+')()</script>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie, Accept','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}
