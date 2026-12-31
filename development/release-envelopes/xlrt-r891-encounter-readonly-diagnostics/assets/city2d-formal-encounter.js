// Opt-in, protected official-world motion interaction control. The ordinary
// map never supplies coordinates or target CIDs to the server. All displayed
// positions come from the authoritative owner receipt; only tested role sees it.
const createObservedClient=(()=>{
// XL-RT-01. Frames contain no actor ID, destination, raw position or client time.
const VERSION=1,PATH='/api/world/world63/realtime',MAX_UP=1024,MAX_DOWN=524288;
const LEASE_MS=12000,HELLO_MS=3000,PING_MS=2500;
const ascii=/^[a-zA-Z0-9_.-]{1,88}$/;
const label=x=>typeof x==='string'&&ascii.test(x);
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>natural(x)&&x>0;
const unit=x=>Number.isFinite(x)&&x>=-1&&x<=1;
const validRoom=r=>typeof r==='string'&&/^(street|[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6]))$/.test(r);
const encoder=new TextEncoder();
function decode(data,max=MAX_UP){
 if(typeof data!=='string'||data.length>max||encoder.encode(data).length>max)throw Error('size');
 let o;
 try{o=JSON.parse(data)}catch{throw Error('format')}
 if(!o||Array.isArray(o)||typeof o!=='object')throw Error('format');
 return o;
}
const exact=(q,fields)=>Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k));
const hello=['type','version','last'],control=['type','generation','last','nonce'];
const common=['type','generation','last','seq'],walk=[...common,'dx','dy','run'],drive=[...common,'throttle','steer','brake'];
function parseFrame(data,extension){
 const q=decode(data);
 if(!natural(q.last))throw Error('format');
 if(q.type==='hello'||q.type==='resume'){
  if(!exact(q,hello)||q.version!==VERSION||q.type==='hello'&&q.last!==0)throw Error('version');
 }else{
  if(!label(q.generation))throw Error('format');
  switch(q.type){
   case 'input':
    if(!positive(q.seq)||!(exact(q,walk)&&unit(q.dx)&&unit(q.dy)&&typeof q.run==='boolean'||
      exact(q,drive)&&unit(q.throttle)&&unit(q.steer)&&typeof q.brake==='boolean'))throw Error('format');
    break;
   case 'resync':case 'ping':case 'pong':
    if(!exact(q,control)||!natural(q.nonce))throw Error('format');
    break;
   default:if(!extension?.(q))throw Error('format');
  }
 }
 return q;
}
// A token bucket per caller and per owning region. Backwards time cannot refill it.
class Budget{
 constructor(now,rate,burst=rate){
  this.at=now;this.rate=rate;this.burst=burst;this.tokens=burst;
 }
 take(now,cost=1){
  if(now>this.at){
   this.tokens=Math.min(this.burst,this.tokens+(now-this.at)*this.rate/1000);
   this.at=now;
  }
  if(this.tokens<cost)return false;
  this.tokens-=cost;return true;
 }
}
const generation=()=>crypto.randomUUID();

