// A failed static import prevents city2d.js from executing at all. This
// deferred classic script runs before that module and watches only its tag.
(()=>{
 const here=document.currentScript,entry=here?.nextElementSibling;
 if(location.origin!=='https://xn--fjqs1p.shop'||location.pathname!=='/open-world'||
    entry?.tagName!=='SCRIPT'||entry.type!=='module'||entry.async||
    !entry.src.startsWith(new URL('city2d.js?',here.src).href))return;
 const box=document.getElementById('world63Loading'),note=document.getElementById('world63LoadingText');
 const initial='正在下载街区地图。';
 if(!box||!note||box.hidden||note.textContent!==initial)return;
 const key='xl:street:module-retry:v1';
 // Module evaluation has its own network recovery and may already own the
 // character. Never replay a scene, a runtime error or a pending game call.
 entry.addEventListener('load',event=>{
  if(!event.isTrusted)return;
  try{sessionStorage.removeItem(key)}catch{}
 },{once:true});
 entry.addEventListener('error',event=>{
  if(!event.isTrusted||event.target!==entry||box.hidden||note.textContent!==initial)return;
  let ready=true;
  try{
   // No timeout. A failed dependency may itself take minutes to settle.
   ready=sessionStorage.getItem(key)===null;
  }catch{ready=false}
  if(!ready){
   note.textContent='街区地图下载失败。请检查网络后重新连接。';
   return;
  }
  let timer,closed=false,last=initial;
  const show=message=>{note.textContent=last=message};
  const cleanup=()=>{
   closed=true;
   clearTimeout(timer);
   window.removeEventListener('online',schedule);
   window.removeEventListener('pagehide',cleanup);
   document.removeEventListener('visibilitychange',schedule);
  };
  function schedule(){
   clearTimeout(timer);
   if(closed||box.hidden||!box.isConnected||note.textContent!==last)return;
   if(!navigator.onLine){show('网络已断开。联网后将自动重试。');return}
   if(document.hidden){show('返回游戏后将重新下载街区地图。');return}
   const message='街区地图下载中断，正在重新连接。';
   show(message);
   timer=setTimeout(()=>{
    if(closed||box.hidden||!box.isConnected||note.textContent!==message)return;
    if(document.hidden||!navigator.onLine){schedule();return}
    cleanup();
    try{
     const stamp='1';
     sessionStorage.setItem(key,stamp);
     if(sessionStorage.getItem(key)!==stamp)throw Error();
     // The browser caches rejected module URLs for this document's lifetime.
     location.reload();
    }catch{note.textContent='街区地图下载失败，请重新连接。'}
   },1400);
  }
  window.addEventListener('pagehide',cleanup,{once:true});
  window.addEventListener('online',schedule);
  document.addEventListener('visibilitychange',schedule);
  schedule();
 },{once:true});
})();
