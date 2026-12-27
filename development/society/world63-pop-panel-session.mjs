// Embedded in each standalone panel. No dependency on worker state or globals
// other than the browser DOM. A cancelled write might already be committed.
// Return to a blank panel and require a read, never replay an action.
export function pilotSession({refresh,controls,detail,status,clear}){
 let paused=false,active=null;
 function forget(message){
  clear();
  controls.replaceChildren();
  detail.textContent='';
  status.textContent=message;
 }
 function suspend(){
  paused=true;
  const old=active;active=null;
  old?.abort();
  refresh.disabled=true;
  controls.inert=true;
  forget('已暂停。请返回后刷新核对记录。');
 }
 function resume(){
  if(!paused||document.hidden)return;
  paused=false;
  refresh.disabled=false;
  controls.inert=false;
  status.textContent='请刷新核对本次试点身份和记录。';
 }
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
 window.addEventListener('pagehide',suspend);
 window.addEventListener('pageshow',event=>{if(event.persisted)resume()});
 if(document.hidden)suspend();
 return {
  begin(){
   if(active||paused||document.hidden)return null;
   active=new AbortController();
   refresh.disabled=true;controls.inert=true;
   return active;
  },
  current(token){return active===token&&!paused&&!document.hidden},
  forget,
  finish(token){
   if(active!==token)return;
   active=null;refresh.disabled=false;controls.inert=false;
  }
 };
}
