// Server-only read-only planner. Consumes verified owner snapshots; never calls settleHome,
// cannot issue a lease/payment or mutate the world. An independent writer must revalidate
// every guard and original transaction in the same atomic commit.
import {homeMarketView,homeTerm} from './home-market.mjs';
import catalogue from './housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {apartment} from '../../site/city2d-atlas.js';
import {rentalHouseholdFit,urbanRentalAuthority} from './world63-urban-rental-stock.mjs';
export const autonomousNpcRentPlanningAuthority=Symbol('server-owned autonomous NPC rent proposal');
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(a,b)=>a?.epochId===b.epochId&&a?.epochAt===b.epochAt&&a?.worldVersion===b.worldVersion&&a?.tick===b.tick;
const validScope=s=>typeof s?.epochId==='string'&&s.epochId.length>0&&safe(s.epochAt)&&safe(s.worldVersion)&&safe(s.tick);
const blocked=(reason,extra={})=>({status:'blocked',reason,maySignLease:false,mayPay:false,mayMove:false,writes:0,...extra});
export function planAutonomousNpcRent({scope,state,actor,household,income,unit,rights,account}={},authority){
 if(authority!==autonomousNpcRentPlanningAuthority)return null;
 if(!validScope(scope)||state?.tick!==scope.tick||!state?.people||!state?.firms)return blocked('world-snapshot-unverified');
 if(!actor||actor.authorityVerified!==true||!exact(actor,scope)||actor.kind!=='autonomous-synthetic-npc'||actor.approvalScope!=='isolated-rental-planning'||typeof actor.cid!=='string'||!actor.cid||!safe(actor.generation)||actor.generation<1)return blocked('actor-not-authorized');
 if(!household||household.authorityVerified!==true||!exact(household,scope)||household.actorCid!==actor.cid||household.actorGeneration!==actor.generation||typeof household.householdId!=='string'||!household.householdId||household.membersVerified!==true||!safe(household.memberCount)||household.memberCount<1)return blocked('household-unverified');
 if(!account||account.authorityVerified!==true||!exact(account,scope)||account.cid!==actor.cid||account.generation!==actor.generation||account.currency!=='联邦币'||account.nativeMarketAccount!==true||typeof account.personKey!=='string'||!Object.hasOwn(state.people,account.personKey)||!safe(account.availableBalance))return blocked('formal-economy-account-missing');
 const person=state.people[account.personKey];
 if(person.homeTitle||person.lease?.until>scope.tick)return blocked('preserve-existing-native-right');
 if(!rights||rights.authorityVerified!==true||!exact(rights,scope)||rights.actorCid!==actor.cid||rights.actorGeneration!==actor.generation||rights.currentHousingRight!=='none'||rights.existingPopResidents!==0||rights.existingNativeRights!==0||rights.formalPublicOccupancy!==0||rights.conflictingRecords!==0)return blocked('rights-unverified-or-occupied');
 if(!unit||unit.authorityVerified!==true||!exact(unit,scope)||!safe(unit.nativeMarketUnit)||unit.nativeMarketUnit>=1890||unit.nativeMarketListingExact!==true||!safe(unit.verifiedBeds)||unit.independentlyRegistered!==true||unit.currentGeometryVerified!==true||typeof unit.homeId!=='string'||typeof unit.floorKey!=='string'||rights.homeId!==unit.homeId||rights.floorKey!==unit.floorKey)return blocked('unit-unverified');
 const house=apartment(unit.nativeMarketUnit),listed=catalogue.cities[Math.floor(unit.nativeMarketUnit/30)]?.listings.find(x=>x[0]===unit.nativeMarketUnit);
 if(!house?.id||!listed||house.id!=='road-'+listed[1]||unit.door!==house.id||unit.homeId!==house.id+'#'+listed[2]+'01'||unit.floorKey!==house.id+':'+listed[2])return blocked('market-address-mismatch');
 if(household.memberCount>unit.verifiedBeds)return blocked('insufficient-verified-beds');
 let offers;try{offers=homeMarketView(state,account.personKey)}catch{return blocked('market-conflict')}
 const quote=offers.quotes.find(x=>x[0]===unit.nativeMarketUnit);
 if(!quote||offers.term!==homeTerm||!safe(quote[1])||quote[1]===0||!safe(offers.revision))return blocked('no-current-original-market-offer');
 if(!income||income.authorityVerified!==true||!exact(income,scope)||income.householdId!==household.householdId||income.actorCid!==actor.cid||income.source!=='settled-household-net-income'||income.completePeriod!==true||income.periodShifts!==homeTerm||income.currency!=='联邦币'||!safe(income.amount))return blocked('settled-income-unverified');
 const fit=rentalHouseholdFit({householdSize:household.memberCount,verifiedBeds:{authorityVerified:true,count:unit.verifiedBeds},verifiedIncome:income,verifiedQuote:{authorityVerified:true,currency:'联邦币',amount:quote[1],periodShifts:homeTerm}},urbanRentalAuthority);
 if(!fit?.affordableAt30Percent)return blocked('rent-exceeds-planning-affordability',{planningRatioLimit:0.3});
 if(account.availableBalance<quote[1])return blocked('insufficient-verified-available-balance');
 return {status:'eligible-for-original-writer-review',epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,tick:scope.tick,actorCid:actor.cid,generation:actor.generation,householdId:household.householdId,homeId:unit.homeId,floorKey:unit.floorKey,bedCapacity:unit.verifiedBeds,householdSize:household.memberCount,quoteSource:'homeMarketView',quotedRent:quote[1],periodShifts:homeTerm,currency:'联邦币',verifiedSettledIncome:income.amount,availableBalance:account.availableBalance,originalCommandProposal:{type:'homeMarket',op:'rent',unit:unit.nativeMarketUnit,revision:offers.revision,price:quote[1]},maySignLease:false,mayPay:false,mayMove:false,writes:0,atomicWriterRevalidationRequired:true};
}
