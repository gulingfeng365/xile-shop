import {firmFoodOffer,enterpriseFoodOffer,planHouseholdShopping} from '../commerce/household-shopping.mjs';
// Reuse exact door/stock/price checks. Current planner supports one meal at
// counter, not delivery. Never invent delivery fees or unrestricted inventory.
export function readMealChoice({scope,city,originId,doorId,lot,firms,enterprises,kind,route,hours,version,expiresAt,budget,sku}){
 const offer=kind==='firm'?firmFoodOffer(lot,doorId,firms):kind==='enterprise'?enterpriseFoodOffer(doorId,enterprises):null;
 if(!offer||offer.sku!==sku)return null;
 const plan=planHouseholdShopping({city,worldVersion:scope.worldVersion,worldMs:scope.worldMs,originId,budget,
  needs:[{sku,category:'food',quantity:1,essential:true}],
  stores:[{doorId,city,worldVersion:scope.worldVersion,open:true,quotes:[offer],route,hours}]});
 return {id:doorId,version,source:'original-meal-counter',label:offer.name,scope,updatedAt:scope.worldMs,expiresAt,
  availability:plan.status==='proposed'?'available':offer.stock===0?'unavailable':'unknown',
  reason:plan.status,metrics:{totalCost:offer.price,metres:plan.status==='proposed'?plan.metres:null}};
}
// Original formal job opportunity explicitly says the hiring flag is NOT vacancy;
// even a verified posted shift has no independent qualification/budget proof.
export function readJobChoice({scope,view,version,expiresAt}){
 if(view?.ok!==true||view.scope!=='formal-game-job-opportunity-v1'||view.worldVersion!==scope.worldVersion||view.writes!==0||view.authorizesEmployment!==false)return null;
 return {id:view.firmKey+':'+view.roleIndex,version,source:'formal-job-opportunity-v1',label:view.roleTitle,scope,
  updatedAt:scope.worldMs,expiresAt,availability:view.advertisedRecruitment===false||view.existingHumanRoleOccupied===true||view.budgetCanCoverQuote===false?'unavailable':'unknown',
  reason:'independent-vacancy-and-qualification-required',metrics:{wage:view.wageQuote}};
}
// Signed programme reader output is a lawful listing, not applicant eligibility,
// available bed allocation or a written lease. An independently reviewed
// applicant is still only a proposal; no public-rental writer is mounted.
export function readPublicRentalChoice({scope,listing,applicantReview,periodShifts,version,expiresAt}){
 if(!Number.isSafeInteger(periodShifts)||periodShifts<1||listing?.status!=='read-only-offers'||listing.writes!==0||listing.authorizesLease!==false||listing.notReservations!==true||
    !Array.isArray(listing.offers))return [];
 return listing.offers.filter(o=>o.authorityVerified===true&&o.epochId===scope.epochId&&o.worldVersion===scope.worldVersion&&
   o.district===scope.regionId&&o.kind==='public-authorized-lease'&&o.authorizesWrite===false&&o.currentVerifiedGeometry===true&&
   o.legalLayoutVerified===true&&o.quote?.currency==='联邦币'&&o.quote.priceVerified===true&&o.quote.periodShifts===periodShifts&&o.quote.offerId===o.offerId&&
   o.quote.homeId===o.homeId&&o.consent?.offerOpen===true&&o.consent.allowLease===true&&o.rights?.noCompetingClaim===true)
   .map(o=>({id:o.offerId,version,source:'public-rental-program-read',label:o.homeId+' · '+periodShifts+'班',scope,updatedAt:scope.worldMs,expiresAt,
   availability:'unknown',reason:applicantReview?.status==='public-rental-owner-review-only'&&applicantReview.payload?.offerId===o.offerId?
      'review-only-writer-not-connected':'independent-applicant-review-required',metrics:{totalCost:o.quote.amount}}));
}
// Original planLastMile object certifies static ground route only. Dynamic
// observer and legitimate journey ownership are independent; no route arrival
// or fare inferred. Use actual path length (24 world units/m), no fake ETA.
export function readLastMileChoice({scope,plan,version,expiresAt}){
 const s=plan?.state;
 if(plan?.ok!==true||s?.scope!=='isolated-occupation-approach-v1'||s.epochId!==scope.epochId||s.worldVersion!==scope.worldVersion||
    s.worldMs!==scope.worldMs||!Array.isArray(s.pts)||!Array.isArray(s.len)||!s.len.length||s.len.length!==s.pts.length||s.len[0]!==0||
    !s.pts.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!s.len.every((v,i)=>Number.isFinite(v)&&v>=0&&(!i||v>=s.len[i-1]))||
    !s.len.slice(1).every((v,i)=>Math.abs(v-s.len[i]-Math.hypot(s.pts[i+1][0]-s.pts[i][0],s.pts[i+1][1]-s.pts[i][1]))<1e-6))return null;
 return {id:s.journeyId,version,source:'occupation-last-mile-plan',label:'步行至工作地点入口',scope,updatedAt:scope.worldMs,expiresAt,
  availability:'unknown',reason:'static-approach-only-dynamic-coverage-required',metrics:{walkingMetres:Math.ceil(s.len.at(-1)/24)}};
}
