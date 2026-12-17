// Transport lifecycle only: the server remains the authority for how much
// stamina was spent. Do not forecast more running after the last input.
export function createStrideSync({now,uuid,send,ready,hidden,schedule,wake=()=>{}}){
 let wants=false,stop=false,lastRun=null,cutoff=null,inflight=null,retry=null;
 let nextRun=0,nextStop=0,graceEnd=0,epoch=0,ack=0;
 function armAt(at){
  const generation=epoch;
  schedule(()=>{if(generation===epoch)pump(true)},Math.max(0,at-now()));
 }
 function input(run,worldMs,serverRunning,immediate=false){
  if(run){
   // A substep can return false for one frame at a turn. It must not
   // generate a full stop/start cycle.
   const transient=stop&&now()<graceEnd;
   if(transient){stop=false;cutoff=null}
   if(!wants&&!stop&&!transient)nextRun=0;
   if(!stop)lastRun=worldMs;
  }else if(wants||serverRunning||inflight?.run||retry?.run||stop){
   if(!stop){
    stop=true;cutoff=lastRun??worldMs;nextStop=graceEnd=now()+(immediate?0:120);
    if(retry?.run)retry=null;
    armAt(graceEnd)
   }else if(immediate&&now()<graceEnd){
    graceEnd=nextStop=now();armAt(nextStop)
   }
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
  if(run)nextRun=now()+2400;else nextStop=now()+400;
  const finish=result=>{
   if(generation!==epoch)return;
   inflight=null;
   const accepted=!!result?.me&&!result.error&&result.paused!==true&&
    (run||result.me.effort?.running!==true);
   // Lost replies reuse the same idempotent action, not a new stop.
   // A stop still goes ahead of retrying a previous start.
   retry=accepted||run&&stop?null:op;
   if(!run&&accepted){ack++;stop=false;cutoff=null;lastRun=null;nextRun=0}
   if(stop)armAt(nextStop);
   wake();
  };
  let request;
  try{request=send(op)}catch{finish(null);return true}
  Promise.resolve(request).then(finish,()=>finish(null));
  return true
 }
 return {input,project,pump,holding:()=>stop||wants||!!inflight,stopping:()=>stop,acknowledged:()=>ack,
  reset(){epoch++;wants=stop=false;lastRun=cutoff=inflight=retry=null;nextRun=nextStop=graceEnd=0}
 };
}
