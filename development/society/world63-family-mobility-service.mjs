// Private owner integration for the existing civil / activity / motion
// processors. No endpoint, scheduler, licence generator or account opening.
import {familyDispatchAuthority,readDispatchPin} from './world63-family-mobility-dispatch-clock.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {FamilyOfferDeclined} from './world63-family-mobility-declined.mjs';
import {recordFamilyRight,familyLicenceOffice,familyParkingOffice,familyTitleOffice,familyPeriodOffice} from './world63-family-mobility-rights.mjs';
import {familyMarketOffice,prepareFamilyApplication,reviewNpcOpportunity,approveFamilyPurchase,
 playerBankTerms,withdrawFamilyOrder} from './world63-family-mobility-market.mjs';
import {familyDealerOffice,reviewDealerFunding,prepareDealerGrant,changeDealerDebit,familyDebitOffice} from './world63-family-mobility-credit.mjs';
import {familyRouteOffice,approveNpcRoute} from './world63-family-mobility-npc-route.mjs';
import {familyActivityOffice,approveFamilyUse} from './world63-family-mobility-assignment.mjs';
import {familyParkingPaymentOffice,payNpcParking} from './world63-family-mobility-parking.mjs';
import {familyCareOffice,familyShopOffice,settleNpcCare} from './world63-family-mobility-aftercare.mjs';

export const familyServiceAuthority=Symbol('national household vehicle event coordinator');
const sources=new WeakMap();
const offices=new Map([['licence',familyLicenceOffice],['parking',familyParkingOffice],['vacancy',familyTitleOffice],
 ['opportunity',familyMarketOffice],['playerOrder',familyMarketOffice],['withdrawal',familyMarketOffice],
 ['underwriting',familyDealerOffice],['debit',familyDebitOffice],
 ['route',familyRouteOffice],['sharing',familyActivityOffice],['parkingPayment',familyParkingPaymentOffice],
 ['care',familyCareOffice],['workshop',familyShopOffice],['nonEarner',familyPeriodOffice]]);
const word=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const need=v=>{if(!v)throw Error('未通过家庭车辆事件核验')};
const matches=(v,scope)=>v&&Object.keys(scope).every(k=>scope[k]===v[k]);
const only=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k));
const pick=(v,keys)=>Object.fromEntries(keys.map(k=>[k,v[k]]));
const basis=['epochId','epochAt','manifestId','worldVersion','worldMs'];
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();

// Each reader must be mounted by its own office. The coordinator has no
// power to promote an arbitrary input document into a parking or credit grant.
export function bindFamilySource(kind,reader,office){
 if(!offices.has(kind)||office!==offices.get(kind)||typeof reader!=='function')return null;
 const handle=Object.freeze({});
 sources.set(handle,{kind,reader});
 return handle;
}
// The existing service can still be used in isolated office-specific tests.
// An official household-owner mount must instead possess all distinct original
// office capabilities. A string, HTTP input, duplicate handle or mere count is
// never evidence of an implemented source.
export function reviewFamilySources(channels,authority){
 if(authority!==familyServiceAuthority||!Array.isArray(channels)||channels.length>offices.size)return null;
 const kinds=new Set();
 for(const handle of channels){
  if(!handle||typeof handle!=='object')return null;
  const source=sources.get(handle);
  if(!source||kinds.has(source.kind))return null;
  kinds.add(source.kind);
 }
 const missing=[...offices.keys()].filter(kind=>!kinds.has(kind));
 return Object.freeze({ready:missing.length===0,missing:Object.freeze(missing),bound:kinds.size});
}
async function memberScope(db,pin,ordinal,topologyHash){
 const row=await read(db,`SELECT json_extract(current_json,'$.household') householdId FROM society_pop_members
  WHERE epoch_id=? AND epoch_at=? AND ordinal=?`,pin.epochId,pin.epochAt,ordinal);
 if(!word(row?.householdId))return null;
 const q={...pin,householdId:row.householdId};
 const family=await readFamily(db,q);
 const m=family?.members.find(v=>v.ordinal===ordinal);
 if(!m)return null;
 const scope=Object.freeze({...pick(q,basis),householdId:q.householdId,topologyHash,ordinal,cid:m.cid,generation:m.generation,
  sourceKind:m.sourceKind,memberRevision:m.revision,stateHash:m.stateHash});
 return {scope,family};
}
const current=async(env,pin)=>{
 const next=await readDispatchPin(env,pin.manifestId,familyDispatchAuthority);
 return matches(next,pick(pin,basis))&&next.processedClock.clockRevision===pin.processedClock.clockRevision;
};

