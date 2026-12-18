// Read-only layout sample for an authorized browser/fixture. Paste once before
// and once after the manual step; copy the returned numeric/boolean data only.
// No screenshots, text, input values, game coordinates, identifiers or mutations.
(() => {
  const w=window,d=document,v=w.visualViewport;
  const clip={left:v?.offsetLeft??0,top:v?.offsetTop??0,width:v?.width??w.innerWidth,height:v?.height??w.innerHeight};
  const full=[clip.left,clip.top,clip.left+clip.width,clip.top+clip.height];
  const edges=(r)=>[r.left,r.top,r.right,r.bottom];
  const contains=(outer,inner)=>outer[0]<=inner[0]+0.5&&outer[1]<=inner[1]+0.5&&
    outer[2]>=inner[2]-0.5&&outer[3]>=inner[3]-0.5;
  const row=selector=>{
    const n=d.querySelector(selector);
    if(!n)return {exists:false};
    const r=n.getBoundingClientRect(),b=edges(r);
    if(!r.width||!r.height)return {exists:true,hasBox:false};
    let visible=true,ancestorClear=true;
    for(let a=n;a;a=a.parentElement){
      const css=w.getComputedStyle(a);
      if(css.display==='none'||css.visibility==='hidden'||css.visibility==='collapse'||
         css.opacity==='0'||css.contentVisibility==='hidden')visible=false;
      if(a!==n&&a!==d.documentElement&&a!==d.body){
        const ar=a.getBoundingClientRect();
        if(/^(clip|hidden|auto|scroll)$/.test(css.overflowX)){
          const left=ar.left+a.clientLeft;
          if(b[0]<left-0.5||b[2]>left+a.clientWidth+0.5)ancestorClear=false;
        }
        if(/^(clip|hidden|auto|scroll)$/.test(css.overflowY)){
          const top=ar.top+a.clientTop;
          if(b[1]<top-0.5||b[3]>top+a.clientHeight+0.5)ancestorClear=false;
        }
      }
    }
    const x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;
    const centreInView=x>=full[0]&&y>=full[1]&&x<full[2]&&y<full[3];
    const hit=visible&&centreInView?d.elementFromPoint(x,y):null;
    return {exists:true,hasBox:true,visibleCss:visible,rect:[r.left,r.top,r.width,r.height],
      docTop:r.top+w.scrollY,fullyInVisualViewport:contains(full,b),ancestorBoxClear:ancestorClear,
      centreHitsSelf:!!hit&&(hit===n||n.contains(hit)),focused:d.activeElement===n};
  };
  const selectors={
    map:'.world > #game',status:'#play .act > #status',route:'#routeCard',
    view:'#viewToolsToggle',thumb:'#thumb',stick:'#stick',tools:'#tools',
    retry:'#retryJourney',finder:'#travel[open]',address:'#travel[open] #findMapDestination',
    nearFirst:'#travel[open] #lines:not([hidden]) #destinationShortcuts button[data-destination]',
    highway:'#roadStop:not([hidden])',exit:'#roadStop:not([hidden]) > button[data-stop="exit"]',
    shoulder:'#roadStop:not([hidden]) > button[data-stop="shoulder"]',
    lane:'#roadStop:not([hidden]) > button[data-stop="lane"]',
    stay:'#roadStop:not([hidden]) > button[data-stop="stay"]'
  };
  return {layoutViewport:[w.innerWidth,w.innerHeight],visualViewport:[clip.left,clip.top,clip.width,clip.height,v?.scale??null],
    documentScroll:[w.scrollX,w.scrollY],pointerCoarse:w.matchMedia('(pointer:coarse)').matches,
    rows:Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,row(s)]))};
})();
