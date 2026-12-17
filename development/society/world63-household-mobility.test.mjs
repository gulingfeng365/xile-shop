import assert from 'node:assert/strict';
import {test} from 'node:test';
import {planHouseholdMobility as plan} from './world63-household-mobility.mjs';

const household={id:'household-F1',basisRef:'settled-month-5',revision:1,cash:90000,
 protectedReserve:10000,settledMonthlyIncome:6200,monthlyEssential:3700,monthlyFleetCost:0};
const need={slot:'shared-shift-east',serviceRef:'observed-trips-8',requiredTrips:20,tripsCoveredByCurrentFleet:0,
 tripsCoveredByAlternatives:10,monthlyAlternativeCost:1200};
const used={quoteRef:'used-quote-4',unitId:'used-car-1',bayRightRef:'bay-lease-1',operatingEstimateRef:'maintenance-cost-book-4',condition:'used',
 stockVerified:true,rightVerified:true,total:28000,monthlyOwnershipCost:700};
const fresh={...used,quoteRef:'new-quote-4',unitId:'new-car-1',condition:'new',total:67422,monthlyOwnershipCost:620};
const decision=(h=household,n=need,offers=[fresh,used])=>plan({household:h,need:n,offers});

test('verified family variation: no purchase, used most economical, new if genuinely preferable, and second distinct need',()=>{
 assert.equal(decision({...household,cash:720}).type,'no-purchase');
 assert.equal(decision({...household,settledMonthlyIncome:3900}).reason,'no-affordable-verified-car-and-bay');
 assert.equal(decision(household,{...need,tripsCoveredByAlternatives:20}).reason,'existing-travel-alternatives');
 assert.equal(decision().condition,'used');
 assert.equal(decision(household,need,[fresh,{...used,monthlyOwnershipCost:4700}]).condition,'new');
 assert.equal(decision(household,{...need,tripsCoveredByCurrentFleet:20}).reason,'existing-fleet-covers-need');
 const second=decision({...household,revision:2,cash:70000,monthlyFleetCost:700},
  {...need,slot:'evening-return',tripsCoveredByCurrentFleet:9});
 assert.equal(second.type,'purchase-candidate');
 assert.equal(second.householdRevision,2);
 assert.equal(second.necessitySlot,'evening-return');
});
test('missing authoritative membership, costs, alternatives, dealership or private bay proofs refuses purchase',()=>{
 assert.equal(decision({...household,basisRef:''}).reason,'unverified-household-ledger');
 assert.equal(decision({...household,monthlyEssential:null}).reason,'unverified-household-ledger');
 assert.equal(decision(household,{...need,serviceRef:''}).reason,'unverified-travel-demand');
 assert.equal(decision(household,need,[{...used,stockVerified:false},{...fresh,rightVerified:false}]).type,'no-purchase');
 assert.deepEqual(decision({...household,name:'unrelated',gender:'not-decision-input',city:'another-place'}),decision());
});