async function acceptOpportunity(env,q,scope,opportunity,get){
 const db=env.XILE_DB;
 need(scope.sourceKind==='generated-npc'&&opportunity.automaticPurchaseApproved===true&&
  opportunity.modelOnly!==true&&opportunity.completePeriod===true&&Array.isArray(opportunity.offers)&&
  opportunity.offers.length>=1&&opportunity.offers.length<=8);
 // Every alternative competes for one approved household budget/need and
 // one immutable application number. No user, price or income is supplied
 // by the dispatcher. The checkout reader computes all three independently.
 const common=pick(opportunity,['verified','completePeriod','budgetApproved','stockVerified','travelVerified',
  'driverOrdinal','from','closedAt','until','budget','need','maxPrice']);
 const choices=[];
 for(const offer of opportunity.offers){
  const proof={...scope,...common,approval:opportunity.receipt,...pick(offer,['city','model','listing','stockRef',
   'bayKey','monthlyFuel','serviceVisitsPerYear','operatingEstimateRef','finance'])};
  if(proof.finance&&!word(proof.finance.grantRef))continue;
  const lender=proof.finance?await get('underwriting',proof.finance.grantRef):null;
  if(proof.finance&&(!lender||lender.contract!==proof.finance.grantRef||lender.until>proof.until||
   lender.approval!==proof.approval||proof.finance.consent!==true||proof.finance.autoDebit!==true))continue;
  try{
   const terms=await reviewNpcOpportunity(db,q,proof,familyMarketOffice,lender?
    args=>reviewDealerFunding(db,q,lender,args,familyDealerOffice):null);
   // Same one-year comparison as planHouseholdMobility, plus contracted interest.
   const cost=BigInt(terms.price)+12n*BigInt(terms.monthly)+BigInt(terms.interest);
   choices.push({proof,lender,cost});
  }catch(error){if(!(error instanceof FamilyOfferDeclined))throw error}
 }
 if(!choices.length)return {status:'held'};
 choices.sort((a,b)=>a.cost<b.cost?-1:a.cost>b.cost?1:
  a.proof.stockRef<b.proof.stockRef?-1:a.proof.stockRef>b.proof.stockRef?1:0);
 const {proof,lender}=choices[0];
 need(await current(env,q));
 // NPC acceptance can create only an application. The original market,
 // driver, two bays, bank and actual arrival still gate the sale.
 const application=await prepareFamilyApplication(db,q,{...proof,consent:true},familyMarketOffice);
 const funding=lender?prepareDealerGrant(db,q,lender,familyDealerOffice,proof):null;
 try{
  await db.batch(funding?[application.write,funding.write]:[application.write]);
  return {status:'queued'};
 }catch(error){
  if(await application.existing()&&(!funding||await funding.existing()))return {status:'replayed'};
  throw error;
 }
}

