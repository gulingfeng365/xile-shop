// Authoritative fare quotes only. Inputs must come from a server-owned service
// catalog and verified operator configuration, never from a rider's POST body.
const key=/^[a-z][a-z0-9:-]{0,75}$/;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const validFare=n=>Number.isSafeInteger(n)&&n>=0;
const kinds=new Set(['city','intercity']);
const result=(ok,code,more={})=>Object.freeze({ok,code,...more});
const plain=o=>o!=null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));

export function quoteBusFare({line,fromStop,toStop,clock,policy}={}){
 if(!clock||clock.paused!==false||!positive(clock.revision)||!positive(clock.worldMs))return result(false,'clock-unavailable');
 if(!line||typeof line.id!=='string'||!key.test(line.id)||line.status!=='running'||
    !kinds.has(line.kind)||!positive(line.serviceRevision)||!Array.isArray(line.stops))return result(false,'service-unavailable');
 const i=line.stops.indexOf(fromStop),j=line.stops.indexOf(toStop);
 if(i<0||j<0||i===j||new Set(line.stops).size!==line.stops.length)return result(false,'invalid-stops');
 if(!plain(policy)||policy.state!=='approved'||!positive(policy.revision)||!positive(policy.effectiveWorldMs)||
    policy.effectiveWorldMs>clock.worldMs||!plain(policy.byLine)||!plain(policy.defaults))return result(false,'tariff-unavailable');
 // No implicit price, no cross-mode fallback and no floating point coins.
 // An explicit zero is an approved free fare, unlike a missing amount.
 const entry=Object.hasOwn(policy.byLine,line.id)?policy.byLine[line.id]:policy.defaults[line.kind];
 if(!validFare(entry))return result(false,'tariff-unavailable');
 return result(true,'quoted',{lineId:line.id,fromStop,toStop,amount:entry,currency:'联邦币',
   policyRevision:policy.revision,serviceRevision:line.serviceRevision,clockRevision:clock.revision});
}

export function sameBusFare(expected,current){
 return expected?.ok===true&&current?.ok===true&&
  ['lineId','fromStop','toStop','amount','currency','policyRevision','serviceRevision','clockRevision']
    .every(k=>expected[k]===current[k]);
}
