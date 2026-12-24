// Optional, explicit isolated-session management. Never read the ordinary
// session cookie, expose the isolated HttpOnly cookie, store a code, or
// transmit it outside the same-origin managed-session endpoint.
export const isolatedSessionPath='/api/world/world63/isolated-motion-v1/session';
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validOrdinary=s=>hex(s);
function sessionRequest(request,body){
 return request(isolatedSessionPath,{method:'POST',credentials:'same-origin',mode:'same-origin',
  redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
  body:JSON.stringify(body)})
}
export function installIsolatedLoginUI({enabled=false,host,scope,canEnter,request=fetch,
 onChange=()=>{}}={}){
 if(enabled!==true||!host||typeof scope!=='function'||typeof canEnter!=='function')return null;
 const doc=host.ownerDocument,el=(tag,label)=>{const e=doc.createElement(tag);if(label)e.textContent=label;return e};
 const button=label=>{const b=el('button',label);b.type='button';return b};
 const entry=button('独立试点登录 / 退出');entry.hidden=true;host.append(entry);
 const dialog=el('dialog');dialog.setAttribute('aria-label','独立试点会话');
 dialog.style.cssText='width:min(92vw,460px);max-height:90dvh;overflow:auto;padding:16px;box-sizing:border-box';
 const heading=el('h2','独立试点会话');
 const notice=el('p','使用管理员单独签发、两分钟内有效的一次性登录码。此操作只认证独立试点身份，不登录、退出或改变普通账户。');
 const form=el('form');form.autocomplete='off';
 const label=el('label','一次性登录码');
 const input=el('input');input.type='password';input.autocomplete='off';input.autocapitalize='off';input.spellcheck=false;input.maxLength=64;
 input.setAttribute('aria-label','一次性隔离试点登录码');
 label.append(input);form.append(label);
 const submit=el('button','登录隔离试点');submit.type='submit';form.append(submit);
 const logout=button('退出独立试点会话'),close=button('返回普通地图');
 const status=el('p');status.setAttribute('role','status');
 dialog.append(heading,notice,form,status,logout,close);doc.body.append(dialog);
 let local=null,pending=false,hidden=!!doc.hidden,changedInBackground=false;
 const clear=()=>{input.value=''};
 const controls=()=>{input.disabled=submit.disabled=logout.disabled=pending||hidden||doc.hidden};
 function closeView(){clear();if(dialog.open)dialog.close()}
 close.onclick=closeView;dialog.addEventListener('close',clear);
 function refresh(){
  const ordinary=scope(),valid=validOrdinary(ordinary);
  if(local!==ordinary){clear();closeView();local=ordinary;status.textContent=''}
  entry.hidden=!valid;entry.disabled=pending||hidden||doc.hidden;controls();
 }
 function inform(){if(hidden||doc.hidden){changedInBackground=true;return}try{onChange()}catch{}}
 async function post(body){
  if(pending||hidden||doc.hidden||!dialog.open||!validOrdinary(scope())||scope()!==local)return false;
  const captured=local;pending=true;controls();entry.disabled=true;
  status.textContent=body.op==='exchange'?'正在核对一次性登录码…':'正在退出独立试点会话…';
  try{
   const r=await sessionRequest(request,body);
   const data=await r.json().catch(()=>null);
   const success=r.status===200&&data?.ok===true&&
    (body.op==='logout'||typeof data.expiresAt==='string'&&Number.isFinite(Date.parse(data.expiresAt))&&Date.parse(data.expiresAt)>Date.now());
   // The browser manages the HttpOnly cookie. Even if the modal was closed,
   // the accepted operation may have changed it. Re-read actual authority.
   if(captured===scope()&&local===captured){
    if(success){
     status.textContent=body.op==='exchange'?'独立试点登录成功。':'已退出独立试点，普通账号保持登录。';
     closeView()
    }else status.textContent=body.op==='exchange'?'登录码未获确认，可能已使用、过期或无效。请重新获取。':'独立会话未获确认，请重新核对。'
   }
   inform();return success
  }catch{
   if(captured===scope()&&local===captured)status.textContent='请求未获确认，请重新核对独立试点状态，不会自动重试。';
   inform();return false
  }finally{pending=false;refresh()}
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const code=input.value.trim();clear();
  if(pending||hidden||doc.hidden||!dialog.open)return;
  if(!hex(code)){status.textContent='请输入管理员签发的64位一次性登录码。';return}
  // No name/value attribute or persisted state. Clear before any network
  // request; the code only exists in this explicit request body.
  void post({op:'exchange',code})
 });
 logout.onclick=()=>{clear();return post({op:'logout'})};
 entry.onclick=()=>{
  refresh();
  if(entry.hidden||entry.disabled||!canEnter()||dialog.open)return false;
  clear();status.textContent='';dialog.showModal();controls();return true
 };
 function hide(){if(hidden)return;hidden=true;clear();closeView();controls();entry.disabled=true}
 function show(){
  if(doc.hidden||!hidden)return;hidden=false;refresh();
  if(changedInBackground){changedInBackground=false;inform()}
 }
 doc.addEventListener('visibilitychange',()=>doc.hidden?hide():show());
 doc.defaultView?.addEventListener('pagehide',hide);doc.defaultView?.addEventListener('pageshow',show);
 refresh();
 return {refresh,active:()=>dialog.open,close:closeView}
}
