// One isolated lake panel, on the same separate world and life as the transit
// pilot. Never read or write ordinary map coordinates, saves or credentials.
import {boundedMotionReply} from './city2d-confirmed-bus.js';
import {coreI,coreJ,streetTop} from './city2d-grid.js';
import {width} from './city2d-region.js';
export const isolatedLakePath='/api/world/world63/isolated-motion-v1/lake';
const domain='isolated-motion-v1',hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const identity=s=>s?.worldDomain===domain&&hex(s.pilotScope)?s.pilotScope:null;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const meterOk=m=>m===null||m&&integer(m.value)&&integer(m.max)&&m.max>0&&m.value<=m.max;
// The current server patrol implements exactly this known park, not every
// map lake. The server coordinate must also belong to its designated tile.
const inPilotPark=s=>s.x>=(coreI+1)*width&&s.x<(coreI+2)*width&&
 s.y>=streetTop(coreJ+1)&&s.y<streetTop(coreJ+2);
// A shoreline start is a separate QA fixture, never inferred from the live
// coordinate or a successful POST. Only render the fresh scoped GET receipt
// from the protected same-origin gateway (signature verification is upstream).
function shoreOriginLabel(o){
 if(o?.kind!=='QA_SHORE_START_NOT_BIRTH_NOT_TRAVEL'||!integer(o.x)||!integer(o.y)||!inPilotPark(o)||
    typeof o.receipt!=='string'||!/^qa-shore-start:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(o.receipt))return '';
 return '隔离试点起点：湖岸 '+o.x+', '+o.y+'（服务器已核实；不是角色出生点，也不是步行或乘车抵达记录）。';
}
const approachDirs={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]};
function approachOk(s){
 const a=s.approach,d=approachDirs[a?.direction];
 return s.zone==='dry'&&a&&d&&integer(a.distance)&&a.distance>0&&a.distance<=12&&
  !inPilotPark(s)&&inPilotPark({x:s.x+d[0]*a.distance,y:s.y+d[1]*a.distance});
}
const statusOk=s=>s?.ok===true&&integer(s.sequence)&&integer(s.x)&&integer(s.y)&&
 (inPilotPark(s)&&s.approach==null||approachOk(s))&&
 ['dry','shore','deep'].includes(s.zone)&&typeof s.running==='boolean'&&typeof s.assisting==='boolean'&&
 s.condition&&meterOk(s.condition.health)&&meterOk(s.condition.shield)&&typeof s.condition.swimTrained==='boolean';
const headers={'X-Xile-Map-Mode':'national-63'};
const options=(signal,expected,msg)=>({method:msg?'POST':'GET',credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',
 signal,headers:{...headers,...(expected?{'X-Xile-Pilot-Scope':expected}:{}),...(msg?{'Content-Type':'application/json'}:{})},
 ...(msg?{body:JSON.stringify(msg)}:{})});
const text=m=>m?m.value+' / '+m.max:'未核实';
const zoneName={dry:'岸上',shore:'浅水',deep:'深水'};
const repeat=e=>e?.repeat===true||Number.isFinite(e?.detail)&&e.detail>1;

// Both optional entry probes address the same serial regional owner. A
// second concurrent admission GET can report owner-busy and hide a valid
// entry. Queue only these read-only admissions; actions are never queued.
export function serializeIsolatedAdmission(request=fetch){
 let tail=Promise.resolve();
 return (url,opts)=>{
  if(opts.method!=='GET'||opts.headers?.['X-Xile-Pilot-Scope'])return request(url,opts);
  const next=tail.then(()=>{
   if(opts.signal?.aborted)throw new Error('admission canceled');
   return request(url,opts)
  });
  tail=next.catch(()=>{});return next
 }
}

