// Separate optional UI; never loaded by the current ordinary city entry.
// Only trusted isolated bootstrap passes a signed capability and transport.
// No old or new live endpoint string, credentials, or coordinate mutation.
const DOMAIN='isolated-route-walk-v1',enc=new TextEncoder();
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'=='),x=>x.charCodeAt(0));
const key=s=>typeof s==='string'&&s.length>0&&s.length<=160;
const terminal=new Set(['completed','stopped','conflict','timeout','blocked','uncertain']);
const active=new Set(['active','paused','awaiting-auth']);
export function encodeIsolatedRouteWalkCapability(p){
 if(!p||Object.keys(p).length!==6||p.scope!==DOMAIN||!key(p.capabilityId)||!key(p.plotId)||
  !Array.isArray(p.targets)||!p.targets.length||p.targets.length>32||new Set(p.targets.map(t=>t.id)).size!==p.targets.length||
  !p.targets.every(t=>Object.keys(t).length===2&&key(t.id)&&key(t.label))||!Number.isSafeInteger(p.issuedRealMs)||!Number.isSafeInteger(p.expiresRealMs)||
  p.expiresRealMs<=p.issuedRealMs||p.expiresRealMs-p.issuedRealMs>60000)throw Error('invalid-isolated-capability');
 return enc.encode(JSON.stringify([DOMAIN,p.capabilityId,p.plotId,p.targets.map(t=>[t.id,t.label]),p.issuedRealMs,p.expiresRealMs]));
}
export async function mountIsolatedRouteWalkUI({host,capability,publicKey,transport,paint,document=globalThis.document,now=Date.now}={}){
 const p=capability?.payload;
 try{
  if(!host||!document||typeof transport!=='function'||typeof paint!=='function'||publicKey?.type!=='public'||publicKey.algorithm?.name!=='Ed25519'||
   !/^[A-Za-z0-9_-]{86}$/.test(capability?.signature??'')||!await crypto.subtle.verify('Ed25519',publicKey,decode(capability.signature),encodeIsolatedRouteWalkCapability(p))||
   now()<p.issuedRealMs||now()>=p.expiresRealMs)return null;
 }catch{return null}
 const panel=document.createElement('section'),label=document.createElement('p'),select=document.createElement('select'),steps=document.createElement('input'),start=document.createElement('button'),pause=document.createElement('button'),resume=document.createElement('button'),stop=document.createElement('button'),refresh=document.createElement('button');
 panel.setAttribute('data-isolated-route-walk',DOMAIN);label.textContent='隔离实走 · 仅已授权室内目的地';
 for(const t of p.targets){const option=document.createElement('option');option.value=t.id;option.textContent=t.label;select.append(option)}
 steps.type='number';steps.min='1';steps.max='64';steps.value='4';start.textContent='开始连续步行';pause.textContent='暂停';resume.textContent='继续';stop.textContent='终止';refresh.textContent='核对当前位置';
 panel.append(label,select,steps,start,pause,resume,stop,refresh);host.append(panel);
 let alive=true,busy=false,current=null,timer=null,uncertain=false,lastSeq=-1,serial=0;
 const valid=()=>alive&&!document.hidden&&now()<p.expiresRealMs;
 const clear=()=>{if(timer!==null){clearTimeout(timer);timer=null}};
 function controls(){
  const working=current&&active.has(current.state);
  start.disabled=!valid()||busy||uncertain||working;select.disabled=steps.disabled=start.disabled;
  pause.disabled=!valid()||busy||uncertain||current?.state!=='active';resume.disabled=!valid()||busy||uncertain||!['paused','awaiting-auth'].includes(current?.state);
  stop.disabled=!valid()||busy||uncertain||!working;refresh.disabled=!valid()||busy;
 }
 function apply(v,read){
  if(!v?.ok){if(read&&v?.status===404){current=null;uncertain=false;label.textContent='隔离实走 · 无当前任务';return}
   uncertain=true;label.textContent='未确认状态；请重新核对，不会自动重试';return}
  if(v.scope!==DOMAIN||v.formalMutationEligible!==false||!key(v.jobId)||!p.targets.some(t=>t.id===v.target)||!active.has(v.state)&&!terminal.has(v.state)||
   !Number.isSafeInteger(v.seq)||v.seq<0||!Number.isSafeInteger(v.completed)||!Number.isSafeInteger(v.requested)||v.completed<0||v.completed>v.requested||
   !Number.isFinite(v.x)||!Number.isFinite(v.y)||v.room!==p.plotId+':1'){uncertain=true;label.textContent='服务端证据不匹配';return}
  if(current&&v.jobId===current.jobId&&v.seq<current.seq)return;
  current=v;uncertain=false;label.textContent='隔离实走 · '+(v.state==='completed'?(v.atTarget===true?'已到达':'本批步数完成') : v.state)+' '+v.completed+'/'+v.requested;
  if(v.cursorCurrent===true&&v.seq>=lastSeq){lastSeq=v.seq;paint({room:v.room,x:v.x,y:v.y,confirmed:true})}
 }
 async function call(intent){
  if(!valid()||busy)return;busy=true;clear();controls();const requestId=++serial;
  try{const v=await transport(intent);if(alive&&requestId===serial&&valid())apply(v,!intent)}catch{uncertain=true;label.textContent='请求未确认；请重新核对，不自动重试'}
  finally{busy=false;controls();if(valid()&&!uncertain&&current?.state==='active')timer=setTimeout(()=>call(null),900)}
 }
 start.addEventListener('click',()=>{const n=Number(steps.value);if(Number.isSafeInteger(n)&&n>=1&&n<=64&&p.targets.some(t=>t.id===select.value))call({op:'start',requestId:crypto.randomUUID(),target:select.value,steps:n})});
 for(const [button,op] of [[pause,'pause'],[resume,'resume'],[stop,'stop']])button.addEventListener('click',()=>{if(current)call({op,jobId:current.jobId})});
 refresh.addEventListener('click',()=>call(null));
 const visible=()=>{clear();serial++;uncertain=true;controls();if(!document.hidden)label.textContent='回到前台；请核对当前任务'};
 document.addEventListener('visibilitychange',visible);controls();
 // Initial GET observation only. No automatic start/resume.
 await call(null);
 return Object.freeze({panel,close(){alive=false;serial++;clear();document.removeEventListener('visibilitychange',visible);panel.remove()},state:()=>current});
}
