// Original household purchase reader, invoked read-only per exact enumerated
// door to compare single-store complete needs. No new stock/price, event,
// household ledger, order, bank, delivery, walking or production service.
import {createFormalHouseholdPurchaseReader,familyShoppingReadAuthority} from '../commerce/formal-household-purchase-read-core.mjs';
import {quote} from '../society/model.mjs';
import {firmFoodOffer,enterpriseFoodOffer,householdShoppingNeeds,planHouseholdShopping} from '../commerce/household-shopping.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {npcChoiceReviewAuthority,reviewCoalescedNpcChoiceBatch,reviewNpcChoiceBatch} from './xl-choice-01-npc-bridge.mjs';
import {npcPopScopeKeys as scopeKeys,npcKey as key,npcNat as nat,npcSame as same,validNpcCheckpoint,readCurrentNpcPopEvent,npcAbortableReadDb} from './xl-choice-01-npc-pop-event.mjs';
export const npcOriginalShoppingReadAuthority=Symbol('isolated original household purchasing event and read owners');
const pref=x=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length>0&&Object.entries(x).every(([k,v])=>['totalCost','metres'].includes(k)&&nat(v)&&v<=100)&&Object.values(x).some(v=>v>0);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const fields=['epochId','epochAt','worldVersion','worldMs'];
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const sameBody=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const validRequest=r=>r&&nat(r.days)&&r.days>=1&&r.days<=7&&Array.isArray(r.requests??[])&&(r.requests??[]).length<=8&&(r.requests??[]).every(x=>x?.sku==='enterprise-food:1'&&x.category==='food'&&x.essential===false&&x.quantity===1);
export async function reviewOriginalNpcShoppingEvents(events,{db,readOwnedEvent,readShoppingNeed,readCandidateScope,householdOwners,signal,alreadyCoalesced=false}={},authority){
 if(authority!==npcOriginalShoppingReadAuthority||!db?.prepare||[readOwnedEvent,readShoppingNeed,readCandidateScope].some(f=>typeof f!=='function')||
    !['readFamily','readBudget','readHousing','readMealInventory','readPresence','readDoors'].every(k=>typeof householdOwners?.[k]==='function')||!Array.isArray(events)||events.some(e=>e?.domain!=='shopping'))return {ok:false,code:'original-npc-shopping-read-owners-required',outcomes:[],writes:0};
 db=npcAbortableReadDb(db,signal);
 const readOwnedDecision=async e=>{
  if(signal?.aborted)return null;
  const x=await readOwnedEvent(e,{signal});if(signal?.aborted)return null;
  if(!validNpcCheckpoint(x,e)||!pref(x.preferences))return null;
  const [member,need]=await Promise.all([readCurrentNpcPopEvent(db,x),readShoppingNeed(x.q,{signal})]);
  if(signal?.aborted||!member||need?.committed!==true||need.source!=='isolated-original-npc-shopping-need-owner'||!same(need,x.q,scopeKeys)||!key(need.receiptId)||typeof need.seekingPurchase!=='boolean'||!key(need.householdId)||!key(need.manifestId)||!validRequest(need.request))return null;
  return {...e,ownerVerified:true,roleKind:'npc',ownerReceipt:x.ownerReceipt,processedRevision:x.processedRevision,cooldownUntilWorldMs:x.cooldownUntilWorldMs,
   needActive:need.seekingPurchase,regionId:x.regionId,query:'original-npc-household-purchase',preferences:x.preferences,filters:{},q:Object.fromEntries(scopeKeys.map(k=>[k,x.q[k]])),
   memberRevision:x.memberRevision,memberEventRequestId:x.memberEventRequestId,candidateScopeVersion:x.candidateScopeVersion,needReceipt:need.receiptId,householdId:need.householdId,manifestId:need.manifestId,
   request:{days:need.request.days,requests:(need.request.requests??[]).map(r=>({sku:r.sku,category:r.category,quantity:r.quantity,essential:r.essential}))}};
 };
 const createAuthorizedReader=async p=>createChoiceReader({readSnapshot:async({domain,scope,query})=>{
  if(signal?.aborted)return {authorized:false};
  const request={q:p.q,ownerReceipt:p.ownerReceipt,needReceipt:p.needReceipt,regionId:p.regionId,householdId:p.householdId,manifestId:p.manifestId};
  const result=await readCandidateScope(request,{signal});
  if(signal?.aborted||result?.authorized!==true||result.complete!==true||result.scopeKind!=='owner-enumerated-exact-doors'||result.version!==p.candidateScopeVersion||!same(result.q,p.q,scopeKeys)||result.ownerReceipt!==p.ownerReceipt||result.needReceipt!==p.needReceipt||
     result.regionId!==p.regionId||!same(result.pin,{...p.q,householdId:p.householdId,manifestId:p.manifestId},[...fields,'householdId','manifestId'])||
     !same(result.actor,{...p.q,revision:p.memberRevision},['ordinal','cid','generation','revision'])||!Array.isArray(result.doorIds)||result.doorIds.length<1||result.doorIds.length>16||
     new Set(result.doorIds).size!==result.doorIds.length||result.doorIds.some(id=>!key(id))||!nat(result.expiresAt)||result.expiresAt<=scope.worldMs||
     domain!=='shopping'||query!==p.query||!same(scope,p,['epochId','worldVersion','worldMs','regionId']))return {authorized:false};
  const scopeSnapshot=canon(result),doorIds=result.doorIds.slice(),pin=structuredClone(result.pin),actor=structuredClone(result.actor);
  // Re-read each original proof exactly as the original reader requests;
  // ensure original current household and presence evidence also agrees
  // across the compared doors, not just within a single store plan.
  let changed=false;const observed=new Map();
  const observe=(k,value)=>{if(signal?.aborted)return null;const snapshot=canon(value);if(observed.has(k)&&!sameBody(snapshot,observed.get(k))){changed=true;return null}observed.set(k,snapshot);return value};
  const watched=Object.fromEntries(['readFamily','readBudget','readHousing','readMealInventory','readPresence'].map(k=>[k,async(...args)=>signal?.aborted?null:observe(k,await householdOwners[k](...args,{signal}))]));
  const options=[];
  for(const doorId of doorIds){
   if(signal?.aborted)return {authorized:false};
   // Every original owner read still occurs before and after the exact
   // quote. The wrapper narrows one complete scope to that same original
   // door. It rejects dropped or substituted doors on either read.
   const plan=await createFormalHouseholdPurchaseReader({...watched,quoteFirm:quote,firmFoodOffer,enterpriseFoodOffer,householdShoppingNeeds,planHouseholdShopping,
    readDoors:async(db,q)=>{
     if(signal?.aborted)return null;const rows=await householdOwners.readDoors(db,q,{signal});
     if(!Array.isArray(rows)||rows.length!==doorIds.length||new Set(rows.map(r=>r?.doorId)).size!==rows.length||rows.some(r=>!doorIds.includes(r?.doorId)))return null;
     const checked=observe('doors',rows.slice().sort((a,b)=>a.doorId<b.doorId?-1:a.doorId>b.doorId?1:0));return checked?checked.filter(r=>r.doorId===doorId):null;
    }},familyShoppingReadAuthority)(db,pin,actor,p.request);
   const original=plan?.readOnly===true&&plan.settles===false&&plan.reserves===false&&plan.grantsMovement===false&&plan.worldVersion===scope.worldVersion&&plan.wholeCommercialNetworkCoverage===false;
   const v=plan?.plan;
   const ok=original&&plan.status==='proposed'&&v?.doorId===doorId&&nat(v.total)&&v.total>0&&nat(v.metres)&&nat(v.budget)&&v.total<=v.budget&&Array.isArray(v.unfilled)&&v.unfilled.length===0&&Array.isArray(v.lines)&&v.lines.length>0&&
    v.lines.every(r=>key(r.sku)&&nat(r.quantity)&&r.quantity>0&&nat(r.price)&&r.price>0&&r.cost===r.quantity*r.price)&&v.lines.reduce((n,r)=>n+r.cost,0)===v.total;
   const unavailable=original&&(plan.status==='nothing-needed'||plan.status==='no-purchase-proposed'&&Array.isArray(v?.diagnosis)&&v.diagnosis.length===1&&v.diagnosis[0].reason==='no-affordable-match');
   const version=await hash([result.version,p.needReceipt,p.memberEventRequestId,doorId,plan?.status??null,plan?.reason??null,ok?v.lines:null,ok?v.total:null,ok?v.metres:null]);
   options.push({id:doorId,version,source:'original-household-purchase-review-only',label:'原单店采购候选 '+doorId,availability:ok?'available':unavailable?'unavailable':'unknown',scope,
    updatedAt:scope.worldMs,expiresAt:result.expiresAt,metrics:{totalCost:ok?v.total:null,metres:ok?v.metres:null}});
  }
  if(signal?.aborted)return {authorized:false};const current=await readCandidateScope(request,{signal});if(changed||!sameBody(current,scopeSnapshot))return {authorized:false};
  if(signal?.aborted)return {authorized:false};
  return {authorized:true,query,scope,version:result.version,complete:options.every(o=>o.availability!=='unknown'),options};
 },readCurrentOption:async()=>null},choiceReadAuthority);
 return (alreadyCoalesced?reviewNpcChoiceBatch:reviewCoalescedNpcChoiceBatch)(events,{readOwnedDecision,createAuthorizedReader,signal},npcChoiceReviewAuthority);
}