// Optional XL-RT-01 proof-only observation side channel. Existing navigation,
// business commands, ordinary HTTP peer frames and renderer remain authoritative.
const observedPath='/api/world/world63/realtime/observed';
const check=p=>p&&label(p.alias)&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&p.vehicle===false&&natural(p.seq)&&['player','npc'].includes(p.kind)&&Object.keys(p).length===6;
function createObservedClient({fetcher=fetch,now=()=>performance.now(),scope,eligible,onShadow=()=>{},onClear=()=>{},timer=(f,n)=>setTimeout(f,n),cancel=id=>clearTimeout(id),interval=300}={}){
 if([fetcher,now,scope,eligible,onShadow,onClear,timer,cancel].some(f=>typeof f!=='function'))throw Error('scope required');
 let running=false,run=0,current=null,active=null,timeout=null,frame=null,views=new Map(),until=0,backoff=0;
 const drop=reason=>{frame=null;views.clear();until=0;onClear(reason)};
 const invalidate=reason=>{run++;active?.abort();active=null;drop(reason)};
 const enter=()=>{const k=scope();if(k!==current){current=k;invalidate('scope')};return eligible()===true&&typeof k==='string'&&k.length>0};
 function schedule(ms){if(timeout!==null)cancel(timeout);if(running)timeout=timer(tick,ms)}
 function stop(reason='disabled'){running=false;if(timeout!==null)cancel(timeout);timeout=null;invalidate(reason)}
 function isCurrent(){if(!enter()||!frame||now()>=until){if(frame)drop('expired');return false}return true}
 function snapshot(){return isCurrent()?{source:'formal-positive-only',complete:false,displayAuthority:false,scope:current,views:[...views.values()],self:frame.self,number:frame.number}:null}
 function merge(q,prior,t0,t1){
  if(q.source!=='formal-positive-only'||q.complete!==false||q.displayAuthority!==false||q.version!==VERSION||!label(q.generation)||!label(q.epoch)||!positive(q.number)||!natural(q.base)||q.ack!==0||!safeTime(q.at)||!safeTime(q.until)||q.until<=q.at||q.until-q.at>500||!check(q.self)||!Array.isArray(q.up)||!Array.isArray(q.remove)||q.up.length>24||q.remove.length>24)return false;
  const full=q.type==='full';
  if(full?(q.base!==0||q.number!==1||q.remove.length):(q.type!=='delta'||!prior||q.generation!==prior.generation||q.epoch!==prior.epoch||q.base!==prior.number||q.number!==prior.number+1||q.at<prior.at||q.self.alias!==prior.self.alias||q.self.seq<prior.self.seq))return false;
  const next=full?new Map():new Map(views),seen=new Set();
  for(const a of q.remove){if(!label(a)||seen.has(a)||!next.delete(a))return false;seen.add(a)}
  for(const u of q.up){const before=next.get(u?.alias);if(!check(u)||seen.has(u.alias)||u.alias===q.self.alias||before&&(u.kind!==before.kind||u.seq<before.seq||(u.seq===before.seq&&(u.x!==before.x||u.y!==before.y))))return false;seen.add(u.alias);next.set(u.alias,u)}
  if(next.size>24)return false;
  const budget=q.until-q.at-(t1-t0);if(budget<=0)return false;
  views=next;frame=q;until=t1+budget;onShadow(snapshot());return true
 }
 function safeTime(v){return Number.isSafeInteger(v)&&v>=0}
 async function tick(){
  timeout=null;
  if(!running)return;
  if(!enter()){drop('access');schedule(interval);return}
  if(active)return;
  const prior=isCurrent()?frame:null,index=run,controller=new AbortController();active=controller;
  const t0=now();
  try{
   const r=await fetcher(observedPath,{method:'POST',credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:VERSION,generation:prior?.generation??null,last:prior?.number??0}),signal:controller.signal});
   if(index!==run||!running||!enter())return;
   if(r.status===403){stop('owner-refused');return}if(r.status===409){drop('owner-changed');backoff=Math.min(4,backoff+1);return}
   if(!r.ok)throw Error('transport');
   const text=await r.text();if(index!==run||!running||!enter())return;
   const t1=now();if(!merge(decode(text,MAX_DOWN),prior,t0,t1)){drop('frame-order');backoff=Math.min(4,backoff+1);return}
   backoff=0;
  }catch{if(index===run){drop('offline');backoff=Math.min(4,backoff+1)}}
  finally{if(active===controller){active=null;schedule(interval*2**backoff)}}
 }
 function start(){if(running)return false;running=true;current=null;schedule(0);return true}
 return {start,stop,tick,snapshot,scopeChanged(){if(running){enter();schedule(0)}}}
}

