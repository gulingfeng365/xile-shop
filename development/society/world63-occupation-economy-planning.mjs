// Bounded staffing proposals, not authority to create jobs, spend, or lay
// people off. Actual units still approve appointments. Inputs are explicit
// sources from the service/fiscal or trading ledger, not model populations.
const whole=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const ratioCeil=(a,b)=>Math.floor(a/b)+Number(a%b!==0);
export const staffingInputScope='world63-staffing-observation-v1';
const proposal=(reason,values={})=>({scope:staffingInputScope,proposalOnly:true,formalChange:false,
 hire:0,reviewReductions:0,reason,...values});

export function proposeOccupationStaffing({employer,finance,service,market}={}){
 const {capacity,staff,wagePerShift,open,hiring,kind,window}=employer??{};
 if(!whole(capacity)||!whole(staff,0,capacity)||!whole(wagePerShift,1)||
    !whole(window)||!['public','enterprise'].includes(kind)||typeof hiring!=='boolean'||typeof open!=='boolean')
  return proposal('missing-unit-or-pay-scale');
 if(finance?.scope!==staffingInputScope||finance.window!==window||finance.currency!=='联邦币'||
    finance.kind!==(kind==='public'?'earmarked-wage-appropriation':'available-operating-payroll')||
    finance.verified!==true||!whole(finance.availableForWages)||!whole(finance.nextShiftCommitments)||
    kind==='public'&&finance.unitApproved!==true)
  return proposal(kind==='public'?'missing-unit-payroll-appropriation':'missing-confirmed-firm-budget');
 // Commitments are for open wages/costs from previous periods. This is what
 // the named unit may spend on new work, not the national treasury.
 const funded=Math.min(capacity,Math.max(0,Math.floor(
  (finance.availableForWages-finance.nextShiftCommitments)/wagePerShift)));
 if(!open)return proposal('unit-closed',{funded,desiredByDemand:0,reviewReductions:staff});
 if(kind==='public'){
  const s=service;
  if(s?.scope!==staffingInputScope||s.window!==window||s.verified!==true||
     !whole(s.catchmentPopulation)||!whole(s.served)||!whole(s.waiting)||!whole(s.served+s.waiting)||
     !whole(s.residentsPerPost,1)||!whole(s.casesPerPost,1)||!whole(s.minimumStaff,0,capacity))
   return proposal('missing-confirmed-service-demand',{funded});
  const desiredByDemand=Math.min(capacity,Math.max(s.minimumStaff,ratioCeil(s.catchmentPopulation,s.residentsPerPost),
   ratioCeil(s.served+s.waiting,s.casesPerPost)));
  const proposedStaff=Math.min(funded,desiredByDemand);
  return proposal(funded<desiredByDemand?'public-budget-shortfall':'public-service-demand',{
   funded,desiredByDemand,proposedStaff,unfundedPublicPosts:Math.max(0,desiredByDemand-funded),
   hire:hiring?Math.max(0,proposedStaff-staff):0,reviewReductions:Math.max(0,staff-proposedStaff)});
 }
 const m=market;
 if(m?.scope!==staffingInputScope||m.window!==window||m.verified!==true||m.completeRecordedWindow!==true||
    ![m.revenue,m.wages,m.otherCosts,m.unitsSold,m.unfulfilledDemand,m.unitsPerPost,m.unitPrice,m.priceReference].every(n=>whole(n))||
    !whole(m.wages+m.otherCosts)||!whole(m.unitsSold+m.unfulfilledDemand)||m.unitsPerPost===0||m.priceReference===0)
  return proposal('missing-confirmed-market-period',{funded});
 const netProfit=m.revenue-(m.wages+m.otherCosts);
 const desiredByDemand=Math.min(capacity,ratioCeil(m.unitsSold+m.unfulfilledDemand,m.unitsPerPost));
 // Revenue/wages/costs are realized accounting, not forecasts. A
 // loss-making firm may replan, but a projected demand rise cannot by itself
 // trigger new hiring during that loss window.
 const profitableCap=netProfit<0?staff:capacity;
 const proposedStaff=Math.min(funded,desiredByDemand,profitableCap);
 return proposal(netProfit<0?'operating-loss-review':funded<desiredByDemand?'private-payroll-shortfall':'realized-market-demand',{
  funded,desiredByDemand,proposedStaff,netProfit,unitPrice:m.unitPrice,priceReference:m.priceReference,
  hire:hiring?Math.max(0,proposedStaff-staff):0,reviewReductions:Math.max(0,staff-proposedStaff)});
}
