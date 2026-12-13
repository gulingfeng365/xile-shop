(() => {
  'use strict';
  const enter=document.getElementById('legacy-enter'),view=document.getElementById('exp-view');
  const status=document.getElementById('legacy-status'),panel=document.getElementById('legacy-panel');
  if(!enter||!view||!status||!panel)return;
  let launched=false,requested=false;
  document.addEventListener('fullscreenchange',()=>{
    if(launched&&document.fullscreenElement!==view)location.replace('/explore-legacy');
  });
  enter.addEventListener('click',async()=>{
    if(requested)return;requested=true;enter.disabled=true;
    view.hidden=false;
    try{
      if(!document.fullscreenEnabled||!view.requestFullscreen)throw Error('fullscreen unavailable');
      await view.requestFullscreen();
      if(document.fullscreenElement!==view)throw Error('fullscreen not entered');
    }catch{
      view.hidden=true;requested=false;enter.disabled=false;
      status.textContent='未进入全屏，旧版场景没有加载。可返回地图。';return;
    }
    launched=true;panel.hidden=true;
    try{
      for(const descriptor of document.querySelectorAll('script[data-xile-fullscreen-src]')){
        if(document.fullscreenElement!==view)return;
        await new Promise((ok,fail)=>{
          const s=document.createElement('script');
          s.src=descriptor.dataset.xileFullscreenSrc;s.async=false;
          s.onload=ok;s.onerror=fail;document.head.append(s);
        });
      }
    }catch{
      launched=false;
      if(document.fullscreenElement===view)await document.exitFullscreen().catch(()=>{});
      location.replace('/explore-legacy');
    }
  });
})();
