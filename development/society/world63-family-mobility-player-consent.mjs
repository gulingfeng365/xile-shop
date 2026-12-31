// Private original player consent boundary. GET computes a verified current
// offer; only an authenticated POST of its opaque reference can become a
// market approval. No browser-supplied actor, prices, financing terms or pose.
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {familyMarketOffice,playerBankTerms} from './world63-family-mobility-market.mjs';
import {readFamily,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {createFamilySessionHandler,familyGatewayAuthority,familyVehiclePath} from './world63-family-mobility-gateway.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';
import {fleet} from '../../site/city2d-fleet.js';
export const familyPlayerConsentAuthority=Symbol('actual authenticated household player consent');
export const familyApplicationPath=familyVehiclePath+'/application';
const code=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>!!a&&Object.keys(b).every(k=>a[k]===b[k]);
const pick=(v,keys)=>Object.fromEntries(keys.map(k=>[k,v[k]]));
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, X-Xile-Map-Mode','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'};
const reply=(v,status=200)=>Response.json(v,{status,headers});
const basis=['epochId','epochAt','householdId','worldVersion','worldMs','uid','cid','generation','ordinal','stateHash','topologyHash'];
const fields=['driverOrdinal','city','model','listing','stockRef','bayKey','monthlyFuel','serviceVisitsPerYear','operatingEstimateRef','until','from','closedAt','maxPrice'];
const budgetKeys=['basisRef','revision','cashLimit','protectedReserve','monthlyEssential','monthlyFleetCost'];
const needKeys=['slot','serviceRef','requiredTrips','tripsCoveredByCurrentFleet','tripsCoveredByAlternatives','monthlyAlternativeCost'];
export function familyConsentScope(identity,manifestId){
 const s=identity?.subject;
 if(!s||!code(manifestId)||!code(s.uid)||!code(s.cid)||!nat(s.ordinal)||!nat(s.revision)||!nat(s.worldMs)||
  !nat(s.worldVersion)||!nat(s.generation)||!identity?.motion?.clockRunning||
  identity.motion.processedMs!==s.worldMs||identity.motion.topologyHash!==s.topologyHash)return null;
 return Object.freeze({...pick(s,basis),manifestId,sourceKind:'player',memberRevision:s.revision});
}
function verifiedOffer(raw,q){
 if(!raw||!same(raw,q)||raw.verified!==true||raw.offerApproved!==true||raw.consent===true||raw.personalConfirmation===true||raw.completePeriod!==true||raw.stockVerified!==true||
  raw.budgetApproved!==true||raw.travelVerified!==true||raw.modelOnly===true||raw.automaticPurchaseApproved===true||
  !code(raw.approval)||!code(raw.sourceReceipt)||!privatePassenger(raw.model)||!nat(raw.city)||raw.city>=63||
  !nat(raw.maxPrice)||raw.maxPrice<=0||!nat(raw.until)||raw.until<=q.worldMs||
  !code(raw.stockRef)||!code(raw.operatingEstimateRef)||typeof raw.bayKey!=='string'||!raw.bayKey.startsWith('street:')||
  !nat(raw.driverOrdinal)||!nat(raw.monthlyFuel)||!nat(raw.serviceVisitsPerYear)||
  !nat(raw.from)||!nat(raw.closedAt)||!raw.budget||!raw.need)return null;
 const budget=pick(raw.budget,budgetKeys),need=pick(raw.need,needKeys);
 if(!code(budget.basisRef)||!code(need.slot)||!code(need.serviceRef)||
  !budgetKeys.slice(1).every(k=>nat(budget[k]))||!needKeys.slice(2).every(k=>nat(need[k])))return null;
 let finance;
 if(raw.payment==='bank'){
  const x=raw.finance;
  if(!x||x.kind!=='bank'||x.holdTitle!==true||!playerBankTerms({...x,consent:true}))return null;
  // The preview explicitly has no player consent. The POST below alone
  // converts a reviewed financing proposal into a personal authorization.
  finance=pick(x,['kind','principal','weeks','maximumInterest','holdTitle']);
 }else if(raw.payment!=='cash'||raw.finance!==undefined)return null;
 return Object.freeze({...q,verification:'original-player-offer',verified:true,completePeriod:true,stockVerified:true,
  budgetApproved:true,travelVerified:true,modelOnly:false,automaticPurchaseApproved:false,
  approval:raw.approval,sourceReceipt:raw.sourceReceipt,...pick(raw,fields),budget:Object.freeze(budget),need:Object.freeze(need),
  payment:raw.payment,...(finance?{finance:Object.freeze(finance)}:{})});
}
export function openNativeFamilyPlayerConsent({manifestId,readVerifiedPlayerOffer,authorizeIdentity}={},authority){
 if(authority!==familyPlayerConsentAuthority||!code(manifestId)||typeof readVerifiedPlayerOffer!=='function')return null;
 const pending=new Map();
 const channel=bindFamilySource('playerOrder',async(env,q,receipt)=>{
  const slot=pending.get(receipt);
  return slot?.env===env&&same(slot.proof,q)?slot.proof:null;
 },familyMarketOffice);
 if(!channel)return null;
 async function review(env,identity,request){
  const q=familyConsentScope(identity,manifestId),db=env?.XILE_DB;
  if(!q||!db?.prepare)return null;
  const household=await readFamily(db,q);
  const payer=household?.members.find(m=>m.sourceKind==='player'&&m.sourceKey===q.uid&&m.ordinal===q.ordinal&&
   m.cid===q.cid&&m.generation===q.generation&&m.revision===q.memberRevision&&m.stateHash===q.stateHash&&m.lifeState==='active'&&m.age>=18);
  if(!payer)return null;
  const offer=verifiedOffer(await readVerifiedPlayerOffer(env,q,identity),q);
  if(!offer||offer.driverOrdinal!==payer.ordinal||!sameFamilySnapshot(db,household,await readFamily(db,q)))return null;
  // Self-drive only in this endpoint. A different member's licence or
  // household membership never substitutes for their own consent.
  const actionRef=await digest(['voluntary-player-family-order-v1',offer]);
  return {offer,actionRef,name:fleet[offer.model]?.[0]??null};
 }
 function handler(service){
  if(typeof service?.apply!=='function')return null;
  return createFamilySessionHandler('application',async (env,identity,input,request)=>{
   const result=await review(env,identity,request);
   if(!input)return reply(result?{application:{name:result.name,priceLimit:result.offer.maxPrice,payment:result.offer.payment,
    finance:result.offer.finance??null,actionRef:result.actionRef},ready:true}:{application:null,ready:false});
   if(!result||result.actionRef!==input.actionRef)return reply({error:'application-changed'},409);
   if(authorizeIdentity&&await authorizeIdentity(env,identity)!==true)return reply({error:'application-unavailable'},409);
   const {offer}=result,receipt=offer.approval;
   const proof=Object.freeze({...offer,receipt,consent:true,personalConfirmation:true,
    ...(offer.finance?{finance:Object.freeze({...offer.finance,consent:true})}:{})});
   let slot=pending.get(receipt);
   if(slot&&(slot.env!==env||slot.actionRef!==input.actionRef))return reply({error:'application-conflict'},409);
   if(!slot){
    if(pending.size>=32)return reply({error:'application-busy'},503);
    slot={env,actionRef:input.actionRef,proof,users:0};pending.set(receipt,slot);
   }
   slot.users++;
   try{
    const response=await service.apply(env,{kind:'playerOrder',ordinal:proof.ordinal,receipt});
    if(!['recorded','replayed'].includes(response?.status))return reply({error:'application-unavailable'},409);
    return reply({ok:true,applicationRecorded:true,replayed:response.status==='replayed'});
   }finally{if(!--slot.users&&pending.get(receipt)===slot)pending.delete(receipt)}
  },familyGatewayAuthority,{authorizeIdentity});
 }
 return Object.freeze({channel,handler});
}
