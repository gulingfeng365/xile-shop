import {readIsolatedCommittedCondition} from './world63-isolated-committed-condition-presenter.mjs';

// Contract harness, not mounted in any Worker and with no write operation.
// All identity and evidence arrive through server-side callbacks, never JSON,
// coordinates, actor IDs, claims about an injury, or query parameters.
const keys=['uid','cid','generation','worldEpoch','scope','session','revision'];
const same=(a,b)=>a&&b&&keys.every(k=>a[k]===b[k]);
const key=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const valid=a=>a&&['uid','cid','worldEpoch','session'].every(k=>key(a[k]))&&
 typeof a.scope==='string'&&/^[0-9a-f]{64}$/.test(a.scope)&&Number.isSafeInteger(a.worldMs)&&a.worldMs>=0&&
 ['generation','revision'].every(k=>Number.isSafeInteger(a[k])&&a[k]>=1);
const meter=(bar,max)=>Number.isSafeInteger(bar?.value)&&Number.isSafeInteger(bar?.max)&&
  bar.max>0&&bar.max<=max&&bar.value>=0&&bar.value<=bar.max?{value:bar.value,max:bar.max}:null;
function originalShape(raw){
 const health=meter(raw?.health,100),shield=meter(raw?.shield,140),protection=meter(raw?.protection,100);
 if(!health||health.max!==100||health.value===0||!shield)return null;
 const injury=['minor','major','requires-care'].includes(raw.injury)?raw.injury:null;
 return {health,shield,swimTrained:raw.swimTrained===true,...(injury?{injury}:{}),...(protection?{protection}:{})};
}
const reply=(s,b)=>new Response(JSON.stringify(b),{status:s,headers:{
 'Content-Type':'application/json','Cache-Control':'no-store'}});
export function createIsolatedConditionReadHarness({enabled=false,db,authorize,readBaseline,readRisk,readAid}={}){
 return async request=>{
  if(enabled!==true||typeof authorize!=='function')return reply(404,{state:'not-enabled'});
  const url=new URL(request.url);
  if(url.pathname!=='/scene-condition'||url.search)return reply(404,{state:'not-found'});
  if(request.method!=='GET')return reply(405,{state:'read-only'});
  try{
   const head=await authorize(request);
   if(!valid(head))return reply(401,{state:'unverified-role'});
   const pin=Object.freeze({...Object.fromEntries(keys.map(k=>[k,head[k]])),worldMs:head.worldMs});
   const acceptedNonce=head.committedEffect;
   if(acceptedNonce!==undefined&&!key(acceptedNonce))return reply(409,{state:'condition-unavailable'});
   const known=acceptedNonce===undefined?await readBaseline?.(pin):null;
   const raw=acceptedNonce===undefined
    ?(same(known?.active,pin)?known.condition:null)
    :readIsolatedCommittedCondition(db,pin,acceptedNonce);
   const condition=originalShape(raw);
   if(!condition)return reply(409,{state:'condition-unavailable'});
   const observed=await readRisk?.(pin),support=acceptedNonce?await readAid?.(pin):null;
   // Fence across async selectors, without enriching or replaying old packets.
   const latest=await authorize(request);
   if(!valid(latest)||!same(latest,pin)||latest.worldMs!==pin.worldMs||
      latest.committedEffect!==acceptedNonce)return reply(409,{state:'condition-unavailable'});
   const risk=same(observed?.active,pin)&&observed?.state?.maySettle===false&&observed.state.mode==='verified-deep-observation'
    ?{mode:'water-advisory',qualification:['trained','not-qualified'].includes(observed.state.qualification)?
     observed.state.qualification:'unknown',maySettle:false}:null;
   // A floor-level health meter is not itself a 'down' or rescue event.
   const aid=same(support?.active,pin)&&support.nonce===acceptedNonce&&
    support.source==='isolated-current-aid-state-v1'&&support.state==='safe-down-awaiting-aid'&&
    condition.health.value===1&&condition.injury==='requires-care'
    ?{mode:'safe-down-awaiting-aid',label:'当前处于安全倒地状态，等待救助。'}:null;
   return reply(200,{me:{sceneCondition:condition},...(risk?{risk}:{}),...(aid?{aid}:{})});
  }catch{return reply(409,{state:'condition-unavailable'})}
 };
}
