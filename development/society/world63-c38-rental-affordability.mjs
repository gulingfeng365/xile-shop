// Rental supply planning from the already verified C38 income aggregate.
// Nothing here describes actual household balances, tenure, contract, or rent
// collection. Optional renter shares and rent price are explicit scenarios.
import {pickIncomeProjection,TARGET,GROUPS} from './world63-c38-income-distribution.mjs';
export const rentalAffordabilityModelAuthority=Symbol('C38 rental planning read only');
const N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const breakpoints=[0,.6,.8,1.2,1.6,2.5,Infinity];
const fail=reason=>({ok:false,reason,writes:0,actualTenure:null,authorizesRent:false,authorizesOwnership:false,authorizesPay:false});
export function modeledRentRange(group,size){if(!N(group,0,5)||!N(size,1,4))return null;const lo=TARGET.median*breakpoints[group],hi=TARGET.median*breakpoints[group+1],minScale=1+.3*(size-1),maxScale=1+.5*(size-1);return {group,householdSize:size,minimum:Math.floor(lo*minScale*.3),maximum:Number.isFinite(hi)?Math.floor(hi*maxScale*.3):null,currency:'联邦币',period:'game-month',source:'group-threshold-and-equivalence-scale-bound',upperMayBeConservative:true,actualQuote:null}}
function affordabilityBounds(row,group,price){
 const H=row.households,S=row.singleHouseholds,M=row.multiHouseholds,B=row.rentBudgetTotal;
 if(![H,S,M,B].every(x=>N(x))||S+M!==H||!N(price,1))return null;
 const one=modeledRentRange(group,1),two=modeledRentRange(group,2),four=modeledRentRange(group,4);
 const kinds=[{count:S,min:one.minimum,max:one.maximum??B},{count:M,min:two.minimum,max:four.maximum??B}].filter(x=>x.count>0);
 let minimumTotal=0,maximumTotal=0,guaranteed=0,baseMax=0,more=[],costs=[];
 for(const x of kinds){if(x.max<x.min)return null;minimumTotal+=x.count*x.min;maximumTotal+=x.count*x.max;
  if(x.min>=price){guaranteed+=x.count;baseMax+=x.count*x.max}
  else if(x.max<price)baseMax+=x.count*x.max;
  else{baseMax+=x.count*(price-1);more.push({count:x.count,increment:x.max-price+1});costs.push({count:x.count,cost:price-x.min})}
 }
 if(B<minimumTotal||B>maximumTotal)return null;
 let extra=Math.max(0,B-baseMax),lower=guaranteed;for(const x of more.sort((a,b)=>b.increment-a.increment)){const n=Math.min(x.count,Math.ceil(extra/x.increment));lower+=n;extra=Math.max(0,extra-n*x.increment)}
 let slack=B-minimumTotal,upper=guaranteed;for(const x of costs.sort((a,b)=>a.cost-b.cost)){const n=Math.min(x.count,Math.floor(slack/x.cost));upper+=n;slack-=n*x.cost}
 if(extra>0||lower>upper||upper>H)return null;
 return {minimumHouseholds:lower,maximumHouseholds:upper,exact:lower===upper,price,source:'distribution-free-bounds-from-group-rent-budget-sum-and-household-size-ranges'}
}
export function projectRentalAffordability({projection,query={},scenario=null}={},authority){
 if(authority!==rentalAffordabilityModelAuthority)return fail('authority');const v=pickIncomeProjection(projection,query);if(!v)return fail('unverified-income-projection');
 if(scenario!==null&&(!N(scenario.monthlyRent,1,1000000)||!Array.isArray(scenario.renterShareBps)||scenario.renterShareBps.length!==6||scenario.renterShareBps.some(x=>!N(x,0,10000))))return fail('invalid-scenario');
 const groups=[];let demand=0,affMin=0,affMax=0,renterAffMin=0,renterAffMax=0,carry=0;
 for(let i=0;i<6;i++){const x=v.groups[i];if(!x||![x.households,x.singleHouseholds,x.multiHouseholds,x.rentBudgetTotal].every(q=>N(q))||x.singleHouseholds+x.multiHouseholds!==x.households)return fail('income-group-counts');const ranges=Array.from({length:4},(_,j)=>modeledRentRange(i,j+1));let test=null;
  if(scenario){const b=affordabilityBounds(x,i,scenario.monthlyRent);if(!b)return fail('inconsistent-model-budget');const p=x.households*scenario.renterShareBps[i]+carry,n=Math.floor(p/10000);carry=p%10000;if(n>x.households)return fail('renter-scenario-overflow');const min=Math.max(0,n-(x.households-b.minimumHouseholds)),max=Math.min(n,b.maximumHouseholds);demand+=n;affMin+=b.minimumHouseholds;affMax+=b.maximumHouseholds;renterAffMin+=min;renterAffMax+=max;test={modeledRenterHouseholds:n,allHouseholdsAffordabilityBounds:b,renterAffordabilityBounds:{minimumHouseholds:min,maximumHouseholds:max},modeledRenterDemandNotActualLease:true}}
  groups.push({group:i,name:GROUPS[i],modelHouseholds:x.households,singleHouseholds:x.singleHouseholds,multiHouseholds:x.multiHouseholds,modelMeanHouseholdRentBudget:x.households?x.rentBudgetTotal/x.households:null,modelRangesByHouseholdSize:ranges,realTenureBreakdown:null,actualRentQuote:null,actualIncome:null,scenario:test});
 }
 return {ok:true,source:'existing-C38-initial-income-aggregate-model',query,modelHouseholds:v.households,modelPopulation:v.people,modelRentBudgetMonthlyMean:v.households?v.rentBudgetTotal/v.households:null,groups,scenario:scenario?{monthlyRent:scenario.monthlyRent,renterShareBps:scenario.renterShareBps.slice(),modeledRenterHouseholds:demand,modeledAllHouseholdAffordabilityBounds:{minimumHouseholds:affMin,maximumHouseholds:affMax},modeledRenterAffordabilityBounds:{minimumHouseholds:renterAffMin,maximumHouseholds:renterAffMax},notACommitment:true}:null,actualTenure:null,actualRentPrice:null,actualRentalSupply:null,publicInitialOccupancyIsNotRentOrOwnership:true,modelDoesNotAuthorizePayment:true,currency:'联邦币',period:'game-month',writes:0,authorizesRent:false,authorizesOwnership:false,authorizesPay:false};
}
