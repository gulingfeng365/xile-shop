// Private shared ceiling, durable reservation BEFORE every processing attempt.
// No production binding or public API. Failed/crashed reservations remain charged;
// no refunds without authoritative known usage. Parallel lanes share same CAS.
// Counts attempted max archive operations/bytes, not actual billing. Gate callers
// must cease scheduling on 'ceiling' or 'reservation-conflict'; read-side control
// overhead per attempted reservation is separate (one GET+one CAS).
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const economicBudgetAuthority=Symbol('private shared model economic budget ledger');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0,check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),json=x=>enc.encode(JSON.stringify(x)),dig=x=>fingerprint(json(x));
const keys=['attempts','get','put','readBytes','writeBytes'];
const valid=x=>x&&keys.every(k=>N(x[k]));
const add=(a,b)=>Object.fromEntries(keys.map(k=>[k,a[k]+b[k]]));
export async function createSharedEconomicBudget({archive,manifestHash,phaseDigest,phaseTarget,cap,enabled,guard,bindingProof}={},authority){
 check(authority===economicBudgetAuthority&&H(manifestHash)&&H(phaseDigest)&&N(phaseTarget)&&valid(cap)&&keys.every(k=>cap[k]>0)&&typeof enabled==='function'&&typeof guard==='function'&&typeof archive?.get==='function'&&typeof archive?.put==='function'&&bindingProof?.verified===true&&bindingProof.modelOnly===true&&bindingProof.distinctFromInputAndOpeningAndFormal===true,'private economic budget authority');
 const budgetDigest=await dig({manifestHash,phaseDigest,phaseTarget,cap}),key='current-model-economic-food-phase-bound-v1/'+manifestHash+'/budget/'+budgetDigest+'.json',zero=Object.fromEntries(keys.map(k=>[k,0]));
 async function read(){const o=await archive.get(key);if(!o)return {etag:null,charged:zero};check(N(o.size)&&o.size<=4096&&o.size>0,'budget record cap');const bytes=new Uint8Array(await o.arrayBuffer()),x=JSON.parse(dec.decode(bytes)),{digest,...body}=x;check(bytes.length===o.size&&x.kind==='anonymous-economic-budget-v1'&&x.modelOnly===true&&x.formalWrites===0&&x.budgetDigest===budgetDigest&&await dig(body)===digest&&valid(x.charged)&&keys.every(k=>x.charged[k]<=cap[k]),'budget record proof');return{etag:o.etag,charged:x.charged}}
 async function reserve(maximum){
  check(enabled()&&await guard({phaseDigest,phaseTarget,budgetDigest})===true&&valid(maximum)&&maximum.attempts===1,'economic budget guard');
  const old=await read(),next=add(old.charged,maximum);
  if(!valid(next)||!keys.every(k=>next[k]<=cap[k]))return{ok:false,code:'ceiling',charged:old.charged,cap,budgetDigest,modelOnly:true,formalWrites:0};
  const body={kind:'anonymous-economic-budget-v1',budgetDigest,charged:next,modelOnly:true,formalWrites:0},bytes=json({...body,digest:await dig(body)}),condition=old.etag?{etagMatches:old.etag}:{etagDoesNotMatch:'*'};
  let r;try{r=await archive.put(key,bytes,{onlyIf:condition})}catch{}
  if(!r)return{ok:false,code:'reservation-conflict',charged:old.charged,cap,budgetDigest,modelOnly:true,formalWrites:0};
  check(r.size===bytes.length,'budget reservation write proof');return {ok:true,charged:next,cap,budgetDigest,modelOnly:true,formalWrites:0}
 }
 return Object.freeze({reserve,inspect:async()=>({charged:(await read()).charged,cap,budgetDigest,modelOnly:true,formalWrites:0}),budgetDigest});
}
