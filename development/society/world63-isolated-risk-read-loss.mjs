// Isolated read-only display composition. A flaky advisory read is distinct
// from a failed identity read. No request from this module may write state.
const fields=['worldEpoch','scope','session','cid','generation'];
const eq=(a,b)=>a&&b&&fields.every(k=>a[k]===b[k]);
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const valid=v=>v&&[v.worldEpoch,v.session,v.cid].every(key)&&
 typeof v.scope==='string'&&/^[a-f0-9]{64}$/.test(v.scope)&&Number.isSafeInteger(v.generation)&&v.generation>=1;
const version=v=>Number.isSafeInteger(v)&&v>=0;
const unknown=Object.freeze({mode:'unknown',qualification:'unknown',maySettle:false});
const meter=(x,max)=>x&&Number.isSafeInteger(x.value)&&Number.isSafeInteger(x.max)&&x.max>0&&
 x.max<=max&&x.value>=0&&x.value<=x.max?Object.freeze({value:x.value,max:x.max}):null;
function officialShape(s){
 const health=meter(s?.health,100),shield=meter(s?.shield,140),protection=meter(s?.protection,100);
 if(!health||health.max!==100||health.value===0||!shield)return null;
 const injury=['minor','major','requires-care'].includes(s.injury)?s.injury:null;
 return Object.freeze({health,shield,swimTrained:s.swimTrained===true,
  ...(injury?{injury}:{}),...(protection?{protection}:{})});
}
export function createIsolatedRiskReadLossView({enabled=false,owner,readRisk,paint,verifyAshoreCompletion}={}){
 let active=null,base=null,advice=unknown,serial=0;
 const owns=c=>enabled===true&&!!owner&&typeof owner==='object'&&c===owner;
 const show=()=>paint?.(base?Object.freeze({condition:base.condition,aid:base.aid,risk:advice}):null);
 function activate(c,next){
  if(!owns(c))return false;
  if(eq(active,next))return true;
  serial++;base=null;advice=unknown;
  active=valid(next)?Object.freeze(Object.fromEntries(fields.map(k=>[k,next[k]]))):null;show();return !!active;
 }
 function revoke(c){if(owns(c)){serial++;active=null;base=null;advice=unknown;show()}}
 function acceptCommitted(c,source){
  if(!owns(c)||!active||!eq(active,source?.active)||source.source!=='isolated-current-authorized-read-v1'||
    source.readOnly!==true||!version(source.revision)||base&&base.revision>=source.revision)return false;
  const view=officialShape(source.payload?.me?.sceneCondition);
  if(!view)return false;
  const aid=source.payload.aid;
  const waiting=aid?.mode==='safe-down-awaiting-aid'&&view.health.value===1&&view.injury==='requires-care'?
   Object.freeze({mode:'safe-down-awaiting-aid',label:'当前处于安全倒地状态，等待救助。'}):null;
  serial++;advice=unknown;base={revision:source.revision,condition:view,aid:waiting};show();
  return true;
 }
 async function refreshRisk(c){
  if(!owns(c)||!active||!base||typeof readRisk!=='function')return false;
  const i=++serial,pin=Object.freeze({...active,revision:base.revision});
  const current=()=>i===serial&&base?.revision===pin.revision&&eq(active,pin);
  const lose=()=>{
   if(!current())return false;
   if(advice!==unknown){advice=unknown;show()}
   return false;
  };
  try{
   const r=await readRisk(pin);
   if(!current())return false;
   if(r?.status===401||r?.status===403){revoke(c);return false}
   if(r?.ok!==true)return lose();
   const x=await r.json();
   if(!current())return false;
   if(x?.readOnly!==true||!eq(x.active,pin)||x.revision!==pin.revision||x.risk?.maySettle!==false||
      x.risk?.mode!=='water-advisory')return lose();
   advice=Object.freeze({mode:'water-advisory',
    qualification:['trained','not-qualified'].includes(x.risk.qualification)?x.risk.qualification:'unknown',maySettle:false});
   show();return true;
  }catch{return lose()}
 }
 // A current condition revision can also receive the separately sealed
 // ashore read; don’t replay the whole condition or clear the risk channel.
 function clearAshore(c,proof){
  if(!owns(c)||!base?.aid||!eq(active,proof?.active)||proof.active.revision!==base.revision||
     proof.mode!=='safe-shore-completed'||typeof verifyAshoreCompletion!=='function'||
     verifyAshoreCompletion(proof)!==true)return false;
  base={...base,aid:null};show();return true;
 }
 return Object.freeze({activate,revoke,acceptCommitted,refreshRisk,clearAshore});
}
