// Original formal household and operating evidence only. Never manufactures
// a licence, parking right, budget policy, quote approval, trip, fuel rate,
// consent, sale or ownership. The existing-cash reader is replay-only.
import {readFamily,sameFamilySnapshot} from './world63-family-mobility-roster.mjs';
import {readFamilyLicence,readUsableFamilyParking} from './world63-family-mobility-rights.mjs';
import {readFormalDealerStock} from './world63-family-dealer-formal-bridge.mjs';
import {readDealerFrame} from './world63-family-dealer-formal-bridge-core.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readFormalHouseholdDecisionEvidence} from './world63-family-mobility-decision-source.mjs';
import {closedElapsedPeriod,currentWorldHead} from './world63-family-mobility-decision-core.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';
import {quoteCar} from '../../site/city2d-fleet.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';

export const formalFamilyOperatingReadAuthority=Symbol('read authentic original family operation evidence only');
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/.test(s);
const ref=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(s);
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const hold=(reason,details={})=>({ready:false,reason,modelOnly:false,readOnly:true,authorizesPurchase:false,authorizesBudget:false,writes:0,...details});
const rows=(db,query,...a)=>db.prepare(query).bind(...a).all();
const read=(db,query,...a)=>db.prepare(query).bind(...a).first();
const memberRef=m=>[m.ordinal,m.cid,m.generation,m.revision,m.stateHash];
const digest=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),v=>v.toString(16).padStart(2,'0')).join('');
const goodScope=q=>q?.sourceKind==='player'&&['uid','cid','epochId','householdId','manifestId'].every(k=>token(q[k]))&&
 [q.epochAt,q.worldVersion,q.worldMs,q.generation,q.ordinal,q.memberRevision].every(positive)&&q.worldMs>=q.epochAt&&q.ordinal<=25000000&&hex(q.stateHash)&&hex(q.topologyHash);
async function context(env,q){
 if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||
  !env.XILE_DB?.prepare||!goodScope(q))return null;
 const db=env.XILE_DB;
 if(!await currentWorldHead(db,q))return null;
 const fam=await readFamily(db,q),m=fam?.members.find(v=>v.ordinal===q.ordinal);
 if(!m||m.sourceKind!=='player'||m.sourceKey!==q.uid||m.cid!==q.cid||m.generation!==q.generation||m.revision!==q.memberRevision||m.stateHash!==q.stateHash||m.lifeState!=='active'||m.age<18)return null;
 const topology=await readFormalSceneTopology(env,q,formalMotionContextAuthority);
 if(!topology?.map||topology.topologyHash!==q.topologyHash)return null;
 return {env,db,fam,m,map:topology.map};
}
async function unchanged(ctx,q){
 if(ctx.env.XILE_DB!==ctx.db||!await currentWorldHead(ctx.db,q))return false;
 const fam=await readFamily(ctx.db,q),topology=await readFormalSceneTopology(ctx.env,q,formalMotionContextAuthority);
 return sameFamilySnapshot(ctx.db,ctx.fam,fam)&&topology?.topologyHash===q.topologyHash;
}
const parkSQL=`SELECT r.evidence,r.resource,r.details,r.until_ms FROM world63_family_vehicle_rights_v1 r
 WHERE r.epoch_id=? AND r.epoch_at=? AND r.manifest_id=? AND r.household_id=? AND r.ordinal=? AND r.cid=? AND r.generation=? AND r.domain='parking'
 AND r.world_version<=? AND r.issued_ms<=? AND r.until_ms>?
 AND NOT EXISTS(SELECT 1 FROM world63_family_vehicle_rights_v1 x WHERE x.epoch_id=r.epoch_id AND x.epoch_at=r.epoch_at
 AND x.domain=r.domain AND x.resource=r.resource AND x.revision>r.revision)
 ORDER BY r.resource LIMIT 17`;
