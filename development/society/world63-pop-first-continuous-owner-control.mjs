// Owner-only transport for the expressly approved first continuous #1021 job.
// No public actor, requester-supplied scope, approval generator, or cron.
// The existing queue's original immutable owner/SQL guards remain mandatory.
export const firstContinuousOwnerFeed='formal-national-pop-continuous-activity-owner-v1';
const host='https://xn--fjqs1p.shop',path='/api/world/world63/society';
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const guardKeys=['verified','verifiedFormalDatabase','scopeDigest','jobId','formalDatabaseHash','migrationApprovalReceipt','activityApprovalReceipt','issuedRealMs','expiresRealMs'];
const oldWriters=['WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_COMPACT_ISOLATED_PILOT_SCOPE','WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'];
const N=(v,min=0)=>Number.isSafeInteger(v)&&v>=min,H=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const strict=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const pinOK=(s,p)=>s&&Object.isFrozen(p)&&strict(p,guardKeys)&&p.verified===true&&p.verifiedFormalDatabase===true&&same(s,p,guardKeys.slice(2));
const fields=['activityApprovalId','initializationApprovalId','approvalReceipt','policyId',...pins,'originDistrict','firstOrdinal','lastOrdinal','startWorldMs','endWorldMs','issuedRealMs','expiresRealMs','approvalHash'];
const names=['activity_approval_id','initialization_approval_id','approval_receipt','policy_id','epoch_id','epoch_at','manifest_id','source_identity_root','allocation_hash','base_range_plan_hash','append_tranche_id','origin_district','first_ordinal','last_ordinal','start_world_ms','end_world_ms','issued_real_ms','expires_real_ms','approval_hash'];
const findApproval='SELECT '+names.map((n,i)=>n+' '+fields[i]).join(',')+' FROM world63_pop_activity_approval_v1 WHERE activity_approval_id=? AND origin_district=? AND first_ordinal=?';
const insertApproval='INSERT INTO world63_pop_activity_approval_v1('+names.join(',')+') SELECT '+names.map(()=>'?').join(',')+' WHERE NOT EXISTS(SELECT 1 FROM world63_pop_activity_approval_v1 WHERE activity_approval_id=? AND origin_district=? AND first_ordinal=?)';
const flags={simulationOnly:true,formalPresence:false,rightsAuthority:false,actualAttendanceAdded:0,actualEmploymentAdded:0,actualResidentsAdded:0,actualPurchasesAdded:0,actualAssetWrites:0,worldClockWrites:0};
const fail=(code,more={})=>({ok:false,code,...flags,...more});
const res=(status,v)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Accept, Cookie'}});
const safe=(v)=>Object.fromEntries(Object.entries(v??{}).filter(([k])=>['ok','code','registered','slots','people','n','ready','unresolved','complete','oldest','newest','nextDueWorldMs','confirmedThroughOnly','claimed','confirmedDurableTicks','confirmedNewTicks','activePeopleAtCommittedTicks','minThroughWorldMs','maxThroughWorldMs','hourBudgetUsed','hourBudgetMax','requeued'].includes(k)));
const checkScope=(env,s,raw,now,p)=>env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE===raw&&now>=s.issuedRealMs&&now<s.expiresRealMs&&pinOK(s,p)&&!oldWriters.some(k=>!!env[k]);
function readyClock(c,s){return c?.ok===true&&c.source==='formal-committed-processed-clock-v1'&&c.readyForActualActivities===true&&c.paused===false&&same(c,s,['epochId','epochAt'])&&N(c.worldVersion,1)&&N(c.processedWorldMs,s.endWorldMs)&&N(c.authoritativeWorldMs,c.processedWorldMs)&&N(c.clockRevision)&&c.lagMs===c.authoritativeWorldMs-c.processedWorldMs&&c.lagMs<=300000&&c.maxActualEventWorldMs===c.processedWorldMs&&c.tick===Math.floor(c.processedWorldMs/14400000)}
function readOperation(request){return (async()=>{const reader=request.body?.getReader();if(!reader)return null;const parts=[];let count=0;for(;;){const r=await reader.read();if(r.done)break;count+=r.value.length;if(count>64){await reader.cancel();return null}parts.push(r.value)}const b=new Uint8Array(count);let p=0;for(const r of parts){b.set(r,p);p+=r.length}const q=JSON.parse(new TextDecoder().decode(b));return strict(q,['op'])&&['register','next-wave'].includes(q.op)?q.op:null})()}
export function createFirstContinuousActivityOwnerHandler({authorize,deploymentApproval,parseScope,queue,queueAuthority,readPreflight,preflightAuthority,readApprovedInitializationJob,readProcessedClock,activityApprovalHash,now=Date.now,maxFirstPartitions=3}={}){
 const busy=new Set();
 return async function handle(request,env){
  const url=new URL(request.url);
  if(url.origin!==host||url.pathname!==path||url.searchParams.get('feed')!==firstContinuousOwnerFeed||url.searchParams.getAll('feed').length!==1||[...url.searchParams.keys()].some(k=>k!=='feed'))return res(404,fail('not-found'));
  if(!env?.XILE_DB?.batch||env.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||typeof env.XILE_OWNER_UID!=='string'||!env.XILE_OWNER_UID||oldWriters.some(k=>!!env[k])||typeof authorize!=='function'||typeof parseScope!=='function'||!queue?.register||!queue?.status||!queue?.runDue||typeof readPreflight!=='function'||typeof readApprovedInitializationJob!=='function'||typeof readProcessedClock!=='function'||typeof activityApprovalHash!=='function'||!N(maxFirstPartitions,1)||maxFirstPartitions>24)return res(404,fail('unavailable'));
  const raw=env.WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE,s=await parseScope(raw,now());
  if(!pinOK(s,deploymentApproval)||!Array.isArray(s.entries)||s.entries.length>maxFirstPartitions||s.approvedCount>512*maxFirstPartitions)return res(404,fail('unavailable'));
  let uid;try{uid=await authorize(request,env)}catch{}
  if(uid!==env.XILE_OWNER_UID)return res(403,fail('owner-required'));
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')return res(400,fail('same-origin-required'));
  let op='status';
  if(request.method==='POST'){
   if(request.headers.get('Origin')!==host||request.headers.get('X-Xile-Map-Mode')!=='national-63')return res(400,fail('same-origin-required'));
   try{op=await readOperation(request)}catch{return res(400,fail('request-invalid'))}
   if(!op)return res(400,fail('request-invalid'));
  }else if(request.method!=='GET')return res(405,fail('method-invalid'));
  if(!checkScope(env,s,raw,now(),deploymentApproval))return res(409,fail('scope-changed'));
  if(op==='status'){
   const status=await queue.status(env,queueAuthority);
   if(!status?.ok)return res(409,fail(status?.code??'status-unavailable'));
   if((request.headers.get('Accept')||'').split(',').some(x=>x.trim().split(';')[0]==='text/html'))return ownerPage();
   return res(200,{...safe(status),...flags,approvedCount:s.approvedCount,approvedSlots:s.entries.length,startWorldMs:s.startWorldMs,endWorldMs:s.endWorldMs});
  }
  if(busy.has(s.jobId))return res(409,fail('wave-in-flight',{noResubmit:true}));
  busy.add(s.jobId);
  try{
   if(op==='next-wave'){
    const result=await queue.runDue(env,queueAuthority);
    return res(result?.ok?200:409,{...safe(result),...flags,noResubmit:result?.ok!==true||result?.confirmedNewTicks===null});
   }
   const old=await queue.status(env,queueAuthority);
   if(!old?.ok)return res(409,fail(old?.code??'status-unavailable',{noResubmit:true}));
   if(old.registered===true)return res(200,{...safe(old),...flags,code:'queue-registration-existing',noResubmit:false});
   const clock=await readProcessedClock(env);
   if(!readyClock(clock,s))return res(409,fail('current-committed-clock-not-ready',{noResubmit:true}));
   // Only exact original frozen predecessor and current owner-confirmed
   // canonical input. Do not allow a caller to add other partitions.
   const preview=await readPreflight(env,{originDistrict:s.originDistrict,afterOrdinal:s.entries[0].firstOrdinal-1,limit:s.entries.length},preflightAuthority);
   if(!preview?.ok||!same(preview,s,[...pins,'originDistrict','initializationApprovalId','priorActivityApprovalId','startWorldMs'])||preview.approvedCount!==s.approvedCount||preview.worldVersion!==clock.worldVersion||preview.processedWorldMs!==clock.processedWorldMs||s.endWorldMs>preview.processedWorldMs||JSON.stringify(preview.entries)!==JSON.stringify(s.entries)||preview.requiresFreshApproval!==true||preview.authorizesQueueRegistration!==false)return res(409,fail('first-predecessor-preview-mismatch',{noResubmit:true}));
   const init=await readApprovedInitializationJob(env,{jobId:s.initializationJobId,initializationApprovalId:s.initializationApprovalId,formalDatabaseHash:s.formalDatabaseHash,...Object.fromEntries(pins.map(k=>[k,s[k]]))});
   if(init?.verified!==true||init.approvedCount!==600000||!same(init,s,['initializationApprovalId','sourcePlanDigest',...pins])||init.jobId!==s.initializationJobId||!Array.isArray(init.slotProofs))return res(409,fail('initializer-proof-unavailable',{noResubmit:true}));
   const original=new Map(init.slotProofs.map(x=>[x.receiptId,x]));
   if(original.size!==1322||s.entries.some(e=>{const x=original.get(e.receiptId);return !x||x.originDistrict!==s.originDistrict||!same(e,x,['receiptId','approvalHash','firstOrdinal','lastOrdinal'])}))return res(409,fail('initializer-slot-mismatch',{noResubmit:true}));
   const later=await readProcessedClock(env);
   if(!checkScope(env,s,raw,now(),deploymentApproval)||!readyClock(later,s)||!same(clock,later,['epochId','epochAt','worldVersion','processedWorldMs','clockRevision']))return res(409,fail('scope-or-clock-changed-before-approval',{noResubmit:true}));
   // Approval row only for an independently verified immutable deployment
   // pin, exact preview and original owner. Historical pin alone cannot
   // seed a new approval. Uses original approval hash and table columns.
   const a={activityApprovalId:s.jobId,initializationApprovalId:s.initializationApprovalId,approvalReceipt:s.activityApprovalReceipt,policyId:'formal-population-daily-activity-v1',...Object.fromEntries(pins.map(k=>[k,s[k]])),originDistrict:s.originDistrict,firstOrdinal:s.entries[0].firstOrdinal,lastOrdinal:s.entries.at(-1).lastOrdinal,startWorldMs:s.startWorldMs,endWorldMs:s.endWorldMs,issuedRealMs:s.issuedRealMs,expiresRealMs:s.expiresRealMs};
   a.approvalHash=await activityApprovalHash(a);
   if(!H(a.approvalHash)||!checkScope(env,s,raw,now(),deploymentApproval))return res(409,fail('scope-changed-before-approval',{noResubmit:true}));
   const k=[a.activityApprovalId,a.originDistrict,a.firstOrdinal],db=env.XILE_DB;
   let rows=await db.prepare(findApproval).bind(...k).all();
   if(rows?.success!==true||!Array.isArray(rows.results)||rows.results.length>1||rows.results.length===1&&!same(rows.results[0],a,fields))return res(409,fail('activity-approval-conflict',{noResubmit:true}));
   if(!rows.results.length){
    // Never reissue a write after unknown response. One exact readback
    // confirms original row, otherwise stop for explicit owner inspection.
    try{await db.batch([db.prepare(insertApproval).bind(...fields.map(k=>a[k]),...k)])}catch{}
    rows=await db.prepare(findApproval).bind(...k).all();
   }
   if(rows?.success!==true||rows.results?.length!==1||!same(rows.results[0],a,fields)||!checkScope(env,s,raw,now(),deploymentApproval))return res(409,fail('activity-approval-write-unconfirmed',{noResubmit:true}));
   const result=await queue.register(env,queueAuthority);
   return res(result?.ok?200:409,{...safe(result),...flags,noResubmit:result?.ok!==true});
  }catch{return res(409,fail('owner-operation-unconfirmed',{noResubmit:true}))}finally{busy.delete(s.jobId)}
 };
}
function installPage(){
 const el=k=>document.getElementById(k),status=el('status'),out=el('output'),reg=el('register'),next=el('wave'),more=el('more'),stop=el('stop'),refresh=el('refresh');
 let busy=false,registered=false,stopping=false,blocked=false;
 const update=()=>{reg.disabled=busy||registered||blocked;next.disabled=more.disabled=busy||!registered||blocked;stop.disabled=!busy;refresh.disabled=busy};
 async function call(op=null){const r=await fetch(location.pathname+location.search,{method:op?'POST':'GET',cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json',...(op?{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'}:{})},...(op?{body:JSON.stringify({op})}:{})});const v=await r.json();out.textContent=JSON.stringify(v,null,2);if(!r.ok||!v.ok||v.noResubmit)throw Error(v.code??'核验失败');return v}
 async function only(op){if(busy)return;busy=true;blocked=false;update();try{const v=await call(op);if(!op)registered=v.registered===true;else if(op==='register')registered=true;status.textContent=v.code}catch(e){blocked=true;status.textContent='已停止，先核查，不自动重试：'+e.message}finally{busy=false;update()}}
 async function waves(continueRun){if(busy||blocked||!registered)return;busy=true;stopping=false;update();try{do{const v=await call('next-wave');if(!Number.isInteger(v.confirmedNewTicks)||v.confirmedNewTicks<=0){status.textContent='无新增持久回执，已停止。';blocked=true;break}status.textContent='已确认新回执 '+v.confirmedNewTicks+'。';if(!continueRun||stopping)break;await new Promise(r=>setTimeout(r,100))}while(!stopping)}catch(e){blocked=true;status.textContent='已停止，先核查，不自动重试：'+e.message}finally{busy=false;update()}}
 refresh.onclick=()=>only(null);reg.onclick=()=>only('register');next.onclick=()=>waves(false);more.onclick=()=>waves(true);stop.onclick=()=>{stopping=true;status.textContent='停止下一波，等待在途结果。';stop.disabled=true};update();only(null);
}
function ownerPage(){const nonce=crypto.randomUUID(),script='('+installPage.toString()+')();';return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>持续NPC活动首批</title><h1>持续NPC活动首批</h1><p>仅已批准模型活动；不等于实际到场、任职或消费。无新增持久回执即停止。</p><p id="status" role="status">待核验</p><button id="refresh">核查</button> <button id="register" disabled>登记批准的队列</button> <button id="wave" disabled>执行一次</button> <button id="more" disabled>连续执行已确认批次</button> <button id="stop" disabled>停止后续</button><pre id="output" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><script nonce="'+nonce+'">'+script+'</script>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'Accept, Cookie','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}})}
