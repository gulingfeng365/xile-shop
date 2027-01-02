// No extra Cloudflare resources, HTTP path, queue or data binding.
// This wrapper is an explicit source-only candidate; do not activate by default.
const allowed=e=>e?.WORLD63_NATIONAL_LIFE_QUEUE==='disabled'&&e.SOCIETY==='enabled'&&
 e.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&e.WORLD63_DUAL_PHASE==='cutover-v1'&&
 e.WORLD63_NATIONAL_LIFE_PROGRESS==='owner-approved-model-day-v1'&&
 e.WORLD63_NATIONAL_LIFE_SCHEDULED==='owner-approved-model-batches-v1';
const off=code=>({ok:false,formal:false,code});
let inFlight=false;
const maxBatches=3,wallBudgetMs=22000,minimumNextReserveMs=12000,maxResidentsBeforeNext=4000000;
const settled=r=>r?.ok===true&&r.formal===false&&r.code==='district-settled'&&typeof r.recovered==='boolean'&&
 Number.isSafeInteger(r.day)&&r.day>=1&&r.completed===r.day-1&&Number.isSafeInteger(r.offset)&&r.offset>=1&&r.offset<=296&&
 Number.isSafeInteger(r.steps)&&r.steps>=1&&r.steps<=12&&r.steps<=r.offset&&
 Number.isSafeInteger(r.residents)&&r.residents>=r.steps&&r.residents<=25000000;
// Original step owns all durable clock, scoped leases and object/cursor CAS.
// Wall time only limits this execution's admission of another original batch.
// No guarantee an already-started batch will complete by the soft wall bound.
export async function runBoundedNationalLifeSchedule(env,step,{wallNow=Date.now}={}){
 if(!allowed(env))return {...off('disabled'),batches:0,elapsedWallMs:0,residents:0};
 if(inFlight)return {...off('busy'),batches:0,elapsedWallMs:0,residents:0};
 if(typeof step!=='function')return {...off('unconfigured'),batches:0,elapsedWallMs:0,residents:0};
 inFlight=true;
 let last=off('unconfirmed-batch'),batches=0,residents=0,maxStepWall=0,elapsedWallMs=0;
 const finish=(stop,result=last)=>({...result,stop,batches,elapsedWallMs,residents,maxStepWall});
 const reject=code=>finish(code,off(code));
 function readWall(){
  try{const t=wallNow();return Number.isFinite(t)&&t>=0?t:null}
  catch{return null}
 }
 try{
  const began=readWall();
  if(began===null)return reject('wall-clock-invalid');
  let end=began;
  while(batches<maxBatches){
   if(!allowed(env))return reject('disabled');
   const at=readWall();
   if(at===null||at<end)return reject('wall-clock-invalid');
   elapsedWallMs=at-began;
   const reserve=Math.max(minimumNextReserveMs,Math.ceil(maxStepWall*1.3+1000));
   if(elapsedWallMs+reserve>wallBudgetMs||residents>=maxResidentsBeforeNext)return finish('budget');
   const result=await step(env);batches++;
   end=readWall();
   if(end===null||end<at)return reject('wall-clock-invalid');
   elapsedWallMs=end-began;
   maxStepWall=Math.max(maxStepWall,end-at);
   if(result?.ok===false&&typeof result.code==='string')return finish(result.code,off(result.code));
   if(result?.ok!==true||result.formal!==false)return reject('unconfirmed-batch');
   if(result.code==='current'||result.code==='national-day-closed'){
    if(result.steps!==0||result.residents!==0||!Number.isSafeInteger(result.completed)||result.completed<0)
     return reject('unconfirmed-batch');
    if(result.code==='national-day-closed'&&
       (result.day!==result.completed||result.day<1||result.offset!==0||typeof result.recovered!=='boolean'))
     return reject('unconfirmed-batch');
    if(batches>1&&result.completed!==last.day)return reject('nonmonotone-receipt');
    return finish(result.code,result);
   }
   if(!settled(result))return reject('unconfirmed-batch');
   if(batches>1&&(result.day!==last.day||result.offset-last.offset<result.steps))return reject('nonmonotone-receipt');
   last=result;
   residents+=last.residents;
   if(last.recovered)return finish(last.code);
  }
  return finish('bounded');
 }finally{inFlight=false}
}