const parkArgs=q=>[q.epochId,q.epochAt,q.manifestId,q.householdId,q.ordinal,q.cid,q.generation,q.worldVersion,q.worldMs,q.worldMs];
// Exact same holder and current paid/free registered bay. The original
// geometry and cash quote are reused, but no stockRef/approval is invented.
export async function readProspectiveCashOperatingEvidence(env,q,authority){
 if(authority!==formalFamilyOperatingReadAuthority)return null;
 try{
  const ctx=await context(env,q);if(!ctx)return hold('current-formal-household-unavailable');
  const {db,m,map}=ctx,licence=await readFamilyLicence(db,q,m);
  if(!licence)return hold('driver-licence-unavailable');
  const list=(await rows(db,parkSQL,...parkArgs(q))).results;
  if(!Array.isArray(list)||list.length>16)return hold('parking-rights-unavailable');
  if(!list.length)return hold('parking-rights-unavailable');
  const offers=[];
  for(const item of list){
   const d=parse(item.details);
   if(!d||!nat(d.city)||d.city>=63||!privatePassenger(d.model)||d.key!==item.resource||!ref(item.evidence))return hold('parking-rights-unverified');
   const parking=await readUsableFamilyParking(db,{...q,map,city:d.city},item.resource,d.model);
   if(!parking||parking.ref!==item.evidence||parking.until!==item.until_ms||parking.model!==d.model||!nat(parking.monthlyCost))continue;
   const dealer=await readDealerFrame(db,q,d.city);
   if(!dealer)continue;
   const bay=chooseRegisteredDepotBay(map,{city:d.city,model:d.model})?.pickup;
   if(!bay?.key||legalRegisteredPark(map,{city:d.city,model:d.model},{x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading})?.key!==bay.key)continue;
   const quote=quoteCar(d.model);
   if(![quote.total,quote.insurance,quote.service,quote.registration,quote.tax,quote.retail].every(nat)||!positive(quote.total))continue;
   // A deterministic read digest is deliberately NOT an offer approval,
   // stock reservation, operating estimate receipt or authorization.
   const proofDigest=await digest(['observed-dedicated-cash-market-components-v1',q.epochId,q.epochAt,q.worldVersion,q.worldMs,q.manifestId,q.householdId,q.ordinal,q.cid,q.generation,q.memberRevision,q.stateHash,q.topologyHash,licence.evidence,parking.ref,d.city,d.model,quote.total,quote.insurance,quote.service,parking.monthlyCost,bay.key]);
   offers.push(Object.freeze({city:d.city,model:d.model,stockKind:'catalog-order-advisory',canonicalDealerOpen:true,catalogPrice:quote.total,
    annualInsuranceQuote:quote.insurance,serviceVisitQuote:quote.service,monthlyParkingQuote:parking.monthlyCost,
    monthlyFuel:null,serviceVisitsPerYear:null,totalMonthlyOperatingCost:null,paidOrFreeParkingVerified:true,
    dealerDeliveryGeometryVerified:true,until:Math.min(licence.until,parking.until),proofDigest,authorizesQuote:false,authorizesStock:false}));
  }
  if(!await unchanged(ctx,q))return hold('current-formal-household-changed');
  // Recheck the exact scope's current rights after all geometry reads. The
  // aggregate cannot publish a stale right that was superseded mid-request.
  const final=(await rows(db,parkSQL,...parkArgs(q))).results,again=await readFamilyLicence(db,q,m);
  if(JSON.stringify(final)!==JSON.stringify(list)||again?.evidence!==licence.evidence||!await currentWorldHead(db,q))return hold('rights-changed');
  return hold(offers.length?'complete-operating-approval-unavailable':'legal-parking-or-dealer-quote-unavailable',{
   known:Object.freeze(offers),unknown:['fuel-tariff-and-consumption','approved-service-frequency','independent-operating-approval','current-delivery-occupancy','future-required-trips','budget-policy']});
 }catch{return hold('operating-evidence-unavailable')}
}
// Read exact 30-elapsed-day payroll, typed debit and historical travel
// evidence already provided by #1475. No formal policy approval is inferred.
export async function readClosedCashBudgetEvidence(env,q,authority){
 if(authority!==formalFamilyOperatingReadAuthority)return null;
 if(!goodScope(q)||!closedElapsedPeriod(q))return hold('closed-elapsed-period-unavailable');
 try{
  const ctx=await context(env,q);if(!ctx)return hold('current-formal-household-unavailable');
  const obs=await readFormalHouseholdDecisionEvidence(env,q);
  if(!obs?.ready||obs.payerUid!==q.uid||JSON.stringify(obs.members)!==JSON.stringify(ctx.fam.members.map(memberRef))||!await unchanged(ctx,q))
   return hold(obs?.ready?'current-formal-household-changed':obs?.reason??'budget-evidence-unavailable');
  // The caller is a scoped private owner. Only numbers/coverage, not raw
  // bank actors, individual records or identity values, leave this reader.
  return hold('independent-approved-budget-policy-unavailable',{period:obs.period,ledgerVerified:true,
   observed:Object.freeze({payerDeposit:obs.payerDeposit,closedPayroll:obs.payroll,nonFleetDebits:obs.observedNonFleetDebit,
    fleetDebits:obs.observedFleetDebit,debitReceipts:obs.debitReceipts,typedWorldCoverageComplete:obs.coverageComplete,
    historicalTravel:obs.observedTravel}),approved:false,externalCoverageVerified:false,futureExpensesVerified:false});
 }catch{return hold('budget-evidence-unavailable')}
}
const existingSQL=`SELECT a.approval,a.until_ms,a.terms FROM world63_family_market_v1 a
 WHERE a.epoch_id=? AND a.epoch_at=? AND a.manifest_id=? AND a.household_id=? AND a.ordinal=? AND a.cid=? AND a.generation=?
 AND a.source_kind='player' AND a.issued_version=? AND a.issued_ms=? AND a.until_ms>?
 AND json_type(a.terms,'$.finance') IS NULL
 AND NOT EXISTS(SELECT 1 FROM world63_family_market_cancel_v1 c WHERE c.approval=a.approval)
 AND NOT EXISTS(SELECT 1 FROM world63_family_stock_sales_v1 s WHERE s.approval=a.approval)
 AND (? IS NULL OR a.approval=?) ORDER BY a.seq DESC LIMIT 2`;
