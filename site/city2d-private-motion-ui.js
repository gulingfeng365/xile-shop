import {confirmedBusPanel} from './city2d-confirmed-bus.js';
import {apricotLines} from './city2d-apricot-lines.js';
export const isolatedMotionPath='/api/world/world63/isolated-motion-v1/motion';
export const isolatedMotionDomain='isolated-motion-v1';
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

// The ordinary map's coordinates, identity, world-state uploads, equipment
// and storage never enter this interface. The map's current scope is used
// only to close a view on account changes, never to authorize the pilot.
export function installPrivateMotionUI({host,scope,canEnter,paint,request=fetch,
 schedule=setTimeout,cancel=clearTimeout,onExit=()=>{}}){
 const doc=host.ownerDocument;
 const element=(tag,caption)=>{const e=doc.createElement(tag);if(caption)e.textContent=caption;return e};
 const entry=element('button','隔离世界 · 公交试点');entry.type='button';entry.hidden=true;host.append(entry);
 const dialog=element('dialog');dialog.setAttribute('aria-label','独立隔离世界公交试点');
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
 const close=element('button','离开隔离世界（保留原座，返回普通地图）');close.type='button';
 dialog.append(title,note,canvas,position,motion,panel,close);doc.body.append(dialog);
 let checkedScope,admissionScope=null,probe=null,session=null,replyState=null,busyToken=null,timer=null,asleep=false;
 const clearTimer=()=>{if(timer!==null){cancel(timer);timer=null}};
 function controls(){
  const foot=!busyToken&&replyState?.pilotCapabilities?.walk!==false&&['walking','waiting'].includes(replyState?.state)&&dialog.open&&!doc.hidden&&!asleep;
  for(const [,b] of directions)b.disabled=!foot;
  picker.disabled=wait.disabled=!foot||replyState?.state!=='walking'||replyState?.pilotCapabilities?.wait===false;
  picker.hidden=wait.hidden=replyState?.pilotCapabilities?.wait===false
 }
 function render(s){
  replyState=s;clearTimer();
  if(s?.clockDomain==='isolated-independent-d1-wall-v1'){
   const caps=s.pilotCapabilities;
   const active=['步行',caps?.wait?'候车':null,caps?.board?'上车':null,caps?.advance?'随车及到站':null,caps?.lake?'湖区':null].filter(Boolean);
   title.textContent='独立隔离世界 · '+active.join(' / ');
   note.textContent='此试点使用独立角色、存档和独立运行时钟，当前已启用：'+active.join('、')+'。未启用的玩法不会修改普通地图或玩家数据。';
   close.textContent='离开隔离世界（保留当前状态，返回普通地图）';
  }else if(s){
   title.textContent='独立隔离世界 · 杏花北苑 7 路';
   note.textContent='此试点使用独立账号、角色和世界存档，绝不把位置、物品或行程写回普通地图。离开后普通地图保留原位置；隔离世界的原座由服务端保存。';
   close.textContent='离开隔离世界（保留原座，返回普通地图）';
  }
  const confirmed=s&&Number.isFinite(s.x)&&Number.isFinite(s.y);
  canvas.dataset.state=s?.state??'unconfirmed';
  if(confirmed){
   canvas.dataset.x=String(s.x);canvas.dataset.y=String(s.y);
   paint(canvas,s);
   position.textContent=(s.state==='riding'?'隔离世界确认车辆位置：':'隔离世界确认脚点：')+s.x+', '+s.y;
  }else{
   delete canvas.dataset.x;delete canvas.dataset.y;paint(canvas,null);
   position.textContent=s?.state==='awaiting-exit'?'到站位置尚未安全确认，点击核对尝试下车。':'隔离世界当前无已核实位置。'
  }
  controls();
  const captured=session;
  if(dialog.open&&!doc.hidden&&!asleep&&s?.state==='riding')timer=schedule(()=>{
   timer=null;if(session===captured&&dialog.open&&!doc.hidden&&!asleep)void captured.client?.read()
  },900)
 }
 async function run(action){
  const captured=session;
  if(busyToken||!captured?.client||!dialog.open||doc.hidden||asleep)return false;
  const token={};busyToken=token;controls();
  try{return await action(captured.client)}finally{if(busyToken===token){busyToken=null;controls()}}
 }
 const repeated=e=>e?.repeat===true||Number.isFinite(e?.detail)&&e.detail>1;
 for(const [direction,b] of directions)b.onclick=e=>!repeated(e)&&run(c=>c.step(direction));
 wait.onclick=e=>!repeated(e)&&run(c=>c.wait(picker.value));
 function exit(){
  if(!session&&!dialog.open)return;
  const old=session;session=null;busyToken=null;clearTimer();old?.client?.close();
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
  void admitted(request,attempt.signal).then(id=>{
   if(probe===attempt&&!attempt.signal.aborted&&!doc.hidden&&!asleep&&scope()===current){
    admissionScope=id;entry.hidden=!id
   }
  })
 }
 function hide(){
  if(asleep)return;asleep=true;probe?.abort();clearTimer();busyToken=null;
  if(session&&dialog.open){session.client?.suspend();render(null)}
  else{exit();admissionScope=null;entry.hidden=true;checkedScope=undefined}
 }
 function show(){
  if(doc.hidden||!asleep)return;
  asleep=false;
  if(session){if(session.ordinaryScope!==scope())exit();else void session.client?.resume()}
  else refresh()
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
  captured.client=confirmedBusPanel({endpoint:isolatedMotionPath,freePilot:true,recheckConflict:true,
   scope:()=>session===captured&&scope()===expected?identity:null,container:panel,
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