return createObservedClient;
})();
const endpoint='/api/world/world63/society/formal-encounter';
const requestOptions={credentials:'same-origin',mode:'same-origin',redirect:'manual',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}};
const labels={north:'北 ↑',south:'南 ↓',west:'西 ←',east:'东 →'};
const S=x=>typeof x==='string'&&x.length>0,point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
export function installFormalEncounterUI({host,scope,canEnter,paint,request=globalThis.fetch.bind(globalThis)}){
 const doc=host.ownerDocument,absoluteEndpoint=new URL(endpoint,doc.location.origin),el=(tag,t)=>{const e=doc.createElement(tag);if(t)e.textContent=t;return e};
 const entry=el('button','正式登记居民互动');entry.type='button';entry.hidden=true;const diagnostic=el('output');diagnostic.hidden=true;diagnostic.setAttribute('aria-label','正式互动最近中断状态');diagnostic.setAttribute('aria-live','polite');diagnostic.style.cssText='display:block;max-width:24em;white-space:normal;overflow-wrap:anywhere;';const diagnosticRetry=el('button','只读重新核对互动状态');diagnosticRetry.type='button';diagnosticRetry.hidden=true;host.append(entry,diagnostic,diagnosticRetry);
 const dialog=el('dialog');dialog.setAttribute('aria-label','正式登记居民互动');dialog.style.cssText='width:min(94vw,620px);max-height:92dvh;box-sizing:border-box;padding:12px;overflow:auto;';
 const title=el('h2','正式登记居民互动'),note=el('p','本次为已授权正式角色：从明确验收起点开始，由服务器逐步移动。模型居民只能在合法场景中明确落地后真实接近；普通地图浏览不写人口状态。');
 const canvas=el('canvas');canvas.width=480;canvas.height=300;canvas.style.cssText='width:100%;height:auto;display:block;background:#e4ede1';canvas.setAttribute('aria-label','正式服务器确认的角色与NPC当前位置');
 const status=el('output');status.setAttribute('aria-live','polite');const notice=el('output');notice.setAttribute('aria-live','polite');notice.style.cssText='display:block;min-height:1.4em';const postEvidence=el('output');postEvidence.setAttribute('aria-label','最近正式动作响应');postEvidence.setAttribute('aria-live','polite');postEvidence.style.cssText='display:block;min-height:1.4em';const controls=el('div');controls.style.cssText='display:flex;gap:6px;flex-wrap:wrap;align-items:center;';
 const start=el('button','从批准验收起点接管');start.type='button';controls.append(start);
 const directions=Object.keys(labels).map(d=>{const b=el('button',labels[d]);b.type='button';b.style.cssText='min-height:44px;min-width:60px;touch-action:manipulation';controls.append(b);return [d,b]});
 const hold=el('button','确认原地位置');hold.type='button';controls.append(hold);
 const select=el('select');select.style.cssText='max-width:100%;min-height:44px';select.setAttribute('aria-label','附近已登记居民');
 const place=el('button','明确将居民加入场景'),greet=el('button','打招呼'),refresh=el('button','核对当前场景'),retry=el('button','重试未确认的同一动作'),retryAccess=el('button','重新核对正式互动权限与状态'),close=el('button','关闭互动（保留服务器位置）');
 for(const b of [place,greet,refresh,retry,retryAccess,close])b.type='button';
 const reverifyNpc=el('button','确认原地并重新核验历史居民位置');reverifyNpc.type='button';reverifyNpc.hidden=true;
 const observeToggle=el('button','实时在场观察（只读）');observeToggle.type='button';observeToggle.hidden=true;observeToggle.setAttribute('aria-pressed','false');
 const observeStatus=el('output');observeStatus.setAttribute('aria-label','正式实时在场观察');observeStatus.style.cssText='display:block;min-height:1.3em';
 controls.append(select,place,greet,refresh,retry,retryAccess,reverifyNpc,observeToggle,close);dialog.append(title,note,canvas,status,observeStatus,notice,postEvidence,controls);doc.body.append(dialog);
 let checked=null,approved=false,authorized=false,probe=null,busy=false,state=null,target=null,held=null,timer=null,pending=null,completedRequest=null,recheckAt=0,transientRetries=0;
 let diagnosticScope=null,diagnosticLast=null,diagnosticPost=null,actionScope=null;
 function showDiagnostic(){const value=scope();if(!diagnosticLast||S(value)&&value!==diagnosticScope){diagnostic.hidden=true;diagnosticRetry.hidden=true;diagnostic.textContent='';delete diagnostic.dataset.lastOutcome;return}diagnostic.hidden=false;diagnosticRetry.hidden=!S(value)||value!==diagnosticScope||authorized||busy;if(S(value))diagnostic.dataset.lastOutcome=diagnosticLast.reason;else delete diagnostic.dataset.lastOutcome;diagnostic.textContent=!S(value)?'互动身份暂未核实；本次请求结果未确认。仅可等待身份恢复并重新核对。' :diagnosticLast.message+(diagnosticPost&&diagnosticLast.reason!==diagnosticPost?' · 上次提交响应 '+diagnosticPost.replace('post-http-','HTTP '):'');}
 function markDiagnostic(owner,reason,message){if(!S(owner))return;if(owner!==diagnosticScope||reason==='post-pending')diagnosticPost=null;if(/^post-http-[1-5][0-9]{2}$/.test(reason))diagnosticPost=reason;diagnosticScope=owner;diagnosticLast={reason,message};showDiagnostic();}
 function clearDiagnosticIfDifferent(value){if(S(value)&&diagnosticScope&&diagnosticScope!==value){diagnosticScope=null;diagnosticLast=null;diagnosticPost=null;delete diagnostic.dataset.lastOutcome;}showDiagnostic()}
 let confirmedAction=null,readbackPending=false,readbackNeeded=false,readbackRun=0,readbackController=null;
 const validHead=h=>h&&point(h.position)&&Number.isSafeInteger(h.seq)&&h.seq>=0&&Number.isSafeInteger(h.worldVersion)&&h.worldVersion>0&&Number.isSafeInteger(h.worldMs)&&typeof h.topologyHash==='string'&&/^[a-f0-9]{64}$/.test(h.topologyHash)&&S(h.lastRequest);
 const provisional=()=>confirmedAction?.scope===checked&&checked===scope()?confirmedAction.head:null;
 function cancelReadback(){readbackRun++;readbackController?.abort();readbackController=null;readbackPending=false;}
 const clearHeld=()=>{held=null;if(timer!==null){clearTimeout(timer);timer=null}};
 let observeRequested=false,observation=null;
 const eligibleObservation=()=>observeRequested&&approved&&!readbackPending&&!readbackNeeded&&dialog.open&&!doc.hidden&&checked===scope()&&point(state?.position?.position);
 function drawObserved(p,preferred){
  if(!observeRequested)return;const snapshot=observation?.snapshot();if(!eligibleObservation()||!snapshot||snapshot.self.x!==p.position[0]||snapshot.self.y!==p.position[1]||snapshot.self.seq!==p.seq){observeStatus.textContent='等待当前正式脚点的同步证据…';return}
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;let count=0;c.save();c.lineWidth=2;
  for(const peer of snapshot.views){const sx=w/2+(peer.x-p.position[0])*.75,sy=h/2+(peer.y-p.position[1])*.75;if(sx<0||sy<0||sx>w||sy>h)continue;
   count++;if(preferred&&point(preferred.position)&&peer.kind==='npc'&&peer.x===preferred.position[0]&&peer.y===preferred.position[1])continue;
   c.fillStyle=peer.kind==='npc'?'#ad6d26':'#5b43a5';c.strokeStyle='#fff';c.beginPath();c.arc(sx,sy,5,0,Math.PI*2);c.fill();c.stroke();
  }c.restore();observeStatus.textContent='当前画面正式在场已核实 '+count+' 人（部分覆盖）';
 }
 function repaintObserved(){const p=state?.position;if(!p||!point(p.position))return;const preferred=target==null?null:(state?.npcs??[]).find(x=>x.ordinal===target);paint(canvas,{x:p.position[0],y:p.position[1],state:'walking',npc:preferred&&point(preferred.position)?{x:preferred.position[0],y:preferred.position[1]}:null});drawObserved(p,preferred)}
 function stopObservation(reason='disabled'){observeRequested=false;observeToggle.setAttribute('aria-pressed','false');observeToggle.textContent='实时在场观察（只读）';observation?.stop(reason);observeStatus.textContent='';}
 observation=createObservedClient({fetcher:(url,options)=>request(new URL(url,doc.location.origin).href,{...options,headers:{...options.headers,'X-Xile-Map-Mode':'national-63'}}),scope:()=>checked===scope()&&approved?scope():null,eligible:eligibleObservation,onShadow:()=>repaintObserved(),onClear:reason=>{if(reason==='owner-refused'){observeRequested=false;observeToggle.setAttribute('aria-pressed','false');observeToggle.textContent='实时在场观察（只读）';observeStatus.textContent='当前正式位置未获同步授权';}else observeStatus.textContent='';repaintObserved()}});
 observeToggle.onclick=()=>{if(observeRequested){stopObservation();repaintObserved();return}if(!approved||!dialog.open||doc.hidden||!point(state?.position?.position))return;observeRequested=true;observeToggle.setAttribute('aria-pressed','true');observeToggle.textContent='停止实时在场观察';observation.start();};
 function render(v=state){showDiagnostic();state=v;const p=readbackNeeded&&provisional()?null:v?.position,near=v?.npcs??[],candidates=v?.candidates??[];if(p&&point(p.position)){
  const preferred=target==null?null:near.find(x=>x.ordinal===target);paint(canvas,{x:p.position[0],y:p.position[1],state:'walking',npc:preferred&&point(preferred.position)?{x:preferred.position[0],y:preferred.position[1]}:null});
  drawObserved(p,preferred);canvas.dataset.x=String(p.position[0]);canvas.dataset.y=String(p.position[1]);status.textContent='服务器脚点已确认 · 步进 '+p.seq+(preferred?' · 与居民距离 '+(Math.hypot(p.position[0]-preferred.position[0],p.position[1]-preferred.position[1])/24).toFixed(1)+' 米':'');
 }else{const h=provisional();if(h){paint(canvas,{x:h.position[0],y:h.position[1],state:'walking',npc:null});canvas.dataset.confirmedSeq=String(h.seq);status.textContent='服务器已确认本次位置（等待当前场景读回） · 步进 '+h.seq;}else{paint(canvas,null);delete canvas.dataset.confirmedSeq;status.textContent='尚未建立服务器验收位置。'}delete canvas.dataset.x;delete canvas.dataset.y;}
 observeToggle.hidden=!approved||!p;observeToggle.disabled=!approved||!p||!dialog.open||doc.hidden||readbackPending||readbackNeeded;if(observeRequested&&(!approved||!dialog.open||doc.hidden||scope()!==checked))stopObservation();
 const current=target;select.replaceChildren(el('option','选择附近居民'));select.options[0].value='';
 for(const item of [...near,...candidates]){if(!Number.isSafeInteger(item.ordinal))continue;const option=el('option',(item.formalPresence?'正式在场 · ':'合法场景候选 · ')+item.ordinal);option.value=String(item.ordinal);select.append(option)}
 target=[...near,...candidates].some(x=>x.ordinal===current)?current:null;select.value=target==null?'':String(target);
 retryAccess.hidden=approved||!authorized;retryAccess.disabled=busy||!authorized||!dialog.open||doc.hidden;const available=approved&&dialog.open&&!doc.hidden&&!busy&&!pending&&!readbackPending&&!readbackNeeded;retry.hidden=!pending;retry.disabled=!pending||busy||doc.hidden||!dialog.open;start.disabled=!available||!!p||!!provisional();
 for(const [d,b] of directions)b.disabled=!p||!approved||!dialog.open||doc.hidden||!!pending||readbackPending||readbackNeeded||busy&&held!==d;hold.disabled=!available||!p;select.disabled=!available||!p;place.disabled=!available||!candidates.some(x=>x.ordinal===target);
 const historical=v?.historicalNpc;reverifyNpc.hidden=!p||historical?.historicalOnly!==true||historical?.canReverify!==true||!Number.isSafeInteger(historical?.ordinal);reverifyNpc.disabled=!available||reverifyNpc.hidden;
 const resident=near.find(x=>x.ordinal===target),stored=v?.pendingEncounter;greet.disabled=!available||(stored?.receiptSaved===true&&stored.ordinal===target)||!resident||!p||Math.hypot(p.position[0]-resident.position[0],p.position[1]-resident.position[1])>72;refresh.disabled=!authorized||!dialog.open||doc.hidden||busy;
 }
 // Only a server-confirmed approved UID may see temporarily unavailable
 // interaction controls. Anonymous/other accounts remain hidden. The coarse
 // diagnostic attribute records transport result without identity or response.
 async function load(controller=new AbortController()){
  const read=async()=>{const r=await request(absoluteEndpoint.href,{...requestOptions,method:'GET',signal:controller.signal});if(r.type==='opaqueredirect'||r.status>=300&&r.status<400)return {status:'redirect-refused',value:null,authorized:false};const v=await r.json().catch(()=>null);
   if(r.status===200&&v?.ok&&v.scope==='approved-test-only-formal-motion')return {status:'ready',value:v,authorized:true};
   if(r.status===503&&v?.error==='current-motion-scope-unavailable')return {status:v.reason==='runtime-unavailable'?'approved-runtime-unavailable':'approved-current-scope-unavailable',value:null,authorized:true,transient:true};
   if(r.status===409&&v?.error==='scene-changed')return {status:'approved-scene-changed',value:null,authorized:true,transient:true};
   return {status:'http-'+r.status,value:null,authorized:false,transient:r.status>=500}};
  let job;try{return await Promise.race([read(),new Promise(resolve=>{job=setTimeout(()=>{controller.abort();resolve({status:'readback-timeout',value:null,authorized:false,transient:true})},8000)})])}catch(e){const name=e?.name??'',message=typeof e?.message==='string'?e.message:'';const kind=name==='AbortError'?'aborted':name==='SecurityError'?'security':/illegal invocation/i.test(message)?'illegal-invocation':/failed to fetch|networkerror|network error|load failed/i.test(message)?'network':name==='TypeError'?'type-error':'other';return {status:'transport-'+kind,value:null,authorized:false,transient:kind==='network'||kind==='aborted'||kind==='other'}}finally{if(job!==undefined)clearTimeout(job)}
 }
 let lastExplicitOperation=null;
 function restoreStoredGreeting(value){if(lastExplicitOperation==='reverify-npc')return;const g=value?.pendingEncounter;if(!g||g.receiptSaved!==true||!S(g.requestId)||!Number.isSafeInteger(g.ordinal))return;target=g.ordinal;
  if(g.phase==='completed'||g.phase==='completed-prior-state'){if(pending?.op==='greet'&&pending.requestId===g.requestId)pending=null;notice.textContent=g.phase==='completed'?'问候成功 · 正式身份与生活事件已登记。':'问候成功 · 保留已有正式生活状态。';return}
  if(pending&&pending.op!=='greet')return;pending={op:'greet',requestId:g.requestId,ordinal:g.ordinal};retry.textContent='继续恢复已保存的互动';notice.textContent=g.phase==='world-processing-pending'?'真实问候已永久保存；正式世界尚未处理到问候发生时刻。可重新核对或继续同一请求，不会再次问候，也不会强行推进世界时间。':'真实问候已永久保存；正式状态登记待恢复。请继续同一请求，不会重复问候。';}
 function present(result){if(result.value&&completedRequest&&result.value.pendingEncounter?.requestId===completedRequest.requestId&&!['completed','completed-prior-state'].includes(result.value.pendingEncounter.phase))result={...result,value:{...result.value,pendingEncounter:completedRequest}};approved=!!result.value;authorized=result.authorized===true||(result.transient===true&&authorized&&checked===scope());entry.hidden=!authorized;entry.dataset.formalEncounterProbe=result.status;entry.dataset.formalEncounterReady=approved?'yes':'no';const head=provisional(),p=result.value?.position;
  if(head&&validHead(p)&&p.seq>=head.seq){confirmedAction=null;readbackNeeded=false;delete canvas.dataset.confirmedSeq;}else if(head){readbackNeeded=true;}
  if(!approved){clearHeld();if(authorized)notice.textContent=head?'服务器动作已确认；当前场景读回暂不可用，请只读重新核对，不要重复动作。':'服务器已确认本账号的专用测试权限，但当前世界、角色或地图状态暂时不可用。请重新核对，尚未执行任何动作。';else{confirmedAction=null;readbackNeeded=false;if(dialog.open){markDiagnostic(checked,'readback-'+result.status,'互动只读核对未确认（'+result.status+'），操作入口已关闭；不会重复提交。');dialog.close()}}}
  if(result.value)restoreStoredGreeting(result.value);if(head&&readbackNeeded)notice.textContent='服务器已确认本次正式动作；当前场景尚待读回。请只读核对，不要重复动作。';render(result.value);}
 async function check(){
  const value=scope();if(!S(value)){if(dialog.open||busy)markDiagnostic(actionScope??checked,'identity-pending','身份暂未核实；原互动已关闭，不能确认本次动作。');cancelReadback();confirmedAction=null;readbackNeeded=false;checked=null;approved=authorized=false;entry.hidden=true;entry.dataset.formalEncounterProbe='identity-pending';if(dialog.open)dialog.close();showDiagnostic();return}clearDiagnosticIfDifferent(value);
  if(probe===value||value===checked&&(transientRetries>=1||!recheckAt||Date.now()<recheckAt))return;
  if(value!==checked){cancelReadback();confirmedAction=null;readbackNeeded=false;pending=null;completedRequest=null;notice.textContent='';postEvidence.textContent='';transientRetries=0;recheckAt=0;}
  else {transientRetries++;recheckAt=0;}
  probe=value;const result=await load();if(scope()===value){checked=value;present(result);if(result.transient&&transientRetries===0)recheckAt=Date.now()+1500;}probe=null;
 }
 async function refreshState(){const value=scope();if(!S(value)||value!==checked)return false;cancelReadback();const my=readbackRun,controller=new AbortController();readbackController=controller;readbackPending=true;render();const result=await load(controller);if(my!==readbackRun||scope()!==value||checked!==value){if(scope()!==value)markDiagnostic(value,'readback-scope-changed','当前角色核对期间发生身份变化；没有重复操作。');return false;}readbackController=null;readbackPending=false;present(result);return approved&&!readbackNeeded;}
 async function post(body,retrying=false,refreshAfter=true){
  if(!approved||!dialog.open||doc.hidden||scope()!==checked||busy||readbackPending||readbackNeeded||pending&&!retrying)return null;lastExplicitOperation=body.op;actionScope=checked;const runningScope=actionScope;busy=true;markDiagnostic(runningScope,'post-pending','正式动作已提交；正在等待服务器确认，不会自动重复。');postEvidence.textContent='正在等待服务器确认本次动作…';render();
  try{
   const r=await request(absoluteEndpoint.href,{...requestOptions,method:'POST',headers:{...requestOptions.headers,'Content-Type':'application/json'},body:JSON.stringify(body)});if(scope()!==runningScope||checked!==runningScope){markDiagnostic(runningScope,'post-scope-changed','正式动作响应到达时身份已变化，未使用旧响应。需原身份只读核对。');return null}if(r.type==='opaqueredirect'||r.status>=300&&r.status<400||r.status===0){markDiagnostic(runningScope,'post-redirect-refused','服务器响应发生重定向或未确认；请先只读核对。');pending=body;postEvidence.textContent='未确认服务器响应（拒绝重定向）';notice.textContent='服务器响应发生重定向或未确认；不会跟随跳转，请重试同一动作。';return null}const v=await r.json().catch(()=>null);if(scope()!==runningScope||checked!==runningScope){markDiagnostic(runningScope,'post-scope-changed','正式动作响应读取期间身份变化；未采用旧响应。');return null}
   const safeCode=typeof v?.code==='string'&&['encounter-saved-world-processing-pending','encounter-saved-context-changed','encounter-saved-member-pending','encounter-saved-event-pending','encounter-saved-event-fence','encounter-already-recorded','identity-unverified','historical-identity-unverified','request-conflict','hold-required','atomic-encounter-receipt-unverified','atomic-encounter-receipt-unavailable','npc-static-reverify-not-authorized','npc-historical-position-unverified','npc-static-scope-changed','npc-static-source-changed','npc-static-request-conflict','npc-static-receipt-unconfirmed','npc-static-atomic-rejected'].includes(v.code)?v.code:null;
   postEvidence.textContent='服务器响应 HTTP '+r.status+(safeCode?' · '+safeCode:'');markDiagnostic(runningScope,'post-http-'+r.status,'最近正式动作 HTTP '+r.status+(safeCode?' · '+safeCode:'')+'；以当前服务器只读核对为准。');
   if(body.op==='reverify-npc'&&r.status!==401&&r.status!==403&&r.status!==404){
    const ok=r.status===200&&v?.ok===true&&v?.reanchored===true&&v?.actualPositionChanged===false;pending=r.status>=500||r.status===202?body:null;busy=false;render();await refreshState();
    if(ok){const near=state?.npcs?.some(n=>n.ordinal===body.ordinal&&n.formalPresence===true);notice.textContent=near?'原历史居民原地复核成功；同一居民已在当前地图重新确认。':'服务器已确认原地复核；当前居民场景待读回。';}
    else notice.textContent='历史居民原地复核未获确认（'+(safeCode??r.status)+'）。不会把旧问候记录认作本次成功。';return v;
   }
   if(body.op==='greet'&&(r.status===200||r.status===202)){
    if(r.status===200&&v?.ok===true&&(v.lifeEventCommitted===true||v.priorLifeStatePreserved===true)){
     pending=null;completedRequest={requestId:body.requestId,ordinal:body.ordinal,receiptSaved:true,phase:v.lifeEventCommitted?'completed':'completed-prior-state',lifeEventCommitted:!!v.lifeEventCommitted};state={...state,pendingEncounter:completedRequest};notice.textContent=v.lifeEventCommitted?'问候成功 · 正式身份与生活事件已登记。':'问候成功 · 保留已有正式生活状态。';
    }else{pending=body;retry.textContent='继续恢复已保存的互动';if(v?.receiptSaved===true){state={...state,pendingEncounter:{requestId:body.requestId,ordinal:body.ordinal,receiptSaved:true,phase:safeCode==='encounter-saved-world-processing-pending'?'world-processing-pending':'registration-pending'}};notice.textContent='真实问候已保存；正式状态登记待恢复，请继续同一请求。';}else{notice.textContent='服务器未确认问候完成；请核对或重试同一动作，不生成新请求。';}}
    render();return v;
   }
   if(r.status===200||r.status===202){pending=r.status===202?body:null;if(refreshAfter){if(r.status===200&&v?.ok===true&&['start','step'].includes(body.op)&&validHead(v.head)){confirmedAction={scope:checked,head:v.head};readbackNeeded=true;state=state?{...state,position:null}:null;notice.textContent='服务器已确认本次正式动作；正在只读核对当前场景。';}busy=false;render();await refreshState();}else if(v?.ok&&validHead(v.head)){render({...state,position:v.head});}return v}
   if(r.status===401||r.status===403||r.status===404){markDiagnostic(runningScope,'post-auth-http-'+r.status,'服务器未授予当前互动（HTTP '+r.status+'），操作入口已关闭；不会重复提交。');approved=authorized=false;entry.hidden=true;dialog.close()}
   else {if(r.status>=500)pending=body;else pending=null;notice.textContent=v?.code==='hold-required'?'服务器未补算后台时间；请继续操作，先确认原地位置。':'动作未获确认（'+(v?.code??r.status)+'）。';if(r.status===409&&v?.code!=='hold-required')await refreshState();}
   return v;
  }catch{markDiagnostic(runningScope,'post-transport-failed','网络或浏览器中断，动作未确认；请先只读核对。');if(scope()===runningScope&&checked===runningScope)pending=body;postEvidence.textContent='未确认服务器响应（网络中断）';notice.textContent='网络中断；不能宣称动作已完成。请重试同一动作，不生成新请求。';return null}finally{busy=false;actionScope=null;render()}
 }
 const id=()=>crypto.randomUUID();
 async function walk(d){
  const h=state?.position;if(!h)return;
  let v=await post({op:'step',requestId:id(),expectedSeq:h.seq,direction:d},false,false);
  if(v?.code==='hold-required'&&dialog.open&&!doc.hidden){const k=state?.position;await post({op:'step',requestId:id(),expectedSeq:k.seq,direction:'hold'},false,false);}
 }
 async function cycle(d){if(held!==d||!dialog.open||doc.hidden)return;await walk(d);if(held===d&&timer===null&&dialog.open&&!doc.hidden)timer=setTimeout(()=>{timer=null;void cycle(d)},350)}
 for(const [d,b] of directions){
  b.addEventListener('pointerdown',e=>{e.preventDefault();clearHeld();held=d;b.setPointerCapture?.(e.pointerId);void cycle(d)});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,clearHeld);
  b.addEventListener('click',e=>{if(e.detail===0)void walk(d)});
 }
 select.onchange=()=>{target=select.value===''?null:Number(select.value);render()};
 start.onclick=()=>void post({op:'start',requestId:id()});hold.onclick=()=>{if(state?.position)void post({op:'step',requestId:id(),expectedSeq:state.position.seq,direction:'hold'})};const confirmedNearbyAction=async op=>{const h=state?.position,ordinal=target;if(!approved||!dialog.open||doc.hidden||!h||!Number.isSafeInteger(ordinal)||pending||busy)return;notice.textContent='服务器将在同一次操作中核对脚点并确认请求。';await post({op,requestId:id(),ordinal})};reverifyNpc.onclick=async()=>{const h=state?.position,n=state?.historicalNpc;if(!approved||!dialog.open||doc.hidden||busy||pending||readbackPending||readbackNeeded||!validHead(h)||n?.historicalOnly!==true||n?.canReverify!==true||!Number.isSafeInteger(n.ordinal))return;target=n.ordinal;notice.textContent='服务器将在同一次事务中原地确认并核验该历史居民；不会新建居民或移动脚点。';await post({op:'reverify-npc',requestId:id(),expectedSeq:h.seq,ordinal:n.ordinal});};place.onclick=()=>void confirmedNearbyAction('place-npc');greet.onclick=()=>void confirmedNearbyAction('greet');
 refresh.onclick=()=>void refreshState();retryAccess.onclick=()=>void refreshState();retry.onclick=()=>{if(pending)void post(pending,true)};close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{clearHeld();stopObservation();cancelReadback();render()});doc.addEventListener('visibilitychange',()=>{if(doc.hidden){clearHeld();stopObservation('hidden')}render()});
 diagnosticRetry.onclick=async()=>{const value=scope();if(!S(value)||value!==diagnosticScope||busy||authorized||!diagnosticLast)return;const result=await load();if(scope()!==value)return;checked=value;present(result);markDiagnostic(value,'manual-readback-'+result.status,result.value?'原互动身份当前已只读核实；没有执行新动作。':'只读核对结果：'+result.status+'；未执行新动作。')};
 entry.onclick=()=>{if(!authorized||!canEnter())return;dialog.showModal();void refreshState();render()};
 return {refresh:()=>void check(),active:()=>dialog.open,close:()=>dialog.close(),entry,dialog,inspect:()=>({approved,authorized,position:state?.position??null,candidates:state?.candidates?.length??0,npcs:state?.npcs?.length??0})};
}
