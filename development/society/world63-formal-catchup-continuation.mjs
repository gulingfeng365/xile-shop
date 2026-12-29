// Bounded continuation for the existing signed formal catch-up runtime.
// Does not authorize a step, set a clock, or expose an HTTP route.
export function createFormalCatchupContinuation({runtime,maxSteps=4,maxRunMs=8000,now=Date.now}={}){
 if(typeof runtime?.scheduled!=='function'||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>4||!Number.isFinite(maxRunMs)||maxRunMs<1||maxRunMs>8000||typeof now!=='function')throw new TypeError('invalid continuation configuration');
 let running=false;
 return Object.freeze({async scheduled(env){
  if(running)return {ok:true,stop:'instance-busy',attempts:0,confirmed:0};
  running=true;let attempts=0,confirmed=0,last=null;const start=now();
  const done=(ok,stop)=>({ok,stop,attempts,confirmed,last});
  try{
   while(attempts<maxSteps){
    if(attempts&&now()-start>=maxRunMs)return done(true,'budget');
    attempts++;
    let r;try{r=await runtime.scheduled(env)}catch{return done(false,'unknown-result')}
    if(!r||r.ok!==true)return done(false,r?.code==='signed-scope-required'?'scope-required':'step-not-confirmed');
    if(r.advanced===false){
     if(r.writes!==0||r.clockWrites!==0||r.authorizesPay!==false||!['paused','within-idle-threshold-or-approved-limit'].includes(r.code))return done(false,'unknown-noop');
     return done(true,r.code);
    }
    if(r.advanced!==true||r.receiptConfirmed!==true||r.clockWrites!==0||r.authorizesPay!==false||typeof r.receipt!=='string'||!r.receipt||
      !Number.isSafeInteger(r.fromWorldMs)||!Number.isSafeInteger(r.stepWorldMs)||!Number.isSafeInteger(r.stepVersion)||!Number.isSafeInteger(r.processedWorldMs)||
      !Number.isSafeInteger(r.authoritativeWorldMs)||!Number.isSafeInteger(r.worldVersion)||r.stepWorldMs<=r.fromWorldMs||r.processedWorldMs<r.stepWorldMs||
      r.authoritativeWorldMs<r.stepWorldMs||r.worldVersion<r.stepVersion||typeof r.epochId!=='string'||!Number.isSafeInteger(r.epochAt)||
      (r.replayed!==true&&r.replayed!==false)||(r.replayed===false&&r.writes!==1)||(r.replayed===true&&r.writes!==null))return done(false,'unknown-result');
    if(last&&(r.epochId!==last.epochId||r.epochAt!==last.epochAt||r.fromWorldMs<last.processedWorldMs||r.stepVersion<=last.worldVersion||r.receipt===last.receipt))return done(false,'non-monotonic-result');
    last={epochId:r.epochId,epochAt:r.epochAt,worldVersion:r.worldVersion,processedWorldMs:r.processedWorldMs,stepWorldMs:r.stepWorldMs,receipt:r.receipt,lagMs:r.lagMs,readyForActualActivities:r.readyForActualActivities};
    confirmed++;
    // Never repeat after ambiguous transport, even when the durable receipt resolves it.
    if(r.replayed)return done(true,'replay-confirmed-stop');
    if(r.readyForActualActivities===true)return done(true,'ready');
   }
   return done(true,'step-limit');
  }finally{running=false}
 }});
}
