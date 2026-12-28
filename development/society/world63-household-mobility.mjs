const key=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(v);
const money=v=>Number.isSafeInteger(v)&&v>=0;
const hold=reason=>({type:'no-purchase',reason});

// Server-side decision input from authoritative households, completed ledger
// postings, travel service, dealer and private bay providers, never crowd traits.
// The policy produces a quote selection, not permission, title or a cash debit.
export function planHouseholdMobility({household,need,offers}={}){
 if(!key(household?.id)||!key(household.basisRef)||!money(household.revision)||
    ![household.cash,household.protectedReserve,household.settledMonthlyIncome,
      household.monthlyEssential,household.monthlyFleetCost].every(money))
  return hold('unverified-household-ledger');
 if(!key(need?.slot)||!key(need.serviceRef)||!money(need.requiredTrips)||
    !money(need.tripsCoveredByCurrentFleet)||!money(need.tripsCoveredByAlternatives)||
    !money(need.monthlyAlternativeCost))
  return hold('unverified-travel-demand');
 if(!need.requiredTrips||need.tripsCoveredByCurrentFleet>=need.requiredTrips)
  return hold('existing-fleet-covers-need');
 if(household.cash<household.protectedReserve)return hold('cash-reserve-insufficient');
 const spendable=household.cash-household.protectedReserve;
 const monthlyRoom=household.settledMonthlyIncome-household.monthlyEssential-household.monthlyFleetCost;
 if(monthlyRoom<=0)return hold('no-sustainable-running-budget');
 if(!Array.isArray(offers))return hold('no-verified-market');
 const viable=offers.filter(q=>key(q?.quoteRef)&&key(q.unitId)&&key(q.bayRightRef)&&key(q.operatingEstimateRef)&&
   ['used','new'].includes(q.condition)&&q.stockVerified===true&&q.rightVerified===true&&
   money(q.total)&&q.total>0&&money(q.monthlyOwnershipCost)&&
   q.total<=spendable&&q.monthlyOwnershipCost<=monthlyRoom);
 if(!viable.length)return hold('no-affordable-verified-car-and-bay');
 // Where existing transit fully covers the obligation, keep it unless the
 // vehicle's 12-month cost is lower; avoid fake savings via omitted costs.
 const alternativesCover=need.tripsCoveredByAlternatives>=need.requiredTrips-need.tripsCoveredByCurrentFleet;
 const cost=q=>BigInt(q.total)+12n*BigInt(q.monthlyOwnershipCost);
 const rational=viable.filter(q=>!alternativesCover||cost(q)<12n*BigInt(need.monthlyAlternativeCost));
 if(!rational.length)return hold('existing-travel-alternatives');
 rational.sort((a,b)=>cost(a)<cost(b)?-1:cost(a)>cost(b)?1:
  a.unitId<b.unitId?-1:a.unitId>b.unitId?1:0);
 const q=rational[0];
 return {type:'purchase-candidate',householdId:household.id,householdRevision:household.revision,
  basisRef:household.basisRef,necessitySlot:need.slot,quoteRef:q.quoteRef,vehicleId:q.unitId,
  condition:q.condition,upfront:q.total,monthlyCost:q.monthlyOwnershipCost};
}
