// Bounded continuation for the existing signed formal catch-up runtime.
// Does not authorize a step, set a clock, or expose an HTTP route.
const period=4*3600000;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
function coherentClock(r){
 return r.source==='formal-committed-processed-clock-v1'&&
  r.epochId==='national-initial-world.formal.v2'&&natural(r.epochAt)&&r.epochAt>0&&
  natural(r.processedWorldMs)&&r.processedWorldMs>=r.epochAt&&
  r.tick===Math.floor(r.processedWorldMs/period)&&r.maxActualEventWorldMs===r.processedWorldMs&&
  natural(r.authoritativeWorldMs)&&r.authoritativeWorldMs>=r.processedWorldMs&&
  r.lagMs===r.authoritativeWorldMs-r.processedWorldMs&&typeof r.paused==='boolean'&&
  r.readyForActualActivities===(!r.paused&&r.lagMs<=300000)&&natural(r.clockRevision)&&
  natural(r.worldVersion)&&r.worldVersion>=2;
}
function coherentStep(r){
 if(!coherentClock(r)||r.paused||!natural(r.fromWorldMs)||r.fromWorldMs<r.epochAt)return false;
 const startTick=Math.floor(r.fromWorldMs/period),boundary=(startTick+1)*period;
 return natural(r.stepWorldMs)&&r.stepWorldMs>r.fromWorldMs&&r.stepWorldMs<=boundary&&
  (r.stepWorldMs===boundary||r.stepWorldMs-r.fromWorldMs>=60000)&&
  r.authoritativeWorldMs-r.fromWorldMs>=60000&&
  r.periodBoundaries===Math.floor(r.stepWorldMs/period)-startTick&&
  natural(r.stepVersion)&&r.stepVersion>=3&&r.worldVersion>=r.stepVersion&&
  r.processedWorldMs>=r.stepWorldMs&&
  (r.worldVersion!==r.stepVersion||r.processedWorldMs===r.stepWorldMs)&&
  typeof r.receipt==='string'&&/^formal-idle-catchup:[a-f0-9]{64}$/.test(r.receipt);
}
export function createFormalCatchupContinuation({runtime,maxSteps=4,maxRunMs=8000,now=Date.now}={}){
 if(typeof runtime?.scheduled!=='function'||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>4||!Number.isFinite(maxRunMs)||maxRunMs<1||maxRunMs>8000||typeof now!=='function')throw new TypeError('invalid continuation configuration');
 let running=false;
 return Object.freeze({async scheduled(env){
  if(running)return {ok:true,stop:'instance-busy',attempts:0,confirmed:0};
  running=true;let attempts=0,confirmed=0,last=null;const seen=new Set();
  const done=(ok,stop)=>({ok,stop,attempts,confirmed,last});
  try{
   const start=now();let previous=start;
   if(!Number.isFinite(start)||start<0)return done(false,'invalid-timer');
   while(attempts<maxSteps){
    if(attempts){
     const current=now();
     if(!Number.isFinite(current)||current<previous)return done(false,'invalid-timer');
     if(current-start>=maxRunMs)return done(true,'budget');
     previous=current;
    }
    attempts++;
    let r;try{r=await runtime.scheduled(env)}catch{return done(false,'unknown-result')}
    if(!r||r.ok!==true)return done(false,r?.code==='signed-scope-required'?'scope-required':'step-not-confirmed');
    if(r.advanced===false){
     if(!coherentClock(r)||(r.code==='paused')!==r.paused||r.writes!==0||r.clockWrites!==0||r.authorizesPay!==false||!['paused','within-idle-threshold-or-approved-limit'].includes(r.code))return done(false,'unknown-noop');
     return done(true,r.code);
    }
    if(r.advanced!==true||r.receiptConfirmed!==true||r.clockWrites!==0||r.authorizesPay!==false||!coherentStep(r)||
      (r.replayed!==true&&r.replayed!==false)||(r.replayed===false&&r.writes!==1)||(r.replayed===true&&r.writes!==null))return done(false,'unknown-result');
    if(last&&(r.epochId!==last.epochId||r.epochAt!==last.epochAt||r.fromWorldMs<last.processedWorldMs||r.stepVersion<=last.worldVersion||
      (r.stepVersion===last.worldVersion+1&&r.fromWorldMs!==last.processedWorldMs)||
      seen.has(r.receipt)||r.clockRevision!==last.clockRevision||r.authoritativeWorldMs<last.authoritativeWorldMs))return done(false,'non-monotonic-result');
    seen.add(r.receipt);
    last={clockRevision:r.clockRevision,authoritativeWorldMs:r.authoritativeWorldMs,epochId:r.epochId,epochAt:r.epochAt,worldVersion:r.worldVersion,processedWorldMs:r.processedWorldMs,stepWorldMs:r.stepWorldMs,receipt:r.receipt,lagMs:r.lagMs,readyForActualActivities:r.readyForActualActivities};
    confirmed++;
    // Never repeat after ambiguous transport, even when the durable receipt resolves it.
    if(r.replayed)return done(true,'replay-confirmed-stop');
    if(r.readyForActualActivities===true)return done(true,'ready');
   }
   return done(true,'step-limit');
  }catch{return done(false,'unknown-result')}finally{running=false}
 }});
}
