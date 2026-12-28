// No extra Cloudflare resources, HTTP path, queue or data binding.
// This wrapper is an explicit source-only candidate; do not activate by default.
const allowed=e=>e?.WORLD63_NATIONAL_LIFE_QUEUE==='disabled'&&e.SOCIETY==='enabled'&&
 e.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&e.WORLD63_DUAL_PHASE==='cutover-v1'&&
 e.WORLD63_NATIONAL_LIFE_PROGRESS==='owner-approved-model-day-v1'&&
 e.WORLD63_NATIONAL_LIFE_SCHEDULED==='owner-approved-model-batches-v1';
const off=code=>({ok:false,formal:false,code});
let inFlight=false;
const maxBatches=3,wallBudgetMs=22000,minimumNextReserveMs=12000,maxResidentsBeforeNext=4000000;
const advances=r=>r?.ok===true&&r.code==='district-settled'&&r.recovered!==true&&
 Number.isSafeInteger(r.day)&&r.day>=1&&Number.isSafeInteger(r.offset)&&r.offset>=1&&r.offset<=296&&
 Number.isSafeInteger(r.steps)&&r.steps>=1&&r.steps<=12&&Number.isSafeInteger(r.residents)&&r.residents>0;
// Original step owns all durable clock, scoped leases and object/cursor CAS.
// Wall time only limits this execution's admission of another original batch.
// No guarantee an already-started batch will complete by the soft wall bound.
export async function runBoundedNationalLifeSchedule(env,step,{wallNow=Date.now}={}){
 if(!allowed(env))return {...off('disabled'),batches:0,elapsedWallMs:0,residents:0};
 if(inFlight)return {...off('busy'),batches:0,elapsedWallMs:0,residents:0};
 if(typeof step!=='function')return {...off('unconfigured'),batches:0,elapsedWallMs:0,residents:0};
 inFlight=true;
 const began=wallNow();let last=off('unconfirmed-batch'),batches=0,residents=0,maxStepWall=0,stop='bounded';
 const position=r=>r.day*297+r.offset;
 try{
  while(batches<maxBatches){
   if(!allowed(env)){stop='disabled';break}
   const at=wallNow(),spent=at-began;
   if(!Number.isFinite(at)||spent<0){stop='wall-clock-invalid';break}
   if(batches&&(spent+Math.max(minimumNextReserveMs,Math.ceil(maxStepWall*1.3+1000))>wallBudgetMs||residents>=maxResidentsBeforeNext)){stop='budget';break}
   const previous=last;
   last=await step(env);batches++;
   const time=wallNow()-at;
   if(!Number.isFinite(time)||time<0){stop='wall-clock-invalid';break}
   maxStepWall=Math.max(maxStepWall,time);
   residents+=Number.isSafeInteger(last?.residents)&&last.residents>0?last.residents:0;
   if(!advances(last)){stop=last?.code??'unconfirmed-batch';break}
   if(batches>1&&position(last)<=position(previous)){stop='nonmonotone-receipt';break}
  }
  if(stop==='nonmonotone-receipt'||stop==='wall-clock-invalid')return {...off(stop),stop,batches,elapsedWallMs:wallNow()-began,residents,maxStepWall};
  return {...last,stop,batches,elapsedWallMs:wallNow()-began,residents,maxStepWall};
 }finally{inFlight=false}
}
