import {confirmedBusPanel,boundedMotionReply} from './city2d-confirmed-bus.js';
import {apricotLines} from './city2d-apricot-lines.js';
export const isolatedMotionPath='/api/world/world63/isolated-motion-v1/motion';
export const isolatedMotionDomain='isolated-motion-v1';
export const isolatedContinuousWalkPath='/api/world/world63/isolated-motion-v1/continuous-walk';
const scopeId=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const isolatedScope=s=>s?.worldDomain===isolatedMotionDomain&&scopeId(s.pilotScope)?s.pilotScope:null;
const stateOk=s=>{
 if(s?.ok!==true||!['walking','waiting','riding','awaiting-exit'].includes(s.state))return false;
 if(s.state!=='awaiting-exit'&&(!Number.isFinite(s.x)||!Number.isFinite(s.y)))return false;
 if(['walking','waiting'].includes(s.state)&&(!Number.isSafeInteger(s.seq)||s.seq<0))return false;
 if(s.state==='walking')return true;
 if(!/^apricot-city-v2\/7\/\d{1,2}(?:\/back)?$/.test(s.route??'')||
    typeof s.from!=='string'||!s.from||typeof s.to!=='string'||!s.to||s.from===s.to)return false;
 return s.state==='waiting'||typeof s.leaseId==='string'&&!!s.leaseId&&typeof s.vehicleId==='string'&&!!s.vehicleId&&Number.isSafeInteger(s.cycle)&&s.cycle>=0
};
const privateRequest={method:'GET',credentials:'same-origin',mode:'same-origin',
 redirect:'error',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}};
const admission=(status,s)=>status===200&&stateOk(s)?'verified':status===409&&s?.code==='position-not-established'?'unplaced':null;
async function admitted(request,signal){
 try{
  const r=await request(isolatedMotionPath,{...privateRequest,signal});
  if(r.status!==200&&r.status!==409)return null;
  const s=await r.json();
  return !signal.aborted&&admission(r.status,s)?isolatedScope(s):null
 }catch{return null}
}

// The job cursor is the server's last committed single physical step, not a
// predicted character pose. Terminal jobs may be historical after other actions.
const walkDirections={west:'西',north:'北',south:'南',east:'东'};
const walkHeld=s=>['active','paused','awaiting-auth'].includes(s?.state);
const conflicts=(point,job)=>point.seq===job.seq&&(point.x!==job.x||point.y!==job.y);
const walkStates={active:'正在后台步行',paused:'已暂停','awaiting-auth':'需原会话确认后继续',
 completed:'已完成',stopped:'已停止',blocked:'遇阻结束',timeout:'已达时限',conflict:'状态冲突',
 'session-ended':'原会话已结束',unavailable:'服务暂不可用'};