export function installIsolatedLakeUI({host,scope,canEnter,paint,request=fetch,
 schedule=setTimeout,cancel=clearTimeout,onExit=()=>{}}){
 const doc=host.ownerDocument;
 const el=(tag,label)=>{const e=doc.createElement(tag);if(label)e.textContent=label;return e};
 const button=label=>{const b=el('button',label);b.type='button';return b};
 const entry=button('隔离世界 · 水域试点');entry.hidden=true;host.append(entry);
 const dialog=el('dialog');dialog.setAttribute('aria-label','独立隔离世界水域试点');
 dialog.style.cssText='width:min(94vw,640px);max-height:92dvh;overflow:auto;padding:12px;box-sizing:border-box';
 const title=el('h2','独立隔离世界 · 非致死水域试点');
 const explain=el('p','仅开放当前核准的独立试点公园，必须有服务端已有脚点才能进入，不传送。不影响普通世界角色、资产和位置。离开或隐藏界面不会发出新的动作；已接受的服务器移动与返岸救援仍可在本次有界任务内继续。');
 const canvas=el('canvas');canvas.width=480;canvas.height=320;canvas.style.cssText='width:100%;height:auto;display:block;background:#dfeddc';
 canvas.setAttribute('aria-label','隔离世界水域确认的位置');
 const position=el('output');position.setAttribute('aria-live','polite');
 const origin=el('p');origin.hidden=true;
 const stats=el('div'),health=el('output'),healthBar=el('meter'),shield=el('output'),shieldBar=el('meter'),stamina=el('output','耐力：服务器尚未提供数值');
 healthBar.setAttribute('aria-label','生命值');shieldBar.setAttribute('aria-label','护盾值');
 const training=el('output'),message=el('p');message.setAttribute('role','status');
 stats.append(health,healthBar,shield,shieldBar,stamina,training);
 for(const label of [health,shield,stamina,training])label.style.display='block';
 const motion=el('div'),directions=[];
 for(const [direction,label] of [['west','西 ←'],['north','北 ↑'],['south','南 ↓'],['east','东 →'],['hold','原地停步']]){
  const b=button(label);directions.push([direction,b]);motion.append(b)
 }
 const help=button('请求返岸救援'),stop=button('停止本次水域操控'),check=button('重新核对位置与状态'),close=button('离开隔离水域（不写回普通地图）');
 dialog.append(title,explain,canvas,position,origin,stats,message,motion,help,stop,check,close);doc.body.append(dialog);
 let admission=null,checked,probe=null,life=null,state=null,asleep=!!doc.hidden,flight=null,timer=null;
 function clearTimer(){if(timer!==null){cancel(timer);timer=null}}
 function controls(){
  const ready=!!life&&!!state&&dialog.open&&!asleep&&!doc.hidden&&!flight;
  for(const [direction,b] of directions)b.disabled=!ready||state?.assisting===true||(state?.approach&&direction!==state.approach.direction);
  help.disabled=!ready||state?.zone==='dry'||(state?.assisting===true&&state?.running===true);
  help.textContent=state?.assisting===true&&!state?.running?'继续返岸救援':'请求返岸救援';
  stop.disabled=!ready||state?.running!==true;
  check.disabled=!!flight||asleep||!life;
 }
 function valueBar(bar,m){bar.hidden=!m;if(m){bar.min=0;bar.max=m.max;bar.value=m.value}}
 function render(s,detail=''){
  origin.textContent=shoreOriginLabel(s?.scenarioOrigin);origin.hidden=!origin.textContent;
  state=s;clearTimer();canvas.dataset.state=s?.zone??'unconfirmed';
  if(s){
   canvas.dataset.x=String(s.x);canvas.dataset.y=String(s.y);
   paint(canvas,s);position.textContent=zoneName[s.zone]+' · 服务器确认脚点 '+s.x+', '+s.y;
   health.textContent='生命：'+text(s.condition.health);shield.textContent='护盾：'+text(s.condition.shield);valueBar(healthBar,s.condition.health);valueBar(shieldBar,s.condition.shield);
   training.textContent=s.condition.swimTrained?'已核实游泳训练':'游泳训练未核实';
   message.textContent=detail||(s.approach?'已确认邻近公园干岸入口；仅能沿服务器核实方向步入，尚未进入水域。':s.assisting||s.condition.waterRescue==='assisted-return'?'服务器正在核对返岸救援，不保证立即抵岸。':
    s.reason==='ashore'?(s.zone==='dry'&&s.running===false&&s.assisting===false?'服务器确认已经返岸。':'服务器尚未确认本次返岸完成；请重新核对当前位置与动作状态。'):s.running?'服务器正在推进本次水域动作。':'等待你的步行、入水或救援指令。');
  }else{
   delete canvas.dataset.x;delete canvas.dataset.y;paint(canvas,null);position.textContent='当前未核实隔离水域位置';
   health.textContent='生命：未核实';shield.textContent='护盾：未核实';valueBar(healthBar,null);valueBar(shieldBar,null);training.textContent='游泳训练未核实';
   message.textContent=detail||'当前状态未核实，请重新核对；不会推定受伤或返回岸上。'
  }
  controls();
  const current=life;
  if(s?.running&&dialog.open&&!asleep&&!doc.hidden)timer=schedule(()=>{
   timer=null;if(life===current&&!asleep&&!doc.hidden&&dialog.open)void perform()
  },350)
 }
 function interrupt(){flight?.abort();flight=null;clearTimer()}
 function leave(){
  if(!life&&!dialog.open)return;
  const wasOpen=dialog.open;life=null;interrupt();render(null);
  if(wasOpen)dialog.close();onExit()
 }
 function revoke(current){
  if(life!==current)return;admission=null;entry.hidden=true;leave()
 }
 close.onclick=leave;dialog.addEventListener('close',leave);
 const sample=(parent,expected,msg)=>boundedMotionReply(parent,async signal=>{
  const r=await request(isolatedLakePath,options(signal,expected,msg));
  if(signal.aborted)return null;
  let data;try{data=await r.json()}catch{return {status:r.status,data:null}}
  return {status:r.status,data}
 });
 function refresh(force=false){
  const ordinary=scope();
  if(life&&life.ordinary!==ordinary)leave();
  if(asleep||doc.hidden||life||(!force&&checked===ordinary))return;
  probe?.abort();checked=ordinary;entry.hidden=true;admission=null;
  if(!hex(ordinary))return;
  const token=new AbortController();probe=token;
  void sample(token.signal,null).then(r=>{
   if(probe!==token||token.signal.aborted||scope()!==ordinary||asleep||doc.hidden)return;
   const id=r?.status===200&&statusOk(r.data)?identity(r.data):null;
   admission=id;entry.hidden=!id
  }).catch(()=>{});
 }
 // The expected identity is a precondition, not an alternate credential.
 // Only the signed gateway can return a frame. 202 acknowledges an intent,
 // not a position. Always follow with a read; never estimate a move.
 async function perform(msg=null,opening=false){
  const current=life;if(!current||flight||asleep||doc.hidden||current.ordinary!==scope())return false;
  const token=new AbortController();flight=token;controls();clearTimer();
  const valid=()=>life===current&&flight===token&&!token.signal.aborted&&!doc.hidden&&!asleep&&scope()===current.ordinary;
  const failClosed=r=>[401,403,404].includes(r?.status)||r?.status>=200&&r.status<300&&identity(r.data)!==current.identity;
  try{
   let rejection=null;
   if(msg){
    const r=await sample(token.signal,current.identity,msg);if(!valid())return false;
    if(failClosed(r)){revoke(current);return false}
    if(r?.status!==200&&r?.status!==202||r?.data?.ok!==true)rejection='操作未获确认；已重新读取服务器状态，不自动重试。';
   }
   const fresh=await sample(token.signal,current.identity);if(!valid())return false;
   if(failClosed(fresh)){revoke(current);return false}
   if(fresh?.status!==200||!statusOk(fresh.data)||identity(fresh.data)!==current.identity){
    if(opening||fresh?.status===409){revoke(current);return false}
    render(null,'服务器当前未确认水域状态；请重新核对。');return false
   }
   render(fresh.data,rejection??'');return !rejection
  }catch{if(valid()){if(opening)revoke(current);else render(null)}return false}
  finally{if(flight===token){flight=null;controls()}}
 }
 function command(op,direction){
  if(!state||flight||asleep||doc.hidden||!dialog.open)return false;
  if(op==='steer'&&(state.assisting||state.approach&&direction!==state.approach.direction)||op==='help'&&(state.zone==='dry'||state.assisting&&state.running)||op==='disconnect'&&!state.running)return false;
  return perform({op,...(direction?{direction}:{}),sequence:state.sequence})
 }
 for(const [direction,b] of directions)b.onclick=e=>!repeat(e)&&command('steer',direction);
 help.onclick=e=>!repeat(e)&&command('help');stop.onclick=e=>!repeat(e)&&command('disconnect');
 check.onclick=()=>dialog.open?perform():false;
 entry.onclick=async()=>{
  const ordinary=scope(),expected=admission;
  if(entry.hidden||!hex(ordinary)||!hex(expected)||life||asleep||doc.hidden||!canEnter())return false;
  const current={ordinary,identity:expected};life=current;
  if(!await perform(null,true)||life!==current||asleep||doc.hidden||!canEnter()){if(life===current)leave();return false}
  dialog.showModal();render(state);return true
 };
 function hide(){
  if(asleep)return;asleep=true;probe?.abort();interrupt();
  if(life&&dialog.open)render(null,'返回前台后重新核对；服务器可能仍在运行本次任务。');
  else{leave();checked=undefined;entry.hidden=true;admission=null}
 }
 function show(){
  if(doc.hidden||!asleep)return;asleep=false;
  if(life){if(life.ordinary!==scope())leave();else void perform()}
  else refresh(true)
 }
 doc.addEventListener('visibilitychange',()=>doc.hidden?hide():show());
 doc.defaultView?.addEventListener('pagehide',hide);doc.defaultView?.addEventListener('pageshow',show);
 return {refresh,active:()=>dialog.open,close:leave}
}
