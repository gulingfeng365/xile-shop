// Read-only visual clock. A failed first snapshot leaves the daylight preview intact.
export function streetTime(){
  let last=null,controller=null,timer=0;
  async function sync(){
    if(document.hidden||controller)return;
    const pending=controller=new AbortController();
    const timeout=setTimeout(()=>pending.abort(),7000);
    try{
      const r=await fetch('/api/world/clock',{cache:'no-store',credentials:'omit',signal:pending.signal});
      if(!r.ok)return;
      const data=await r.json();
      if(controller===pending&&data?.ok&&Number.isSafeInteger(data.worldMs)&&
         Number.isSafeInteger(data.rate)&&data.rate>0&&data.rate<=1000&&data.offsetMinutes===480){
        last={...data,when:performance.now()};
      }
    }catch{ /* retain the last known light */ }
    finally{clearTimeout(timeout);if(controller===pending)controller=null;}
  }
  function state(){
    if(!last)return null;
    return {worldMs:last.worldMs+Math.min(90000,performance.now()-last.when)*last.rate};
  }
  return {
    start(){sync();timer=setInterval(sync,60000);document.addEventListener('visibilitychange',sync);},
    stop(){clearInterval(timer);controller?.abort();controller=null;document.removeEventListener('visibilitychange',sync);},
    state, format(snapshot){
      if(!snapshot)return '';
      const date=new Date(snapshot.worldMs+28800000);
      return date.toISOString().slice(11,16);
    }
  };
}