export function createFamilyService({manifestId,channels,step}={},authority){
 if(authority!==familyServiceAuthority||!word(manifestId)||!Array.isArray(channels)||!channels.length||
  channels.length>offices.size||typeof step!=='function')return null;
 const readers=new Map();
 for(const handle of channels){
  const source=sources.get(handle);
  if(!source||readers.has(source.kind))return null;
  readers.set(source.kind,source.reader);
 }
 const pin=env=>readDispatchPin(env,manifestId,familyDispatchAuthority);
 async function frame(env){
  const p=await pin(env);
  if(!p)return null;
  const topology=await readFormalSceneTopology(env,p,formalMotionContextAuthority);
  return topology?{pin:p,topology}:null;
 }
 async function ingest(env,{pin,topology},kind,ordinal,receipt){
  const db=env.XILE_DB;
  const {scope,family}=await memberScope(db,pin,ordinal,topology.topologyHash)??{};
  if(!scope)return {status:'unregistered'};
  if(kind==='opportunity'&&scope.sourceKind!=='generated-npc')return {status:'excluded'};
  if(kind==='playerOrder'&&scope.sourceKind!=='player')return {status:'excluded'};
  const get=async(name,id)=>{
   const reader=readers.get(name);
   if(!reader)return null;
   const raw=await reader(env,scope,id);
   if(raw==null)return null;
   const proof=structuredClone(raw);
   need(proof.verified===true&&matches(proof,scope)&&word(proof.receipt)&&(id===null||proof.receipt===id));
   return proof;
  };
  const proof=await get(kind,receipt);
  if(!proof)return {status:'missing'};
  const q={...pin,...topology,...scope,eventFamily:family,world:topology.map,peers:[]};
  if(kind==='opportunity')return acceptOpportunity(env,q,scope,proof,get);
  if(kind==='care'){
   need(scope.sourceKind==='generated-npc'&&word(proof.quote));
   const shop=await get('workshop',proof.quote);
   need(shop&&await current(env,pin));
   const receipt=await settleNpcCare(db,q,proof,shop,familyCareOffice,familyShopOffice,()=>current(env,pin));
   return {status:receipt.replayed?'replayed':'recorded'};
  }
  need(await current(env,pin));
  let result;
  if(kind==='playerOrder'||kind==='withdrawal'){
   const member=family.members.find(m=>m.ordinal===ordinal);
   need(proof.consent===true&&proof.modelOnly!==true&&proof.automaticPurchaseApproved!==true);
   if(scope.sourceKind==='player')need(proof.uid===member.sourceKey&&proof.personalConfirmation===true);
   if(kind==='playerOrder'){
    need(proof.approval===receipt&&proof.withdrawalApproved!==true&&
      (proof.payment==='cash'&&proof.finance===undefined||proof.payment==='bank'&&playerBankTerms(proof.finance)));
    result=await approveFamilyPurchase(db,q,proof,familyMarketOffice);
   }else{
    need(proof.withdrawalApproved===true&&proof.approval!==receipt&&!receipt.startsWith('self-'));
    result=await withdrawFamilyOrder(db,{...q,uid:member.sourceKey,revision:member.revision},
     {approval:proof.approval,evidence:receipt},familyMarketOffice);
   }
  }else if(['licence','parking','vacancy','nonEarner'].includes(kind)){
   need(proof.evidence===receipt);
   result=await recordFamilyRight(db,q,proof,offices.get(kind));
  }else if(kind==='route'){
   need(scope.sourceKind==='generated-npc'&&proof.route===receipt);
   result=await approveNpcRoute(env,manifestId,proof,familyRouteOffice);
  }else if(kind==='sharing'){
   need(scope.sourceKind==='player'&&proof.ownerOrdinal===ordinal&&proof.selectionId===receipt);
   result=await approveFamilyUse(env,manifestId,proof,familyActivityOffice);
  }else if(kind==='debit'){
   need(scope.sourceKind==='generated-npc'&&proof.evidence===receipt);
   result=await changeDealerDebit(db,q,proof,familyDebitOffice);
  }else if(kind==='parkingPayment'){
   need(scope.sourceKind==='generated-npc');
   result=await payNpcParking(db,q,proof,familyParkingPaymentOffice);
  }else throw Error('无独立执行权');
  return {status:result.replayed?'replayed':'recorded'};
 }
 async function apply(env,event){
  need(only(event,['kind','ordinal','receipt'])&&readers.has(event.kind)&&!['underwriting','workshop'].includes(event.kind)&&
   integer(event.ordinal)&&word(event.receipt));
  const f=await frame(env);
  if(!f)return {status:'unavailable'};
  return ingest(env,f,event.kind,event.ordinal,event.receipt);
 }
 // Ordered keyset pages over registered civil members, including sparse
 // districts. Progress is a processing cursor, never a national asset count.
 async function consider(env,options={}){
  need(only(options,['cursor','limit'])&&readers.has('opportunity'));
  const {cursor=null,limit=8}=options;
  need(integer(limit)&&limit>=1&&limit<=32);
  const f=await frame(env);
  if(!f)return {status:'unavailable'};
  const scope=pick(f.pin,['epochId','epochAt','manifestId']);
  need(cursor===null||only(cursor,[...Object.keys(scope),'after'])&&matches(cursor,scope)&&integer(cursor.after));
  const page=await env.XILE_DB.prepare(`SELECT ordinal,source_kind kind FROM society_pop_members
   WHERE epoch_id=? AND epoch_at=? AND ordinal>? ORDER BY ordinal LIMIT ?`)
   .bind(scope.epochId,scope.epochAt,cursor?.after??-1,limit+1).all();
  const counts={examined:0,queued:0,replayed:0,held:0,missing:0,excluded:0,unregistered:0};
  let after=cursor?.after;
  for(const row of page.results.slice(0,limit)){
   if(row.kind!=='generated-npc')counts.excluded++;
   else{
    const result=await ingest(env,f,'opportunity',row.ordinal,null);
    counts[result.status]++;
   }
   after=row.ordinal;counts.examined++;
  }
  need(await current(env,f.pin));
  return {status:'processed',counts,next:page.results.length>limit?{...scope,after}:null};
 }
 // Each turn is explicitly requested by the original event processor.
 // No self-rescheduling or simulated elapsed time. Existing job leases
 // arbitrate concurrent city and nationwide consumers.
 async function advance(env,options={}){
  need(only(options,['kind','city','limit']));
  const {kind,city=null,limit=1}=options;
  need(['buyer','drive','payment'].includes(kind)&&integer(limit)&&limit>0&&limit<=16&&
   (city===null||integer(city)&&city<63));
  const counts={};
  let examined=0;
  for(;examined<limit;examined++){
   const {status}=await step(env,{kind,city});
   if(status==='unavailable'||status==='idle')return {status,examined,counts};
   counts[status]=(counts[status]??0)+1;
  }
  return {status:'limit',examined,counts};
 }
 return Object.freeze({apply,consider,advance});
}
