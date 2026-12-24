import {openPrivateMotionPilot,privateMotionPath} from './city2d-confirmed-bus.js';
import {apricotLines} from './city2d-apricot-lines.js';
const scopeId=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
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
async function admitted(request,signal){
 try{
  const r=await request(privateMotionPath,{...privateRequest,signal});
  if(r.status!==200&&r.status!==409)return false;
  const s=await r.json();
  return !signal.aborted&&(r.status===200?stateOk(s):s?.code==='position-not-established')
 }catch{return false}
}

// The ordinary map's coordinates, world-state uploads, equipment and storage
// never enter this interface. It paints only positions returned by the pilot.
export function installPrivateMotionUI({host,scope,canEnter,paint,request=fetch,
 schedule=setTimeout,cancel=clearTimeout,onExit=()=>{}}){
 const doc=host.ownerDocument;
 const element=(tag,caption)=>{const e=doc.createElement(tag);if(caption)e.textContent=caption;return e};
 const entry=element('button','私有公交试点');entry.type='button';entry.hidden=true;host.append(entry);
 const dialog=element('dialog');dialog.setAttribute('aria-label','私有区域公交试点');
 dialog.style.cssText='width:min(94vw,640px);max-height:92dvh;overflow:auto;padding:12px;box-sizing:border-box';
 const title=element('h2','杏花北苑 7 路 · 私有运动试点');
 const note=element('p','仅显示服务端确认的试点位置；不改变普通地图存档。未确认时不显示脚点。');
 const canvas=element('canvas');canvas.width=480;canvas.height=320;canvas.style.cssText='width:100%;height:auto;display:block;background:#dfeddc';
 canvas.setAttribute('aria-label','已确认的试点脚点或车辆位置');
 const position=element('output');position.setAttribute('aria-live','polite');
 const motion=element('div'),picker=element('select'),wait=element('button','在此站候车'),panel=element('section');
 picker.setAttribute('aria-label','选择真实线路方向和相邻站');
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
 const close=element('button','关闭试点（保留原座）');close.type='button';
 dialog.append(title,note,canvas,position,motion,panel,close);doc.body.append(dialog);
 let checkedScope=null,probe=null,client=null,activeScope=null,replyState=null,busy=false,timer=null,opening=false;
 const clearTimer=()=>{if(timer!==null){cancel(timer);timer=null}};
 function controls(){
  const foot=!busy&&['walking','waiting'].includes(replyState?.state)&&dialog.open&&!doc.hidden;
  for(const [,b] of directions)b.disabled=!foot;
  picker.disabled=wait.disabled=!foot||replyState?.state!=='walking'
 }
 function render(s){
  replyState=s;clearTimer();
  const confirmed=s&&Number.isFinite(s.x)&&Number.isFinite(s.y);
  canvas.dataset.state=s?.state??'unconfirmed';
  if(confirmed){
   canvas.dataset.x=String(s.x);canvas.dataset.y=String(s.y);
   paint(canvas,s);
   position.textContent=(s.state==='riding'?'服务器确认车辆位置：':'服务器确认脚点：')+s.x+', '+s.y;
  }else{
   delete canvas.dataset.x;delete canvas.dataset.y;
   paint(canvas,null);
   position.textContent=s?.state==='awaiting-exit'?'到站位置尚未安全确认，点击核对尝试下车。':'当前无已核实位置。'
  }
  controls();
  // Read an actual existing ride at human-readable intervals, not a made-up
  // timeline. A missing/denied read stops the loop until a new user check.
  if(dialog.open&&!doc.hidden&&s?.state==='riding')timer=schedule(()=>{timer=null;if(dialog.open&&!doc.hidden)void client?.read()},900)
 }
 async function run(action){
  if(busy||!client||!dialog.open||doc.hidden)return false;
  busy=true;controls();
  try{return await action()}finally{busy=false;controls()}
 }
 for(const [direction,b] of directions)b.onclick=()=>run(()=>client.step(direction));
 wait.onclick=()=>run(()=>client.wait(picker.value));
 function exit(){
  if(!client&&!dialog.open&&!opening)return;
  const old=client;client=null;activeScope=null;opening=false;clearTimer();old?.close();
  if(dialog.open)dialog.close();render(null);onExit()
 }
 close.onclick=exit;dialog.addEventListener('close',exit);
 function refresh(){
  const current=scope();
  if(activeScope&&(!scopeId(current)||activeScope!==current)){exit()}
  if(checkedScope===current)return;
  probe?.abort();checkedScope=current;entry.hidden=true;
  if(!scopeId(current))return;
  const attempt=new AbortController();probe=attempt;
  void admitted(request,attempt.signal).then(ok=>{
   if(probe===attempt&&!attempt.signal.aborted&&scope()===current)entry.hidden=!ok
  })
 }
 entry.onclick=async()=>{
  const expected=scope();
  if(entry.hidden||!scopeId(expected)||!canEnter()||opening||dialog.open||doc.hidden)return false;
  opening=true;
  let initialStatus=null;
  const observedRequest=async(url,opts)=>{
   const r=await request(url,opts);
   if(initialStatus===null){
    let data;try{data=await r.clone().json()}catch{}
    initialStatus=r.status===200&&stateOk(data)?'verified':
     r.status===409&&data?.code==='position-not-established'?'unplaced':false
   }
   return r
  };
  activeScope=expected;client=openPrivateMotionPilot({enabled:true,scope,container:panel,onPosition:render,request:observedRequest});
  if(!client){exit();return false}
  const openingClient=client;
  await openingClient.read();
  if(!initialStatus||initialStatus==='verified'&&!replyState||doc.hidden||
    activeScope!==expected||client!==openingClient||scope()!==expected||!canEnter()){
   entry.hidden=!initialStatus||initialStatus==='verified'&&!replyState;exit();return false
  }
  opening=false;dialog.showModal();render(replyState);return true
 };
 return {refresh,active:()=>dialog.open,close:exit}
}
