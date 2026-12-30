// Opt-in, protected official-world motion interaction control. The ordinary
// map never supplies coordinates or target CIDs to the server. All displayed
// positions come from the authoritative owner receipt; only tested role sees it.
const endpoint='/api/world/world63/society/formal-encounter';
const requestOptions={credentials:'same-origin',mode:'same-origin',redirect:'manual',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}};
const labels={north:'北 ↑',south:'南 ↓',west:'西 ←',east:'东 →'};
const S=x=>typeof x==='string'&&x.length>0,point=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
 // A sole already-confirmed nearby resident is visible even before the
 // user chooses an interaction target. Drawing never selects or acts on it.
 function visibleConfirmedNeighbor(near,target,p){
  if(!Array.isArray(near)||!point(p?.position))return null;
  const current=near.filter(q=>q?.formalPresence===true&&q.source==='formal-motion-owner'&&
   Number.isSafeInteger(q.ordinal)&&q.ordinal>0&&point(q.position)&&
   Math.hypot(q.position[0]-p.position[0],q.position[1]-p.position[1])<=1500);
  const selected=target==null?null:current.find(q=>q.ordinal===target);
  return selected??(current.length===1?current[0]:null);
 }
export function installFormalEncounterUI({host,scope,canEnter,paint,request=globalThis.fetch.bind(globalThis)}){
 const doc=host.ownerDocument,absoluteEndpoint=new URL(endpoint,doc.location.origin),el=(tag,t)=>{const e=doc.createElement(tag);if(t)e.textContent=t;return e};
 const entry=el('button','正式登记居民互动');entry.type='button';entry.hidden=true;host.append(entry);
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
 controls.append(select,place,greet,refresh,retry,retryAccess,close);dialog.append(title,note,canvas,status,notice,postEvidence,controls);doc.body.append(dialog);
 let checked=null,approved=false,authorized=false,probe=null,busy=false,state=null,target=null,held=null,timer=null,pending=null,completedRequest=null,recheckAt=0,transientRetries=0;
 let displayScope=null,scopeEpoch=0,actionRun=0;
 const clearHeld=()=>{held=null;if(timer!==null){clearTimeout(timer);timer=null}};
 function render(v=state){if(!S(checked)||checked!==scope()||displayScope!==checked)v=null;state=v;const p=v?.position,near=v?.npcs??[],candidates=v?.candidates??[];if(p&&point(p.position)){
  const preferred=visibleConfirmedNeighbor(near,target,p);paint(canvas,{x:p.position[0],y:p.position[1],state:'walking',npc:preferred&&point(preferred.position)?{x:preferred.position[0],y:preferred.position[1]}:null});
  canvas.dataset.x=String(p.position[0]);canvas.dataset.y=String(p.position[1]);status.textContent='服务器脚点已确认 · 步进 '+p.seq+(preferred?' · 与居民距离 '+(Math.hypot(p.position[0]-preferred.position[0],p.position[1]-preferred.position[1])/24).toFixed(1)+' 米':'');
 }else{paint(canvas,null);delete canvas.dataset.x;delete canvas.dataset.y;status.textContent='尚未建立服务器验收位置。'}
 const current=target;select.replaceChildren(el('option','选择附近居民'));select.options[0].value='';
 for(const item of [...near,...candidates]){if(!Number.isSafeInteger(item.ordinal))continue;const option=el('option',(item.formalPresence?'正式在场 · ':'合法场景候选 · ')+item.ordinal);option.value=String(item.ordinal);select.append(option)}
 target=[...near,...candidates].some(x=>x.ordinal===current)?current:null;select.value=target==null?'':String(target);
 retryAccess.hidden=approved||!authorized;retryAccess.disabled=busy||!authorized||!dialog.open||doc.hidden;const available=approved&&dialog.open&&!doc.hidden&&!busy&&!pending;retry.hidden=!pending;retry.disabled=!pending||busy||doc.hidden||!dialog.open;start.disabled=!available||!!p;
 for(const [d,b] of directions)b.disabled=!p||!approved||!dialog.open||doc.hidden||!!pending||busy&&held!==d;hold.disabled=!available||!p;select.disabled=!available||!p;place.disabled=!available||!candidates.some(x=>x.ordinal===target);
 const resident=near.find(x=>x.ordinal===target),stored=v?.pendingEncounter;greet.disabled=!available||(stored?.receiptSaved===true&&stored.ordinal===target)||!resident||!p||Math.hypot(p.position[0]-resident.position[0],p.position[1]-resident.position[1])>72;refresh.disabled=!approved||!dialog.open||doc.hidden||busy;
 }
 // Only a server-confirmed approved UID may see temporarily unavailable
 // interaction controls. Anonymous/other accounts remain hidden. The coarse
 // diagnostic attribute records transport result without identity or response.
 async function load(){
  try{const r=await request(absoluteEndpoint.href,{...requestOptions,method:'GET'});if(r.type==='opaqueredirect'||r.status>=300&&r.status<400)return {status:'redirect-refused',value:null,authorized:false};const v=await r.json().catch(()=>null);
   if(r.status===200&&v?.ok&&v.scope==='approved-test-only-formal-motion')return {status:'ready',value:v,authorized:true};
   if(r.status===503&&v?.error==='current-motion-scope-unavailable')return {status:v.reason==='runtime-unavailable'?'approved-runtime-unavailable':'approved-current-scope-unavailable',value:null,authorized:true};
   return {status:'http-'+r.status,value:null,authorized:false,transient:r.status>=500}
  }catch(e){const name=e?.name??'',message=typeof e?.message==='string'?e.message:'';const kind=name==='AbortError'?'aborted':name==='SecurityError'?'security':/illegal invocation/i.test(message)?'illegal-invocation':/failed to fetch|networkerror|network error|load failed/i.test(message)?'network':name==='TypeError'?'type-error':'other';return {status:'transport-'+kind,value:null,authorized:false,transient:kind==='network'||kind==='aborted'||kind==='other'}}
 }
 function restoreStoredGreeting(value){const g=value?.pendingEncounter;if(!g||g.receiptSaved!==true||!S(g.requestId)||!Number.isSafeInteger(g.ordinal))return;target=g.ordinal;
  if(g.phase==='completed'||g.phase==='completed-prior-state'){if(pending?.op==='greet'&&pending.requestId===g.requestId)pending=null;notice.textContent=g.phase==='completed'?'问候成功 · 正式身份与生活事件已登记。':'问候成功 · 保留已有正式生活状态。';return}
  if(pending&&pending.op!=='greet')return;pending={op:'greet',requestId:g.requestId,ordinal:g.ordinal};retry.textContent='继续恢复已保存的互动';notice.textContent=g.phase==='world-processing-pending'?'真实问候已永久保存；正式世界尚未处理到问候发生时刻。可重新核对或继续同一请求，不会再次问候，也不会强行推进世界时间。':'真实问候已永久保存；正式状态登记待恢复。请继续同一请求，不会重复问候。';}
 function present(result){if(result.value&&completedRequest&&result.value.pendingEncounter?.requestId===completedRequest.requestId&&!['completed','completed-prior-state'].includes(result.value.pendingEncounter.phase))result={...result,value:{...result.value,pendingEncounter:completedRequest}};approved=!!result.value;authorized=result.authorized===true;entry.hidden=!authorized;entry.dataset.formalEncounterProbe=result.status;entry.dataset.formalEncounterReady=approved?'yes':'no';if(!approved){clearHeld();if(authorized)notice.textContent='服务器已确认本账号的专用测试权限，但当前世界、角色或地图状态暂时不可用。请重新核对，尚未执行任何动作。';else if(dialog.open)dialog.close()}if(result.value)restoreStoredGreeting(result.value);render(result.value);}
 // A pending authorization read must not keep the previous role's
 // canvas, selection, coordinates or observation alive. Clear BEFORE
 // starting the new read, including empty scope and A → B → A transitions.
 function retireForeignScene(value){
  const next=S(value)?value:null;
  if(next===displayScope)return;
  displayScope=next;scopeEpoch++;probe=null;checked=null;
  clearHeld();
  state=null;target=null;pending=null;completedRequest=null;approved=authorized=false;
  notice.textContent='';postEvidence.textContent='';
  entry.hidden=true;entry.dataset.formalEncounterProbe='identity-pending';entry.dataset.formalEncounterReady='no';
  render(null);
 }
 async function check(){
  const value=scope();retireForeignScene(value);if(!S(value)){checked=null;approved=authorized=false;entry.hidden=true;entry.dataset.formalEncounterProbe='identity-pending';if(dialog.open)dialog.close();return}
  if(probe===value||value===checked&&(transientRetries>=1||!recheckAt||Date.now()<recheckAt))return;
  if(value!==checked){pending=null;completedRequest=null;notice.textContent='';postEvidence.textContent='';transientRetries=0;recheckAt=0;}
  else {transientRetries++;recheckAt=0;}
  const ticket=scopeEpoch;probe=value;const result=await load();if(ticket===scopeEpoch&&scope()===value&&displayScope===value){checked=value;present(result);if(result.transient&&transientRetries===0)recheckAt=Date.now()+1500;}if(ticket===scopeEpoch&&probe===value)probe=null;
 }
 async function refreshState(){const value=scope(),ticket=scopeEpoch;if(!S(value)||value!==checked)return false;const result=await load();if(ticket!==scopeEpoch||scope()!==value||checked!==value)return false;present(result);return approved;}
 async function post(body,retrying=false,refreshAfter=true){
  if(!approved||!dialog.open||doc.hidden||scope()!==checked||busy||pending&&!retrying)return null;const runningScope=checked,actionEpoch=scopeEpoch,myAction=++actionRun;busy=true;postEvidence.textContent='正在等待服务器确认本次动作…';render();
  try{
   const r=await request(absoluteEndpoint.href,{...requestOptions,method:'POST',headers:{...requestOptions.headers,'Content-Type':'application/json'},body:JSON.stringify(body)});if(actionEpoch!==scopeEpoch||scope()!==runningScope||checked!==runningScope)return null;if(r.type==='opaqueredirect'||r.status>=300&&r.status<400||r.status===0){pending=body;postEvidence.textContent='未确认服务器响应（拒绝重定向）';notice.textContent='服务器响应发生重定向或未确认；不会跟随跳转，请重试同一动作。';return null}const v=await r.json().catch(()=>null);if(actionEpoch!==scopeEpoch||scope()!==runningScope||checked!==runningScope)return null;
   const safeCode=typeof v?.code==='string'&&['encounter-saved-world-processing-pending','encounter-saved-context-changed','encounter-saved-member-pending','encounter-saved-event-pending','encounter-saved-event-fence','encounter-already-recorded','identity-unverified','historical-identity-unverified','request-conflict','hold-required','atomic-encounter-receipt-unverified','atomic-encounter-receipt-unavailable'].includes(v.code)?v.code:null;
   postEvidence.textContent='服务器响应 HTTP '+r.status+(safeCode?' · '+safeCode:'');
   if(body.op==='greet'&&(r.status===200||r.status===202)){
    if(r.status===200&&v?.ok===true&&(v.lifeEventCommitted===true||v.priorLifeStatePreserved===true)){
     pending=null;completedRequest={requestId:body.requestId,ordinal:body.ordinal,receiptSaved:true,phase:v.lifeEventCommitted?'completed':'completed-prior-state',lifeEventCommitted:!!v.lifeEventCommitted};state={...state,pendingEncounter:completedRequest};notice.textContent=v.lifeEventCommitted?'问候成功 · 正式身份与生活事件已登记。':'问候成功 · 保留已有正式生活状态。';
    }else{pending=body;retry.textContent='继续恢复已保存的互动';if(v?.receiptSaved===true){state={...state,pendingEncounter:{requestId:body.requestId,ordinal:body.ordinal,receiptSaved:true,phase:safeCode==='encounter-saved-world-processing-pending'?'world-processing-pending':'registration-pending'}};notice.textContent='真实问候已保存；正式状态登记待恢复，请继续同一请求。';}else{notice.textContent='服务器未确认问候完成；请核对或重试同一动作，不生成新请求。';}}
    render();return v;
   }
   if(r.status===200||r.status===202){pending=r.status===202?body:null;if(refreshAfter)await refreshState();else if(v?.ok&&v.head&&point(v.head.position)){render({...state,position:v.head});}return v}
   if(r.status===401||r.status===403||r.status===404){approved=authorized=false;entry.hidden=true;dialog.close()}
   else {if(r.status>=500)pending=body;else pending=null;notice.textContent=v?.code==='hold-required'?'服务器未补算后台时间；请继续操作，先确认原地位置。':'动作未获确认（'+(v?.code??r.status)+'）。';if(r.status===409&&v?.code!=='hold-required')await refreshState();}
   return v;
  }catch{if(actionEpoch!==scopeEpoch||scope()!==runningScope||checked!==runningScope)return null;pending=body;postEvidence.textContent='未确认服务器响应（网络中断）';notice.textContent='网络中断；不能宣称动作已完成。请重试同一动作，不生成新请求。';return null}finally{if(myAction===actionRun){busy=false;render()}}
 }
 const id=()=>crypto.randomUUID();
 async function walk(d){
  const h=state?.position,ticket=scopeEpoch,walkingScope=checked;if(!h)return;
  let v=await post({op:'step',requestId:id(),expectedSeq:h.seq,direction:d},false,false);
  if(ticket===scopeEpoch&&scope()===walkingScope&&checked===walkingScope&&v?.code==='hold-required'&&dialog.open&&!doc.hidden){const k=state?.position;if(k)await post({op:'step',requestId:id(),expectedSeq:k.seq,direction:'hold'},false,false);}
 }
 async function cycle(d){const ticket=scopeEpoch;if(held!==d||!dialog.open||doc.hidden)return;await walk(d);if(ticket===scopeEpoch&&held===d&&timer===null&&dialog.open&&!doc.hidden)timer=setTimeout(()=>{timer=null;void cycle(d)},350)}
 for(const [d,b] of directions){
  b.addEventListener('pointerdown',e=>{e.preventDefault();clearHeld();held=d;b.setPointerCapture?.(e.pointerId);void cycle(d)});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,clearHeld);
  b.addEventListener('click',e=>{if(e.detail===0)void walk(d)});
 }
 select.onchange=()=>{target=select.value===''?null:Number(select.value);render()};
 start.onclick=()=>void post({op:'start',requestId:id()});hold.onclick=()=>{if(state?.position)void post({op:'step',requestId:id(),expectedSeq:state.position.seq,direction:'hold'})};const confirmedNearbyAction=async op=>{const h=state?.position,ordinal=target;if(!approved||!dialog.open||doc.hidden||!h||!Number.isSafeInteger(ordinal)||pending||busy)return;notice.textContent='服务器将在同一次操作中核对脚点并确认请求。';await post({op,requestId:id(),ordinal})};place.onclick=()=>void confirmedNearbyAction('place-npc');greet.onclick=()=>void confirmedNearbyAction('greet');
 refresh.onclick=()=>void refreshState();retryAccess.onclick=()=>void refreshState();retry.onclick=()=>{if(pending)void post(pending,true)};close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{clearHeld();render()});doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clearHeld();render()});
 entry.onclick=()=>{if(!authorized||!canEnter())return;dialog.showModal();void refreshState();render()};
 return {refresh:()=>void check(),active:()=>dialog.open,close:()=>dialog.close(),entry,dialog,inspect:()=>({approved,authorized,position:state?.position??null,candidates:state?.candidates?.length??0,npcs:state?.npcs?.length??0})};
}
