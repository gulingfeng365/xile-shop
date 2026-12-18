// #29 QA-only: bounded read-only sample of unobstructed walking.
(async ({
 canvas=document.querySelector('#game'), doc=document,
 raf=requestAnimationFrame, Perf=globalThis.PerformanceObserver,
 Resize=globalThis.ResizeObserver, ms=8000
}={})=>{
 if(!canvas||!Number.isFinite(ms)||ms<1000||ms>12000)return null;
 let first=null,last=null,observed=null,stall=null,hidden=false,xy=null;
 const gaps=[],stalls=[],long=[],resizes=[];
 const supported=typeof Perf==='function'?Perf.supportedEntryTypes||[]:[];
 const type=supported.includes('long-animation-frame')?'long-animation-frame':supported.includes('longtask')?'longtask':null;
 const monitor=type?new Perf(list=>{
  for(const e of list.getEntries())long.push({at:Math.round(e.startTime),ms:Math.round(e.duration),
   blocking:Number.isFinite(e.blockingDuration)?Math.round(e.blockingDuration):null,
   layoutFromStart:Number.isFinite(e.styleAndLayoutStart)&&e.styleAndLayoutStart>0?Math.round(e.styleAndLayoutStart-e.startTime):null});
 }):null;
 monitor?.observe({type,buffered:false});
 const reader=typeof Resize==='function'?new Resize(entries=>{
  for(const e of entries)if(e.target===canvas){
   const {width,height}=e.contentRect;observed=[width,height];
   resizes.push({at:Math.round(performance.now()),size:observed});
  }
 }):null;
 reader?.observe(canvas);
 return new Promise(resolve=>{
  const record=t=>{
   if(first===null)first=t;
   hidden||=doc.hidden;
   const x=Number(canvas.dataset.x),y=Number(canvas.dataset.y);
   const point=canvas.dataset.x&&canvas.dataset.y&&Number.isFinite(x)&&Number.isFinite(y)?[x,y]:null;
   if(last!==null&&xy&&point){
    const dt=t-last,d=Math.hypot(point[0]-xy[0],point[1]-xy[1]);
    if(dt>=100)gaps.push({from:Math.round(last),at:Math.round(t),ms:Math.round(dt),distance:+d.toFixed(2),
     bitmap:[canvas.width,canvas.height],css:observed,yaw:canvas.dataset.yaw??null});
    if(dt<100&&d===0)stall??=last;
    else if(stall!==null){
     if(last-stall>=100)stalls.push({from:Math.round(stall),to:Math.round(last),ms:Math.round(last-stall)});
     stall=null;
    }
   }
   xy=point;last=t;
   if(t-first<ms&&!hidden){raf(record);return;}
   reader?.disconnect();monitor?.disconnect();
   if(stall!==null&&t-stall>=100)stalls.push({from:Math.round(stall),to:Math.round(t),ms:Math.round(t-stall)});
   const during=items=>items.filter(v=>v.at>=first-80&&v.at<=t+10);
   resolve({runMs:Math.round(t-first),hidden,type,frameGaps:gaps,positionStalls:stalls,
    longFrames:during(long),resizeEvents:during(resizes),cameraLimits:'yaw only; camera offset and paint cadence are not exposed'});
  };
  raf(record);
 });
})()
