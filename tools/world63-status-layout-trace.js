// Isolated, read-only DOM trace. Paste this IIFE into the offline fixture's
// browser console, then cause one status text change. Does not record text.
(() => {
  const status=document.querySelector('#play .act > #status');
  const game=document.querySelector('.world > #game');
  if(!status||!game)throw new Error('Missing official status or map canvas nodes');
  const rect=e=>{const b=e.getBoundingClientRect();return {top:b.top,height:b.height}};
  const sample=()=>{
    const v=window.visualViewport, route=document.querySelector('#routeCard');
    const stop=document.querySelector('#roadStop'), retry=document.querySelector('#retryJourney');
    const transit=route?.querySelector(':scope > #transport.aboard[open]');
    const map=rect(game),scroll=window.scrollY,root=document.scrollingElement;
    return {
      statusHeight:rect(status).height,mapTop:map.top,mapHeight:map.height,
      docTop:map.top+scroll,scrollY:scroll,docHeight:root?.scrollHeight??null,
      viewportHeight:v?.height??null,viewportTop:v?.offsetTop??null,viewportScale:v?.scale??null,
      routeVisible:!!route&&getComputedStyle(route).display!=='none',
      roadStop:!!stop&&!stop.hidden,retry:!!retry&&!retry.hidden,transit:!!transit
    };
  };
  const moved=(x,y)=>x!==null&&y!==null&&Math.abs(x-y)>0.5;
  const classify=(a,b)=>{
    const mapResize=moved(a.mapHeight,b.mapHeight);
    const docShift=moved(a.docTop,b.docTop), scroll=moved(a.scrollY,b.scrollY);
    const visualViewport=['viewportHeight','viewportTop','viewportScale'].some((k)=>
      k==='viewportScale'?a[k]!==b[k]:moved(a[k],b[k]));
    const concurrent=['routeVisible','roadStop','retry','transit'].some(k=>a[k]!==b[k]);
    return {statusResized:moved(a.statusHeight,b.statusHeight),mapResize,docShift,scroll,
      scrollOnly:scroll&&!mapResize&&!docShift&&!visualViewport,
      visualViewport,concurrent,stableMapAndViewport:!mapResize&&!docShift&&!scroll&&!visualViewport};
  };
  let before=sample(),raf=0,finished=false;
  const loop=()=>{if(!finished){before=sample();raf=requestAnimationFrame(loop)}};
  const observer=new MutationObserver(()=>{
    const a=before;
    observer.disconnect();cancelAnimationFrame(raf);
    raf=requestAnimationFrame(()=>{
      finished=true;clearTimeout(timer);
      const b=sample();console.table({before:a,after:b});
      console.log('Status layout signals:',classify(a,b));
    });
  });
  const stop=()=>{finished=true;observer.disconnect();cancelAnimationFrame(raf);clearTimeout(timer)};
  const timer=setTimeout(stop,8000);
  observer.observe(status,{childList:true,characterData:true,subtree:true});
  raf=requestAnimationFrame(loop);
  return {stop}; // Optional manual cleanup; normally stops after 1 sample.
})();
