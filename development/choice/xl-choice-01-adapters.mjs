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
