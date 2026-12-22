// Opt-in, same-origin adapter for the private bus service. No storage,
// client-supplied coordinates, speculative movement or replay on reconnect.
const routeKey=s=>typeof s==='string'&&/^apricot-city-v2\/[1-8]\/\d{1,2}(?:\/back)?$/.test(s);
const str=v=>typeof v==='string'&&!!v.trim();
function normalize(r){
 if(r?.ok!==true)return null;
 const {state,seq,route,from,to,x,y,leaseId,vehicleId,cycle}=r;
 const foot=state==='walking'||state==='waiting';
 if(!foot&&state!=='riding'&&state!=='awaiting-exit')return null;
 const point={ok:true,state};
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
  Object.assign(point,{leaseId,vehicleId,cycle})
 }
 if(!routeKey(route)||!str(from)||!str(to)||from===to)return null;
 return Object.assign(point,{route,from,to})
}
export function confirmedBusClient({endpoint,scope,render,request=fetch}){
 if(typeof endpoint!=='string'||!/^\/[A-Za-z0-9/_-]+$/.test(endpoint)||endpoint.includes('//'))throw Error('same-origin path required');
 const owner=scope();
 let current=null,seat=null,paused=false,closed=false,controller=null;
 const valid=()=>!closed&&str(owner)&&owner===scope();
 function clear(){
  if(closed)return;
  closed=true;controller?.abort();current=seat=null;render(null,'closed')
 }
 function emit(state,phase){
  if(!valid()){clear();return false}
  current=state&&Object.freeze(state);
  render(current,phase);return phase==='ready'
 }
 function suspend(){
  if(closed||paused)return;
  paused=true;
  controller?.abort();controller=null;
  emit(null,'paused')
 }
 async function send(intent=null){
  if(!valid()){clear();return false}
  if(paused||controller)return false;
  const active=controller=new AbortController();
  const previous=seat;
  try{
   emit(current,'checking');
   if(!valid()){clear();return false}
   const read=async body=>{
    const res=await request(endpoint,{credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',
     signal:active.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{method:'GET'})});
    if(active.signal.aborted)return null;
    if(res.status===401||res.status===403){clear();return null}
    if(!res.ok)return null;
    return res.json()
   };
   let raw=await read(intent);
   if(active.signal.aborted)return false;
   if(!valid()){clear();return false}
   if(raw?.ok===true&&intent?.op==='step')raw=await read(null);
   if(active.signal.aborted)return false;
   const next=normalize(raw);
   if(!next)return emit(null,'recheck');
   if(previous?.leaseId&&next.leaseId&&['leaseId','vehicleId','cycle','route','from','to'].some(k=>previous[k]!==next[k]))
    return emit(null,'recheck');
   if(previous?.state==='awaiting-exit'&&next.state==='riding')return emit(null,'recheck');
   // Keep the last verified seat across failed reads, never the door permission.
   seat=next.leaseId?next:null;
   return emit(next,'ready')
  }catch{return !active.signal.aborted&&emit(null,'recheck')}
  finally{if(controller===active)controller=null}
 }
 const use=(state,make)=>{
  if(!valid()){clear();return false}
  return !controller&&current?.state===state&&send(make(current))
 };
 return {
  read:()=>send(),close:clear,suspend,
  resume:()=>{if(!paused||closed)return false;paused=false;return send()},
  step:direction=>['east','west','north','south'].includes(direction)&&
   use(current?.state==='waiting'?'waiting':'walking',s=>({op:'step',direction,sequence:s.seq+1})),
  wait:route=>routeKey(route)&&use('walking',s=>({op:'wait',route,sequence:s.seq+1})),
  advance:()=>send({op:'advance'}),
  // Only a fresh open-door status may enable explicit free pilot boarding.
  // Paid lines need a separate, freshly accepted quote and atomic fare call.
  boardFree:()=>current?.doorOpen===true&&use('waiting',s=>({op:'board',route:s.route,sequence:s.seq}))
 }
}
export function confirmedBusPanel({container,onPosition,freePilot=false,...options}){
 const doc=container.ownerDocument;
 const note=doc.createElement('p'),action=doc.createElement('button'),check=doc.createElement('button');
 note.setAttribute('role','status');action.type=check.type='button';
 check.textContent='核对乘车状态';action.textContent='上车';action.hidden=true;
 container.replaceChildren(note,action,check);
 let needsFrame=false;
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
  needsFrame=phase==='ready'&&['waiting','riding','awaiting-exit'].includes(s?.state);
  action.hidden=!freePilot||phase!=='ready'||s?.state!=='waiting'||!s.doorOpen;
  check.disabled=phase==='checking'||phase==='closed';
  if(phase==='paused'){check.disabled=true;note.textContent='返回后重新核对行程';onPosition(null);return}
  if(phase==='closed'){detach();container.replaceChildren();onPosition(null);return}
  if(phase==='checking'){note.textContent='正在核对乘车状态…';return}
  if(!s){note.textContent='未确认当前行程，请重新核对。';onPosition(null);return}
  note.textContent=s.state==='walking'?(s.stop?'已下车 · '+s.stop:'步行中'):
   s.state==='waiting'?s.from+' → '+s.to+(s.doorOpen?' · 车门已开':' · 等候车辆停稳开门'):
   s.state==='riding'?'乘车中 · 下一站 '+s.to:'等待安全下车 · '+s.to;
  onPosition(s)
 }});
 check.onclick=()=>needsFrame?client.advance():client.read();
 action.onclick=()=>freePilot&&client.boardFree();
 doc.addEventListener?.('visibilitychange',visibility);
 win?.addEventListener('pagehide',hide);
 win?.addEventListener('pageshow',show);
 if(doc.hidden)hide();
 return client
}
