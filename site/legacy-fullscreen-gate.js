(() => {
  'use strict';
  const enter=document.getElementById('legacy-enter'),view=document.getElementById('exp-view');
  const status=document.getElementById('legacy-status'),panel=document.getElementById('legacy-panel');
  if(!enter||!view||!status||!panel)return;
  let launched=false,requested=false;
  // Match the native fullscreen entry on touch devices and keyboards.
  document.getElementById('exp-fullscreen')?.addEventListener('click',async()=>{
    if(document.fullscreenElement!==view)return;
    try{await document.exitFullscreen();}catch{location.replace('/explore-legacy');}
  });
  document.addEventListener('fullscreenchange',()=>{
    if(launched&&view.dataset.transferring!=='true'&&document.fullscreenElement!==view)location.replace('/explore-legacy');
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
    delete view.dataset.transferring;
    try{
      // Load the same lots as WebGL after consent, before either classic script starts.
      try {
        window.XileLegacyDistrict=await import('/three-walk/lots.js?v=south1');
      } catch {
        window.XileLegacyDistrict=null;
        if(new URLSearchParams(location.search).get('transfer')==='street'){
          // Do not consume the one-use pose in a map that lacks the whole south.
          launched=false;panel.hidden=false;
          if(document.fullscreenElement===view)await document.exitFullscreen().catch(()=>{});
          view.hidden=true;requested=false;enter.disabled=false;
          status.textContent='住宅街未能加载，当前位置已保留。可重新进入全屏。';
          return;
        }
      }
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
