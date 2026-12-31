// Opt-in, same-origin adapter for the private bus service. No storage,
// client-supplied coordinates, speculative movement or replay on reconnect.
const routeKey=s=>typeof s==='string'&&/^apricot-city-v2\/[1-8]\/\d{1,2}(?:\/back)?$/.test(s);
const str=v=>typeof v==='string'&&!!v.trim();
function normalize(r){
 if(r?.ok!==true)return null;
 const {state,seq,route,from,to,x,y,leaseId,vehicleId,cycle}=r;
 const foot=state==='walking'||state==='waiting';
 if(!foot&&state!=='riding'&&state!=='awaiting-exit')return null;
 const independent=r.clockDomain==='isolated-independent-d1-wall-v1';
 const caps=independent?Object.freeze({walk:r.pilotCapabilities?.walk!==false,
  wait:r.pilotCapabilities?.wait===true,board:r.pilotCapabilities?.board===true,
  advance:r.pilotCapabilities?.advance===true,place:r.pilotCapabilities?.place===true,
  lake:r.pilotCapabilities?.lake===true,continuousWalk:r.pilotCapabilities?.walk===true&&r.pilotCapabilities?.continuousWalk===true}):null;
 const point={ok:true,state,...(independent?{clockDomain:r.clockDomain,pilotCapabilities:caps}:{})};
 if(state!=='awaiting-exit'){
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  Object.assign(point,{x,y})
 }
 if(foot){
  if(!Number.isSafeInteger(seq)||seq<0)return null;
  point.seq=seq;
  if(state==='walking'){
   if(str(r.stop))point.stop=r.stop;
   return point
  }
  point.doorOpen=r.doorOpen===true
 }else{
  if(!str(leaseId)||!str(vehicleId)||!Number.isSafeInteger(cycle))return null;
  Object.assign(point,{leaseId,vehicleId,cycle,...(str(r.seatId)?{seatId:r.seatId}:{})})
 }
 if(!routeKey(route)||!str(from)||!str(to)||from===to)return null;
 return Object.assign(point,{route,from,to})
}
// Cover both response headers and JSON decoding. Abort also invalidates
// transports that finish after the timer, a scope change or a hidden page.
export async function boundedMotionReply(parent,read){
 if(parent.aborted)throw Error('movement suspended');
 const child=new AbortController();
 let stop;
 const cancelled=new Promise((_,reject)=>{
  stop=()=>{child.abort();reject(Error('movement read interrupted'))}
 });
 parent.addEventListener('abort',stop,{once:true});
 const timer=setTimeout(stop,10000);
 try{return await Promise.race([read(child.signal),cancelled])}
 finally{clearTimeout(timer);parent.removeEventListener('abort',stop)}
}
export function confirmedBusClient({endpoint,scope,render,request=fetch,recheckConflict=false,validateFoot=()=>true}){
 if(typeof endpoint!=='string'||!/^\/[A-Za-z0-9/_-]+$/.test(endpoint)||endpoint.includes('//'))throw Error('same-origin path required');
 const owner=scope();
 let current=null,seat=null,foot=null,paused=false,closed=false,controller=null,unplaced=false;
 const valid=()=>!closed&&str(owner)&&owner===scope();
 function clear(){
  if(closed)return;
  closed=true;controller?.abort();current=seat=foot=null;unplaced=false;render(null,'closed')
 }
 function emit(state,phase){
  if(!valid()){clear();return false}
  current=state&&Object.freeze(state);
  render(current,phase);return phase==='ready'
 }
 function suspend(){
  if(closed||paused)return;
  paused=true;unplaced=false;
  controller?.abort();controller=null;
  emit(null,'paused')
 }
 async function send(intent=null){
  if(!valid()){clear();return false}
  if(paused||controller)return false;
  const active=controller=new AbortController();
  const previous=seat;
  try{
   unplaced=false;emit(current,'checking');
   if(!valid()){clear();return false}
   const read=body=>boundedMotionReply(active.signal,async signal=>{
    const res=await request(endpoint,{credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',
     signal,headers:{'X-Xile-Map-Mode':'national-63',...(body?{'Content-Type':'application/json'}:{})},
     ...(body?{method:'POST',body:JSON.stringify(body)}:{method:'GET'})});
    if(signal.aborted)return null;
    if(res.status===401||res.status===403||res.status===404){clear();return null}
    if(!res.ok){
     // A rejected isolated mutation never proves a position. A new signed
     // GET is required before restoring controls or showing a footpoint.
     if(body&&recheckConflict&&res.status===409)return {conflict:true};
     // The server can explicitly identify the unplaced starting state. No
     // initial location can be invented, and a 503 never means unplaced.
     if(!body&&res.status===409){
      const error=await res.json();
      if(error?.code==='position-not-established')return {unplaced:true}
     }
     return null
    }
    return res.json()
   });
   let raw=await read(intent);
   const conflict=raw?.conflict===true;
   if(active.signal.aborted)return false;
   if(!valid()){clear();return false}
   if(conflict||raw?.ok===true&&['step','place'].includes(intent?.op))raw=await read(null);
   if(active.signal.aborted)return false;
   if(!valid()){clear();return false}
   // A transient/stale missing-position response cannot erase a committed foot.
   if(raw?.unplaced&&!seat){if(foot)return emit(null,'recheck');unplaced=true;return emit(null,'unplaced')}
   const next=normalize(raw);
   if(!next)return emit(null,'recheck');
   if(previous?.leaseId&&next.leaseId&&(['leaseId','vehicleId','cycle','route','from','to'].some(k=>previous[k]!==next[k])||previous.seatId&&previous.seatId!==next.seatId))
    return emit(null,'recheck');
   if(previous?.state==='awaiting-exit'&&next.state==='riding')return emit(null,'recheck');
   // Retain observed foot cursor through transient failure and visibility changes.
   if(!next.leaseId&&foot&&(next.seq<foot.seq||next.seq===foot.seq&&['state','x','y','route','from','to'].some(k=>next[k]!==foot[k])))return emit(null,'recheck');
   // Check the job floor before committing. A conflicting point must not
   // poison the same-sequence check for the subsequent corrected reply.
   if(!next.leaseId&&!validateFoot(next))return emit(null,'recheck');
   foot=next.leaseId?null:next;
   // Keep the last verified seat across failed reads, never the door permission.
   seat=next.leaseId?next:null;
   return emit(next,conflict?'blocked':'ready')
  }catch{return !active.signal.aborted&&emit(null,'recheck')}
  finally{if(controller===active)controller=null}
 }
 const use=(state,make)=>{
  if(!valid()){clear();return false}
  return !controller&&current?.state===state&&send(make(current))
 };
 return {
  read:()=>send(),close:clear,suspend,
  place:()=>unplaced&&!seat&&!closed&&!paused&&!controller&&send({op:'place'}),
  resume:()=>{if(!paused||closed)return false;paused=false;return send()},
  step:direction=>['east','west','north','south'].includes(direction)&&
   current?.pilotCapabilities?.walk!==false&&use(current?.state==='waiting'?'waiting':'walking',s=>({op:'step',direction,sequence:s.seq+1})),
  wait:route=>routeKey(route)&&current?.pilotCapabilities?.wait!==false&&use('walking',s=>({op:'wait',route,sequence:s.seq+1})),
  advance:()=>current?.pilotCapabilities?.advance!==false&&['waiting','riding','awaiting-exit'].includes(current?.state)&&send({op:'advance'}),
  // Only a fresh open-door status may enable explicit free pilot boarding.
  // Paid lines need a separate, freshly accepted quote and atomic fare call.
  boardFree:()=>current?.pilotCapabilities?.board!==false&&(current?.doorOpen===true||!!current?.clockDomain&&current?.pilotCapabilities?.board===true)&&use('waiting',s=>({op:'board',route:s.route,sequence:s.seq}))
 }
}
export function confirmedBusPanel({container,onPosition,freePilot=false,...options}){
 const doc=container.ownerDocument;
 const note=doc.createElement('p'),action=doc.createElement('button'),check=doc.createElement('button');
 note.setAttribute('role','status');action.type=check.type='button';
 check.textContent='核对乘车状态';action.textContent='上车';action.hidden=true;
 container.replaceChildren(note,action,check);
 let needsFrame=false,needsPlace=false;
 const win=doc.defaultView;
 const hide=()=>client.suspend();
 const show=()=>{if(!doc.hidden)client.resume()};
 const visibility=()=>doc.hidden?hide():show();
 function detach(){
  doc.removeEventListener?.('visibilitychange',visibility);
  win?.removeEventListener('pagehide',hide);
  win?.removeEventListener('pageshow',show)
 }
 const client=confirmedBusClient({...options,render(s,phase){
  needsPlace=phase==='unplaced';
  needsFrame=phase==='ready'&&s?.pilotCapabilities?.advance!==false&&['waiting','riding','awaiting-exit'].includes(s?.state);
  const canProbeBoard=!!s?.clockDomain&&s?.pilotCapabilities?.board===true;
  action.hidden=!freePilot||phase!=='ready'||s?.state!=='waiting'||(!s.doorOpen&&!canProbeBoard)||s?.pilotCapabilities?.board===false;
  action.textContent=canProbeBoard&&!s?.doorOpen?'核对并尝试上车':'上车';
  check.textContent=freePilot&&needsPlace?'登记试点出发位置':s?.clockDomain?'核对隔离世界状态':'核对乘车状态';
  check.disabled=phase==='checking'||phase==='closed';
  if(phase==='paused'){check.disabled=true;note.textContent='返回后重新核对行程';onPosition(null);return}
  if(phase==='closed'){detach();container.replaceChildren();onPosition(null);return}
  if(phase==='checking'){note.textContent='正在核对乘车状态…';return}
  if(phase==='unplaced'){note.textContent='尚无服务端试点脚点，需从已有正式出生登记开始。';onPosition(null);return}
  if(!s){note.textContent='未确认当前行程，请重新核对。';onPosition(null);return}
  if(phase==='blocked'){note.textContent='暂时无法执行此动作，已重新核对当前位置。';onPosition(s);return}
  note.textContent=s.state==='walking'?(s.stop?'已下车 · '+s.stop:s.clockDomain?'独立时钟 · 步行中':'步行中'):
   s.state==='waiting'?s.from+' → '+s.to+(s.doorOpen?' · 车门已开':' · 等候车辆停稳开门'):
   s.state==='riding'?'乘车中 · 下一站 '+s.to+(s.seatId?' · 座位 '+s.seatId:''):'等待安全下车 · '+s.to;
  onPosition(s)
 }});
 check.onclick=()=>freePilot&&needsPlace?client.place():needsFrame?client.advance():client.read();
 action.onclick=()=>freePilot&&client.boardFree();
 doc.addEventListener?.('visibilitychange',visibility);
 win?.addEventListener('pagehide',hide);
 win?.addEventListener('pageshow',show);
 if(doc.hidden)hide();
 return client
}


// This is the regional owner's only pilot path. Keep the switch explicit;
// no normal map invokes it, and no client argument can self-authorize UID,
// CID, generation, fee, coordinates, clock, seats or external coverage.
export const privateMotionPath='/api/world/world63/society/private-motion-pilot';
const scopePattern=/^[a-f0-9]{64}$/;
export function openPrivateMotionPilot(options={}){
 const {enabled=false,scope,container,onPosition}=options;
 if(enabled!==true||typeof scope!=='function'||!scopePattern.test(scope()??'')||
   !container||typeof onPosition!=='function')return null;
 return confirmedBusPanel({...options,endpoint:privateMotionPath,freePilot:true});
}