const walkNat=v=>Number.isSafeInteger(v)&&v>=0;
function walkSnapshot(s){
 if(s?.ok!==true||!Object.hasOwn(walkStates,s.state)||!Object.hasOwn(walkDirections,s.direction)||
  typeof s.jobId!=='string'||!/^[A-Za-z0-9_-]{8,64}$/.test(s.jobId)||
  ![s.requested,s.completed,s.seq,s.x,s.y,s.waits].every(walkNat)||s.requested<1||s.requested>64||
  s.completed>s.requested||s.seq<s.completed||s.waits>6||s.state==='completed'&&s.completed!==s.requested||
  walkHeld(s)&&s.completed===s.requested)return null;
 const {state,jobId,direction,requested,completed,seq,x,y,waits}=s;
 return Object.freeze({state,jobId,direction,requested,completed,seq,x,y,waits})
}
function continuousWalkControls({element,container,identity,current,available,walking,request,schedule,cancel,
 repeated,onUpdate,onTerminal,revoke,makeNonce}){
 const info=element('p','连续步行：服务端逐步执行，每次最多64步，短任务在后台仍可完成。');
 const status=element('p');status.setAttribute('role','status');
 const direction=element('select');direction.setAttribute('aria-label','连续步行方向');
 for(const [value,label] of Object.entries(walkDirections)){const o=element('option',label);o.value=value;direction.append(o)}
 const steps=element('input');steps.type='number';steps.min='1';steps.max='64';steps.step='1';steps.value='4';
 steps.setAttribute('aria-label','连续步行步数（1至64）');
 const start=element('button','连续步行'),pause=element('button','暂停'),resume=element('button','继续'),
  stop=element('button','停止'),check=element('button','核对连续步行状态');
 for(const b of [start,pause,resume,stop,check])b.type='button';
 container.replaceChildren(info,direction,steps,start,pause,resume,stop,check,status);container.hidden=true;
 let enabled=false,shown=false,closed=false,known=false,job=null,flight=null,timer=null,failures=0,needsRead=true;
 const visible=()=>enabled&&shown&&!closed&&current()&&available();
 const clearTimer=()=>{if(timer!==null){cancel(timer);timer=null}};
 const nSteps=()=>/^(?:[1-9]|[1-5][0-9]|6[0-4])$/.test(String(steps.value))?Number(steps.value):null;
 const blocks=()=>walkHeld(job)||enabled&&(!known||!!flight);
 function controls(){
  const ready=visible()&&!flight&&known;
  start.disabled=!(ready&&!walkHeld(job)&&walking()&&nSteps()!==null);
  direction.disabled=steps.disabled=!ready||walkHeld(job);
  pause.disabled=!(ready&&job?.state==='active');
  resume.disabled=!(ready&&['paused','awaiting-auth'].includes(job?.state));
  stop.disabled=!(ready&&walkHeld(job));
  check.disabled=!visible()||!!flight;
  if(!shown)status.textContent='返回后重新核对，离开页面不会停止后端任务。';
  else if(flight)status.textContent='正在核对连续步行状态…';
  else if(!known)status.textContent='尚未确认连续步行状态，请核对；不会自动重复启动。';
  else if(!job)status.textContent='当前没有连续步行任务。';
  else status.textContent=walkStates[job.state]+' · '+walkDirections[job.direction]+' '+job.completed+'/'+job.requested+
    ' 步 · 最后确认脚点 '+job.x+', '+job.y+(job.waits?' · 等待 '+job.waits+' 次':'');
  onUpdate()
 }
 function next(){
  clearTimer();
  if(visible()&&((known&&job?.state==='active')||(!known&&walkHeld(job)&&failures<3)))timer=schedule(()=>{
   timer=null;if(visible())void send()
  },900)
 }
 function hide(){
  shown=false;known=false;needsRead=true;clearTimer();flight?.abort();flight=null;controls()
 }
 function close(){
  closed=true;hide();job=null;container.hidden=true
 }
 function sync(on){
  if(closed)return;
  if(!on){enabled=false;hide();container.hidden=true;return}
  enabled=true;container.hidden=false;
  if(!available()||!current())return;
  shown=true;
  if(needsRead&&!flight){needsRead=false;void send()}else controls()
 }
 const accept=(nextJob)=>{
  // Sequence belongs to the same life even across job IDs. Only close()
  // forgets this floor, never a transient failure, hide or lost capability.
  if(job&&(!nextJob||nextJob.seq<job.seq||conflicts(nextJob,job)))return false;
  if(job&&nextJob?.jobId===job.jobId&&(nextJob.completed<job.completed||
    nextJob.requested!==job.requested||nextJob.direction!==job.direction||
    nextJob.seq-job.seq!==nextJob.completed-job.completed))return false;
  if(job&&nextJob?.jobId===job.jobId&&!walkHeld(job)&&
   (nextJob.state!==job.state||nextJob.seq!==job.seq))return false;
  const old=job;
  job=nextJob;known=true;failures=0;
  if(job&&!walkHeld(job)&&(!old||walkHeld(old)||old.jobId!==job.jobId||old.seq!==job.seq))onTerminal(job);
  return true
 };
 async function send(intent=null){
  if(!visible()||flight)return false;
  clearTimer();const pending=flight=new AbortController();known=false;controls();
  let accepted=false;
  const valid=()=>visible()&&!pending.signal.aborted&&flight===pending;
  const read=body=>boundedMotionReply(pending.signal,async signal=>{
   const r=await request(isolatedContinuousWalkPath,{...privateRequest,signal,
    headers:{...privateRequest.headers,'X-Xile-Pilot-Scope':identity,...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   if(signal.aborted||!valid())return false;
   if(r.status===401||r.status===403){revoke();return false}
   let data;try{data=await r.json()}catch{return false}
   if(signal.aborted||!valid())return false;
   if(r.status===200){
    if(isolatedScope(data)!==identity){revoke();return false}
    const nextJob=walkSnapshot(data);if(!nextJob)return false;
    if(body?.jobId&&body.jobId!==nextJob.jobId)return false;
    if(body?.op==='walkStart'&&(nextJob.direction!==body.direction||nextJob.requested!==body.steps))return false;
    return accept(nextJob)
   }
   // The protected gateway deliberately omits scope on this exact GET 404.
   // Other 404/409/503 replies do not establish a job or a location.
   if(!body&&r.status===404&&data?.ok===false&&data.code==='walk-job-unavailable'){
    if(data.pilotScope!==undefined||data.worldDomain!==undefined){if(isolatedScope(data)!==identity){revoke();return false}}
    return accept(null)
   }
   return false
  });
  try{accepted=await read(intent)}catch{}
  // A failed or uncertain mutation is never retried. A scoped GET alone can
  // determine whether it succeeded, without another start/stop/pause/resume.
  if(!accepted&&intent&&valid()){try{await read(null)}catch{}}
  if(!valid())return false;
  flight=null;if(!known)failures++;controls();next();return accepted
 }
 function action(e,op){
  if(repeated(e)||!visible()||flight||!known)return false;
  if(op==='walkStart'){
   if(start.disabled||!Object.hasOwn(walkDirections,direction.value)||nSteps()===null)return false;
   const nonce=makeNonce();if(typeof nonce!=='string'||!/^[A-Za-z0-9_-]{8,64}$/.test(nonce))return false;
   return send({op,request:nonce,direction:direction.value,steps:nSteps()})
  }
  const button={walkPause:pause,walkResume:resume,walkStop:stop}[op];
  return button&&!button.disabled&&job?send({op,jobId:job.jobId}):false
 }
 start.onclick=e=>action(e,'walkStart');pause.onclick=e=>action(e,'walkPause');
 resume.onclick=e=>action(e,'walkResume');stop.onclick=e=>action(e,'walkStop');
 check.onclick=e=>!repeated(e)&&send();
 steps.oninput=controls;direction.onchange=controls;
 return {sync,hide,close,blocks,controls,foreground:()=>sync(enabled),job:()=>job}
}

// The ordinary map's coordinates, identity, world-state uploads, equipment
// and storage never enter this interface. The map's current scope is used
// only to close a view on account changes, never to authorize the pilot.
export function installPrivateMotionUI({host,scope,canEnter,paint,request=fetch,
 schedule=setTimeout,cancel=clearTimeout,onExit=()=>{},makeNonce=()=>crypto.randomUUID()}){
 const doc=host.ownerDocument;
 const element=(tag,caption)=>{const e=doc.createElement(tag);if(caption)e.textContent=caption;return e};
 const entry=element('button','隔离世界 · 运行试点');entry.type='button';entry.hidden=true;host.append(entry);
 const dialog=element('dialog');dialog.setAttribute('aria-label','独立隔离世界试点');
 dialog.style.cssText='width:min(94vw,640px);max-height:92dvh;overflow:auto;padding:12px;box-sizing:border-box';
 const title=element('h2','独立隔离世界 · 杏花北苑 7 路');
 const note=element('p','此试点使用独立账号、角色和世界存档，绝不把位置、物品或行程写回普通地图。离开后普通地图保留原位置；隔离世界的原座由服务端保存。');
 const canvas=element('canvas');canvas.width=480;canvas.height=320;canvas.style.cssText='width:100%;height:auto;display:block;background:#dfeddc';
 canvas.setAttribute('aria-label','隔离世界服务器确认的脚点或车辆位置');
 const position=element('output');position.setAttribute('aria-live','polite');
 const motion=element('div'),picker=element('select'),wait=element('button','在此站候车'),panel=element('section');
 picker.setAttribute('aria-label','选择隔离世界真实线路方向和相邻站');
 for(const run of apricotLines[6].runs){
  for(const [key,stations] of [[run.key,run.stops],[run.reverseKey,[...run.stops].reverse()]]){
   const o=element('option',stations.map(s=>s.name).join(' → '));o.value=key;picker.append(o)
  }
 }
 const directions=[];
 for(const [direction,label] of [['west','西 ←'],['north','北 ↑'],['south','南 ↓'],['east','东 →']]){
  const b=element('button',label);b.type='button';directions.push([direction,b]);motion.append(b)
 }
 motion.append(picker,wait);wait.type='button';
 const continuousPanel=element('section');continuousPanel.hidden=true;motion.append(continuousPanel);
 const close=element('button','离开隔离世界（保留原座，返回普通地图）');close.type='button';
 dialog.append(title,note,canvas,position,motion,panel,close);doc.body.append(dialog);
 let checkedScope,admissionScope=null,probe=null,session=null,replyState=null,busyToken=null,timer=null,asleep=false;
 const clearTimer=()=>{if(timer!==null){cancel(timer);timer=null}};
 function controls(){
  const foot=!busyToken&&!session?.continuous?.blocks()&&!needsReconcile()&&replyState?.pilotCapabilities?.walk!==false&&['walking','waiting'].includes(replyState?.state)&&dialog.open&&!doc.hidden&&!asleep;
  for(const [,b] of directions)b.disabled=!foot;
  picker.disabled=wait.disabled=!foot||replyState?.state!=='walking'||replyState?.pilotCapabilities?.wait===false;
  picker.hidden=wait.hidden=replyState?.pilotCapabilities?.wait===false
 }
 function needsReconcile(){
  const job=session?.continuous?.job();
  // A successful HTTP response can still be older than the terminal job.
  return !!job&&(!replyState||['walking','waiting'].includes(replyState.state)&&
   (conflicts(replyState,job)||!walkHeld(job)&&replyState.seq<job.seq))
 }
 function draw(s){
  const job=session?.continuous?.job();
  if(dialog.open&&!doc.hidden&&!asleep&&s?.state==='walking'&&walkHeld(job)&&job.seq>s.seq){
   s={...s,x:job.x,y:job.y,seq:job.seq};
  }
  const stale=needsReconcile();
  if(!dialog.open||doc.hidden||asleep||stale)s=null;
  const confirmed=s&&Number.isFinite(s.x)&&Number.isFinite(s.y);
  canvas.dataset.state=s?.state??'unconfirmed';
  if(confirmed){
   canvas.dataset.x=String(s.x);canvas.dataset.y=String(s.y);paint(canvas,s);
   position.textContent=(s.state==='riding'?'隔离世界确认车辆位置：':'隔离世界确认脚点：')+s.x+', '+s.y;
  }else{
   delete canvas.dataset.x;delete canvas.dataset.y;paint(canvas,null);
   position.textContent=stale?'位置尚未同步，请核对最新状态。':s?.state==='awaiting-exit'?'到站位置尚未安全确认，点击核对尝试下车。':'隔离世界当前无已核实位置。'
  }
 }
 function render(s){
  replyState=s;clearTimer();
  if(s?.clockDomain==='isolated-independent-d1-wall-v1'){
   const caps=s.pilotCapabilities;
   const active=[caps?.walk?'步行':null,caps?.continuousWalk?'连续步行':null,caps?.wait?'候车':null,caps?.board?'上车':null,caps?.advance?'随车及到站':null,caps?.lake?'湖区':null].filter(Boolean);
   title.textContent='独立隔离世界 · '+active.join(' / ');
   note.textContent='此试点使用独立角色、存档和独立运行时钟，当前已启用：'+active.join('、')+'。未启用的玩法不会修改普通地图或玩家数据。';
   close.textContent='离开隔离世界（保留当前状态，返回普通地图）';
  }else if(s){
   title.textContent='独立隔离世界 · 杏花北苑 7 路';
   note.textContent='此试点使用独立账号、角色和世界存档，绝不把位置、物品或行程写回普通地图。离开后普通地图保留原位置；隔离世界的原座由服务端保存。';
   close.textContent='离开隔离世界（保留原座，返回普通地图）';
  }
  // Re-entry and a failed motion read must clear stale job controls.
  if(!asleep&&!doc.hidden)session?.continuous?.sync(s?.state==='walking'&&s.pilotCapabilities?.continuousWalk===true);
  draw(s);controls();
  const captured=session;
  if(dialog.open&&!doc.hidden&&!asleep&&s?.state==='riding')timer=schedule(()=>{
   timer=null;if(session===captured&&dialog.open&&!doc.hidden&&!asleep)void captured.client?.read()
  },900)
 }
 async function run(action){
  const captured=session;
  if(busyToken||captured?.continuous?.blocks()||needsReconcile()||!captured?.client||!dialog.open||doc.hidden||asleep)return false;
  const token={};busyToken=token;controls();captured.continuous?.controls();
  try{return await action(captured.client)}finally{if(busyToken===token){busyToken=null;controls();captured.continuous?.controls()}}
 }
 const repeated=e=>e?.repeat===true||Number.isFinite(e?.detail)&&e.detail>1;
 for(const [direction,b] of directions)b.onclick=e=>!repeated(e)&&run(c=>c.step(direction));
 wait.onclick=e=>!repeated(e)&&run(c=>c.wait(picker.value));
 function exit(){
  if(!session&&!dialog.open)return;
  const old=session;session=null;busyToken=null;clearTimer();old?.continuous?.close();old?.client?.close();
  if(dialog.open)dialog.close();render(null);onExit()
 }
 function revoke(captured){
  if(session!==captured)return;
  admissionScope=null;entry.hidden=true;exit()
 }
 close.onclick=exit;dialog.addEventListener('close',exit);
 function refresh(force=false){
  const current=scope();
  if(session&&(!scopeId(current)||session.ordinaryScope!==current))exit();
  if(session||!force&&checkedScope===current||doc.hidden||asleep)return;
  probe?.abort();checkedScope=current;admissionScope=null;entry.hidden=true;
  if(!scopeId(current))return;
  const attempt=new AbortController();probe=attempt;
  void boundedMotionReply(attempt.signal,signal=>admitted(request,signal)).catch(()=>null).then(id=>{
   if(probe===attempt&&!attempt.signal.aborted&&!doc.hidden&&!asleep&&scope()===current){
    admissionScope=id;entry.hidden=!id
   }
  })
 }
 function hide(){
  if(asleep)return;asleep=true;probe?.abort();clearTimer();busyToken=null;
  if(session&&dialog.open){session.continuous?.hide();session.client?.suspend();render(null)}
  else{exit();admissionScope=null;entry.hidden=true;checkedScope=undefined}
 }
 function show(){
  if(doc.hidden||!asleep)return;
  asleep=false;
  if(session){
   if(session.ordinaryScope!==scope())exit();
   else{const captured=session;void Promise.resolve(captured.client?.resume()).then(()=>{
    if(session===captured)captured.continuous?.foreground()
   })}
  }else refresh()
 }
 doc.addEventListener('visibilitychange',()=>doc.hidden?hide():show());
 doc.defaultView?.addEventListener('pagehide',hide);
 doc.defaultView?.addEventListener('pageshow',show);
 entry.onclick=async()=>{
  const expected=scope(),identity=admissionScope;
  if(entry.hidden||!scopeId(expected)||!scopeId(identity)||!canEnter()||session||dialog.open||doc.hidden||asleep)return false;
  const captured={ordinaryScope:expected,identity,client:null};session=captured;
  let first=null;
  const observedRequest=async(url,opts)=>{
   // The independent cookie alone authorizes. This opaque expected identity
   // precondition prevents a late click from mutating a different pilot life
   // before the browser can reject its response. It grants no authority.
   const r=await request(url,{...opts,headers:{...opts.headers,'X-Xile-Pilot-Scope':identity}});
   if(opts.signal?.aborted||session!==captured)return new Response(null,{status:409});
   if([401,403,404].includes(r.status)){revoke(captured);return r}
   if(r.status===200||r.status===409){
    let data;try{data=await r.clone().json()}catch{}
    if(opts.signal?.aborted||session!==captured)return new Response(null,{status:409});
    // A known gateway conflict may deliberately be untagged. Never use
    // its body as authority. Let the client obtain a fresh authenticated
    // GET; only that signed current scope can keep the view open.
    if(r.status===409&&opts.method==='POST'&&!data?.pilotScope)return new Response(null,{status:409});
    if(isolatedScope(data)!==identity){revoke(captured);return new Response(null,{status:403})}
    if(first===null)first=admission(r.status,data)||false
   }else if(first===null)first=false;
   return r
  };
  captured.continuous=continuousWalkControls({element,container:continuousPanel,identity,
   current:()=>session===captured&&scope()===expected,
   available:()=>dialog.open&&!doc.hidden&&!asleep,walking:()=>!busyToken&&!needsReconcile()&&replyState?.state==='walking',
   request,schedule,cancel,repeated,makeNonce,revoke:()=>revoke(captured),
   onUpdate:()=>{if(session===captured){controls();draw(replyState)}},
   onTerminal:()=>{
    if(session===captured&&needsReconcile())void captured.client?.read()
   }});
  captured.client=confirmedBusPanel({endpoint:isolatedMotionPath,freePilot:true,recheckConflict:true,
   scope:()=>session===captured&&scope()===expected?identity:null,container:panel,
   validateFoot:point=>{
    const job=captured.continuous.job();
    return !job||!conflicts(point,job)&&(point.seq>=job.seq||walkHeld(job)&&point.state==='walking')
   },
   onPosition:s=>{if(session===captured)render(s)},request:observedRequest});
  await captured.client.read();
  if(session!==captured)return false;
  if(!first||first==='verified'&&!replyState||doc.hidden||asleep||scope()!==expected||!canEnter()){
   if(!first||first==='verified'&&!replyState)revoke(captured);else exit();return false
  }
  dialog.showModal();render(replyState);return true
 };
 return {refresh,active:()=>dialog.open,close:exit}
}
