// Optional request handler for an approved synthetic experience. No automatic
// route, formal env, session mapping, registration, clock or DB initializer.
// Unlike pop_pilot_meta, this trial needs the existing society model and bank
// triggers in its *private* fixture. The owner checks that boundary each time.
import {isHouseholdTrial} from './world63-household-demand-owner.mjs';
import {householdDemandScope,key} from './world63-household-demand-plan.mjs';

export const householdExperiencePath='/api/world/world63/pop-household-pilot';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','Referrer-Policy':'no-referrer',
 'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"};
const reply=(status,data)=>Response.json(data,{status,headers});
const hidden=()=>reply(404,{ok:false,code:'unavailable'});
const bad=(status,code)=>reply(status,{ok:false,code,formal:false});

async function bodyOf(request){
 const size=Number(request.headers.get('content-length')??0);
 if(!Number.isSafeInteger(size)||size<0||size>1024)return null;
 const reader=request.body?.getReader();
 if(!reader)return null;
 const bytes=new Uint8Array(1024);
 let n=0;
 try{
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   if(n+value.length>bytes.length){await reader.cancel();return null}
   bytes.set(value,n);n+=value.length;
  }
  const r=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
  if(!r||typeof r!=='object'||Array.isArray(r)||typeof r.requestId!=='string'||
    !/^[a-zA-Z0-9_-]{16,96}$/.test(r.requestId))return null;
  return r;
 }catch{return null}finally{reader.releaseLock()}
}
function exposed(frame){
 // Only the bound person's feet and the agreed household totals. Never send
 // a roster, job record for another member, grant, bank balance or proof.
 const {ok,scope,formal,version,householdRevision,lifecycleRevision,worldMs,housing,currency,paidIncomeToday,paidForFoodToday,
  needs,food,medical,offers,activity,scheduledActivity,energy,meals,mealConsumedToday,rested,journey,scene}=frame;
 return {ok,scope,formal,version,householdRevision,lifecycleRevision,worldMs,housing,currency,paidIncomeToday,paidForFoodToday,
  needs,food,medical,offers,activity,scheduledActivity,energy,meals,mealConsumedToday,rested,journey,scene};
}

export function protectedHouseholdExperience({enabled=false,origin,allowedUid,authorize,trial,authorizedStep}={}){
 if(enabled!==true||!isHouseholdTrial(trial)||!key(allowedUid)||typeof authorize!=='function'||
  !key(origin)||!origin.startsWith('https://'))return async()=>hidden();
 return async request=>{
  const url=new URL(request.url);
  if(url.origin!==origin||url.pathname!==householdExperiencePath||url.search||url.hash||
    request.headers.get('X-Xile-Map-Mode')!=='national-63')return hidden();
  if(!['GET','POST'].includes(request.method))return bad(405,'method');
  const site=request.headers.get('sec-fetch-site'),source=request.headers.get('origin');
  if(site&&site!=='same-origin'||source!==null&&source!==origin||
    request.method==='POST'&&(source!==origin||request.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json'))
   return bad(403,'same-origin-only');
  try{if(await authorize(request)!==allowedUid)return hidden()}catch{return hidden()}
  try{
   const reading=request.method==='GET';
   const input=reading?null:await bodyOf(request);
   if(!reading&&!input)return bad(400,'invalid-intent');
   if(!reading&&authorizedStep&&(!Number.isSafeInteger(input.expectedVersion)||
      !authorizedStep(input.expectedVersion)||input.operation!==authorizedStep(input.expectedVersion)))
    return bad(409,'unapproved-step');
   const result=reading?await trial.viewOwnScene():await trial.apply(input);
   if(result?.formal!==false||result.scope!==householdDemandScope)return hidden();
   if(!result.ok){
    if(['isolated-owner-required','isolated-fixture-required','authority-required'].includes(result.code))return hidden();
    return bad(result.code==='invalid-intent'?400:409,result.code);
   }
   // A successful write only acknowledges its existing receipt. A failed
   // follow-up read must never cause a second charge under a new request ID.
   return reply(200,reading?{...exposed(result),...(authorizedStep?{next:authorizedStep(result.version)}:{})}:result);
  }catch{return bad(503,'temporarily-unavailable')}
 };
}
