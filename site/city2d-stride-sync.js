// Transport lifecycle only: the server remains the authority for how much
// stamina was spent. Do not forecast more running after the last input.
export function createStrideSync({now,uuid,send,ready,hidden,schedule,wake=()=>{}}){
 let wants=false,stop=false,lastRun=null,cutoff=null,inflight=null,retry=null;
 let nextRun=0,nextStop=0,graceEnd=0,epoch=0,ack=0,alarm=null,stopFailures=0;
 let graceStart=null;
 function armAt(at){
  if(alarm?.at===at)return;
  const current=alarm={at};
  schedule(()=>{
   if(alarm!==current)return;
   alarm=null;
   // 浏览器可能把小数毫秒提前取整。后台没有下一帧帮忙，必须保留原重试。
   if(now()<at)armAt(at);else pump(true)
  },Math.max(0,Math.ceil(at-now())));
 }
 function input(run,worldMs,serverRunning,immediate=false,directionAt=null){
  if(run){
   // A substep can return false for one frame at a turn. It must not
   // generate a full stop/start cycle.
   // Rendering the resumed step can finish after the physical key gap.
   // Only fold it into an outstanding start. Never withdraw a sent stop,
   // a stop retry, a background flush, or a turn without real movement.
   const at=now();
   const delayedTurn=stop&&graceStart!==null&&lastRun!==null&&inflight?.run===true&&
    Number.isFinite(directionAt)&&directionAt>=graceStart&&directionAt<graceEnd&&
    directionAt<=at&&at-directionAt<=250&&!hidden();
   const transient=stop&&(at<graceEnd||delayedTurn);
   if(transient){stop=false;graceStart=cutoff=alarm=null}
   if(!wants&&!stop&&!transient)nextRun=0;
   if(!stop)lastRun=worldMs;
  }else if(serverRunning||inflight?.run||retry?.run||stop||wants&&nextRun!==0){
   if(!stop){
    stopFailures=0;
    const at=now();
    graceStart=immediate?null:at;
    stop=true;cutoff=lastRun??worldMs;nextStop=graceEnd=at+(immediate?0:120);
    // 转弯时保留起跑请求的原编号，真正发出停止后才用停止请求替换。
    armAt(graceEnd)
   }else if(immediate){
    graceStart=null;
    if(now()<graceEnd){graceEnd=nextStop=now();armAt(nextStop)}
   }
  }else{
   // 占用中的请求槽可能让一次短按根本没发出去。无需占槽同步停止。
   lastRun=null
  }
  wants=run;
 }
 function project(worldMs){
  return stop&&cutoff!==null?Math.min(cutoff,worldMs):worldMs
 }
 function pump(onlyStop=false){
  if(inflight||!ready())return false;
  if(hidden()&&!stop)return false;
  const run=!stop&&wants;
  if((!stop&&!run)||(onlyStop&&run)||now()<(run?nextRun:nextStop))return false;
  const op=retry?.run===run?retry:{type:'stride',run,request:uuid()};
  inflight=op;const generation=epoch;
  if(run)nextRun=now()+2400;else{graceStart=alarm=null;nextStop=now()+400}
  const finish=result=>{
   if(generation!==epoch)return;
   inflight=null;
   const me=result?.me;
   const accepted=!!me&&typeof me==='object'&&!Array.isArray(me)&&!result.error&&result.paused!==true&&
    (run||me.effort==null||me.effort.running===false);
   // Lost replies reuse the same idempotent action, not a new stop.
   // A stop still goes ahead of retrying a previous start.
   retry=accepted?null:op;
   if(!run&&accepted){ack++;stop=false;graceStart=cutoff=null;lastRun=null;nextRun=0}
   if(!run&&!accepted){
    // Keep the original id. A long outage must not consume the shared
    // slot with continuous retries when the tab is unattended.
    stopFailures=Math.min(6,stopFailures+1);
    if(stopFailures>2)nextStop=now()+Math.min(4000,400*2**(stopFailures-2));
   }
   if(stop)armAt(nextStop);
   wake();
  };
  let request;
  try{request=send(op)}catch{finish(null);return true}
  Promise.resolve(request).then(finish,()=>finish(null));
  return true
 }
 return {input,project,pump,holding:()=>stop||wants||!!inflight,stopping:()=>stop,
  confirming:()=>stop&&now()>=graceEnd,acknowledged:()=>ack,
  reset(){epoch++;graceStart=null;stopFailures=0;wants=stop=false;lastRun=cutoff=inflight=retry=alarm=null;nextRun=nextStop=graceEnd=0}
 };
}
