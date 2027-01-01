// Independent formal budget/travel evidence owner. Reads only actual books.
// Policy and future transport coverage are separate authorities, not
// extrapolated from historical journeys or C38 wealth projections.
import {readFamily} from './world63-family-mobility-roster.mjs';
import {readFamilyWagePeriod} from './world63-family-mobility-income.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readFamilyLicence} from './world63-family-mobility-rights.mjs';
import {familyMarketOffice} from './world63-family-mobility-market.mjs';
import {closedElapsedPeriod,readMemberAccount,readSettledOutgoings,readAttendanceEvidence,readTransitEvidence,currentWorldHead,reconcileApprovedBudget} from './world63-family-mobility-decision-core.mjs';
const exact=(p,q)=>p?.verified===true&&Object.keys(q).every(k=>p[k]===q[k]);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const ref=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(s);
const add=(a,b)=>nat(a+b)?a+b:null;
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
const hold=reason=>({ready:false,reason});
export async function readFormalHouseholdDecisionEvidence(env,scope){
 const db=env?.XILE_DB,period=closedElapsedPeriod(scope);
 if(!db||!period)return hold('closed-elapsed-period-unavailable');
 const family=await readFamily(db,scope),payer=family?.members.find(m=>m.ordinal===scope.ordinal);
 if(!payer||payer.cid!==scope.cid||payer.generation!==scope.generation||payer.revision!==scope.memberRevision||
  payer.stateHash!==scope.stateHash||payer.sourceKind!==scope.sourceKind||payer.lifeState!=='active'||payer.age<18)return hold('identity-unavailable');
 const map=await readFormalSceneTopology(env,scope,formalMotionContextAuthority);
 if(!map||map.topologyHash!==scope.topologyHash)return hold('topology-unavailable');
 let wages;
 try{wages=await readFamilyWagePeriod(db,family,period)}catch{return hold('payroll-period-unavailable')}
 let payroll=0,observedNonFleetDebit=0,observedFleetDebit=0,debitReceipts=0,coverageComplete=true,completedShifts=0,onDuty=0,completedMetro=0,completedRail=0,unmatched=0;
 for(const r of wages.receipts){payroll=add(payroll,r.amount);if(payroll===null)return hold('payroll-overflow')}
 let payerAccount=null;
 for(const m of family.members){
  const account=await readMemberAccount(db,scope,m);
  if(m.ordinal===scope.ordinal)payerAccount=account;
  if(!account){
   if(!wages.dependants?.some(d=>d.ordinal===m.ordinal))return hold('member-account-unavailable');
   // A verified non-earner proves no earnings, not zero expenditure.
   coverageComplete=false;
  }else{
   const out=await readSettledOutgoings(db,scope,m,account,period);
   if(!out)return hold('expense-ledger-unavailable');
   observedNonFleetDebit=add(observedNonFleetDebit,out.observedNonFleetDebit);
   observedFleetDebit=add(observedFleetDebit,out.observedFleetDebit);
   debitReceipts+=out.debitReceipts;
   if(observedNonFleetDebit===null||observedFleetDebit===null)return hold('expense-overflow');
   if(out.coverage!=='typed-world-ledger')coverageComplete=false;
  }
  const a=await readAttendanceEvidence(db,scope,m,period),t=await readTransitEvidence(db,scope,m,account,period);
  if(!a||!t)return hold('travel-ledger-unavailable');
  completedShifts+=a.completedShifts;onDuty+=a.onDuty;completedMetro+=t.completedMetro;completedRail+=t.completedRail;unmatched+=t.unmatched;
 }
 if(!payerAccount||payerAccount.frozen!==0||!await currentWorldHead(db,scope))return hold('payer-account-unavailable');
 return {ready:true,period,payerDeposit:payerAccount.deposit,payroll,observedNonFleetDebit,observedFleetDebit,debitReceipts,
  coverageComplete,observedTravel:{completedShifts,onDuty,completedMetro,completedRail,unmatched,observedOnly:true},
  payerUid:payer.sourceKind==='player'?payer.sourceKey:null,members:family.members.map(m=>[m.ordinal,m.cid,m.generation,m.revision,m.stateHash])};
}
// These owner capabilities must come from actual approved budget and future
// route services. The provider itself performs current ledger reconciliation,
// derives the numerical spending limit and refuses overpriced or uncovered
// obligations. It does not issue a loan, consent or guarantee a sale.
export function createFormalMobilityDecisionProvider({readBudgetPolicy,readTravelCoverage,readOperatingOffer},office){
 if(office!==familyMarketOffice||![readBudgetPolicy,readTravelCoverage,readOperatingOffer].every(f=>typeof f==='function'))return null;
 return async(env,scope,requestReceipt)=>{
  const evidence=await readFormalHouseholdDecisionEvidence(env,scope);
  if(!evidence.ready)return null;
  const [policy,travel,offer]=await Promise.all([readBudgetPolicy(env,scope,requestReceipt),readTravelCoverage(env,scope,requestReceipt),readOperatingOffer(env,scope,requestReceipt)]);
  if(![policy,travel,offer].every(p=>exact(p,scope)&&ref(p.receipt))||!ref(offer.approval)||
   policy.approved!==true||policy.coverageComplete!==true||travel.futureScheduleVerified!==true||
   travel.alternativeCoverageVerified!==true||offer.operatingCostsVerified!==true||
   ![policy.cashLimit,policy.protectedReserve,policy.monthlyEssential,policy.monthlyFleetCost,
    travel.requiredTrips,travel.tripsCoveredByCurrentFleet,travel.tripsCoveredByAlternatives,travel.monthlyAlternativeCost,
    offer.city,offer.model,offer.driverOrdinal,offer.monthlyFuel,offer.serviceVisitsPerYear,offer.maxPrice].every(nat)||
   !ref(travel.slot)||!ref(travel.serviceRef)||!ref(offer.operatingEstimateRef)||!ref(offer.receipt)||
   !travel.requiredTrips||travel.tripsCoveredByCurrentFleet>=travel.requiredTrips||
   travel.tripsCoveredByCurrentFleet+travel.tripsCoveredByAlternatives>travel.requiredTrips||
   !nat(offer.until)||offer.until<=scope.worldMs||offer.until>evidence.period.closedAt+31*86400000)return null;
  // Policy coverage includes actual outgoings outside the game-time ledger
  // and future recurring obligations. Never turn missing channels into zero.
  const reconciled=reconcileApprovedBudget(evidence,policy,scope);
  if(!reconciled||offer.maxPrice<=0)return null;
  const {monthlyEssential,monthlyFleetCost,protectedReserve,cashLimit}=reconciled;
  const family=await readFamily(env.XILE_DB,scope);
  if(!family||JSON.stringify(family.members.map(m=>[m.ordinal,m.cid,m.generation,m.revision,m.stateHash]))!==JSON.stringify(evidence.members))return null;
  const driver=family.members.find(m=>m.ordinal===offer.driverOrdinal);
  if(!driver||!await readFamilyLicence(env.XILE_DB,scope,driver)||!await currentWorldHead(env.XILE_DB,scope))return null;
  const basisRef='family-budget-'+await digest([scope,evidence.period,evidence.members,policy.receipt,evidence.payerDeposit,evidence.payroll,monthlyEssential,monthlyFleetCost,protectedReserve,cashLimit]);
  const budget={basisRef,revision:scope.worldVersion,cashLimit,protectedReserve,monthlyEssential,monthlyFleetCost};
  const need={slot:travel.slot,serviceRef:travel.serviceRef,requiredTrips:travel.requiredTrips,tripsCoveredByCurrentFleet:travel.tripsCoveredByCurrentFleet,
   tripsCoveredByAlternatives:travel.tripsCoveredByAlternatives,monthlyAlternativeCost:travel.monthlyAlternativeCost};
  const common={...scope,verified:true,offerApproved:true,completePeriod:true,budgetApproved:true,travelVerified:true,modelOnly:false,
   receipt:offer.approval,sourceReceipt:offer.receipt,approval:offer.approval,driverOrdinal:offer.driverOrdinal,
   from:evidence.period.from,closedAt:evidence.period.closedAt,until:offer.until,budget,need,
   maxPrice:Math.min(offer.maxPrice,cashLimit-protectedReserve),city:offer.city,model:offer.model,listing:offer.listing,
   bayKey:offer.bayKey,monthlyFuel:offer.monthlyFuel,serviceVisitsPerYear:offer.serviceVisitsPerYear,operatingEstimateRef:offer.operatingEstimateRef};
  if(scope.sourceKind==='player'){
   if(offer.driverOrdinal!==scope.ordinal||!evidence.payerUid||offer.payment!=='cash')return null;
   return {...common,uid:evidence.payerUid,payment:'cash',consent:false,personalConfirmation:false};
  }
  if(scope.sourceKind!=='generated-npc'||policy.automaticPurchaseApproved!==true||offer.approval!==requestReceipt||!family.members.every(m=>m.sourceKind==='generated-npc'))return null;
  return {...common,automaticPurchaseApproved:true,offers:[{city:offer.city,model:offer.model,listing:offer.listing,bayKey:offer.bayKey,
   monthlyFuel:offer.monthlyFuel,serviceVisitsPerYear:offer.serviceVisitsPerYear,operatingEstimateRef:offer.operatingEstimateRef}]};
 };
}