const existingArgs=(q,approval)=>[q.epochId,q.epochAt,q.manifestId,q.householdId,q.ordinal,q.cid,q.generation,q.worldVersion,q.worldMs,q.worldMs,approval,approval];
// Only a previous, exact-current, still-unspent original *cash* approval
// is a usable persisted operating-terms receipt. This adapter can review or
// replay the same immutable approval; it can never bootstrap a new one.
// Old approved fuel estimates are not described as metered consumption.
export function createExistingCashOperatingOfferReader(authority){
 if(authority!==formalFamilyOperatingReadAuthority)return null;
 return async (env,q,requestReceipt)=>{
  try{
   const period=closedElapsedPeriod(q);if(!period||requestReceipt!==undefined&&requestReceipt!==null&&!ref(requestReceipt))return null;
   const ctx=await context(env,q);if(!ctx)return null;
   const {db,m,map,fam}=ctx,filter=requestReceipt??null,params=existingArgs(q,filter);
   const candidates=(await rows(db,existingSQL,...params)).results;
   if(!Array.isArray(candidates)||candidates.length!==1)return null;
   const [row]=candidates,t=parse(row.terms);
   if(!ref(row.approval)||!t||t.finance!==undefined||t.driverOrdinal!==m.ordinal||
    JSON.stringify(t.members)!==JSON.stringify(fam.members.map(memberRef))||
    t.from!==period.from||t.closedAt!==period.closedAt||!nat(t.city)||t.city>=63||!privatePassenger(t.model)||
    t.listing!==undefined&&!nat(t.listing)||!ref(t.stockRef)||!ref(t.operatingEstimateRef)||
    typeof t.bayKey!=='string'||!t.bayKey.startsWith('street:')||
    ![t.monthlyFuel,t.serviceVisitsPerYear,t.maxPrice,row.until_ms].every(nat)||!positive(t.maxPrice)||
    row.until_ms>period.closedAt+31*86400000)return null;
   const licence=await readFamilyLicence(db,q,m),parking=await readUsableFamilyParking(db,{...q,map,city:t.city},t.bayKey,t.model);
   if(!licence||!parking)return null;
   const stock=await readFormalDealerStock(env,q,{approval:row.approval,city:t.city,model:t.model,listing:t.listing});
   if(!stock?.stockVerified||stock.stockRef!==t.stockRef||stock.price>t.maxPrice||!await unchanged(ctx,q))return null;
   const final=(await rows(db,existingSQL,...params)).results,again=await readFamilyLicence(db,q,m),parkAgain=await readUsableFamilyParking(db,{...q,map,city:t.city},t.bayKey,t.model);
   if(JSON.stringify(final)!==JSON.stringify(candidates)||again?.evidence!==licence.evidence||parkAgain?.ref!==parking.ref||!await currentWorldHead(db,q))return null;
   return Object.freeze({...q,verified:true,receipt:row.approval,approval:row.approval,operatingCostsVerified:true,
    existingApprovalOnly:true,source:'original-unspent-cash-market-approved-terms',actualFuelConsumptionVerified:false,
    city:t.city,model:t.model,listing:t.listing,bayKey:t.bayKey,driverOrdinal:t.driverOrdinal,
    monthlyFuel:t.monthlyFuel,serviceVisitsPerYear:t.serviceVisitsPerYear,maxPrice:t.maxPrice,until:row.until_ms,
    operatingEstimateRef:t.operatingEstimateRef,payment:'cash'});
  }catch{return null}
 };
}
