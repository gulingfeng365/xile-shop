// Server-only adapter for existing family owner offices. An approved budget
// and travel decision must come from its own authority; catalog availability
// is not an affordability or parking approval.
import {readDealerStock,verifyDealerReserve,readPostedDealerSale,readPostedDealerInstalment} from './world63-family-dealer-formal-bridge-core.mjs';
import {quoteCar,secondHand} from '../../site/city2d-fleet.js';
import {registeredOwner} from '../../site/city2d-registered-owner.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {readFamilyLicence,readUsableFamilyParking} from './world63-family-mobility-rights.mjs';
import {readFamilyWagePeriod} from './world63-family-mobility-income.mjs';
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {familyMarketOffice} from './world63-family-mobility-market.mjs';
import {familyDealerOffice} from './world63-family-mobility-credit.mjs';
export {readPostedDealerSale,readPostedDealerInstalment};
const helpers=Object.freeze({quoteCar,secondHand,registeredOwner,chooseRegisteredDepotBay,vehicleInstanceId,legalRegisteredPark,privatePassenger});
const exact=(proof,scope)=>proof?.verified===true&&Object.keys(scope).every(k=>proof[k]===scope[k]);
const ref=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(s);
const int=n=>Number.isSafeInteger(n)&&n>=0;
const scopeKeys=['epochId','epochAt','manifestId','worldVersion','worldMs','householdId','topologyHash','ordinal','cid','generation','sourceKind','memberRevision','stateHash'];
async function actualContext(env,scope){
 if(!env?.XILE_DB||!scope||scopeKeys.some(k=>scope[k]==null))return null;
 const topology=await readFormalSceneTopology(env,scope,formalMotionContextAuthority);
 if(!topology?.map||topology.topologyHash!==scope.topologyHash)return null;
 const family=await readFamily(env.XILE_DB,scope),m=family?.members.find(x=>x.ordinal===scope.ordinal);
 if(!m||m.cid!==scope.cid||m.generation!==scope.generation||m.revision!==scope.memberRevision||m.stateHash!==scope.stateHash||
  m.sourceKind!==scope.sourceKind||m.lifeState!=='active'||m.age<18)return null;
 return {db:env.XILE_DB,family,world:topology.map};
}
export async function readFormalDealerStock(env,scope,offer){
 const ctx=await actualContext(env,scope);
 if(!ctx)return null;
 return readDealerStock(ctx.db,scope,{...offer,world:ctx.world},helpers);
}
async function completeOffer(ctx,scope,decision,offer){
 const merged={...decision,...offer,approval:decision.approval,driverOrdinal:decision.driverOrdinal,maxPrice:decision.maxPrice};
 if(!ref(merged.approval)||!ref(merged.operatingEstimateRef)||!int(merged.monthlyFuel)||!int(merged.serviceVisitsPerYear)||
  !int(merged.maxPrice)||!int(merged.driverOrdinal)||typeof merged.bayKey!=='string')return null;
 const driver=await readFamilyLicence(ctx.db,scope,ctx.family.members.find(x=>x.ordinal===merged.driverOrdinal));
 const parking=await readUsableFamilyParking(ctx.db,{...scope,map:ctx.world,city:merged.city},merged.bayKey,merged.model);
 if(!driver||!parking)return null;
 const stock=await readDealerStock(ctx.db,scope,{...merged,world:ctx.world},helpers);
 if(!stock||stock.price>merged.maxPrice)return null;
 return {...offer,city:stock.city,model:stock.model,listing:stock.listing,stockRef:stock.stockRef,
  bayKey:merged.bayKey,monthlyFuel:merged.monthlyFuel,serviceVisitsPerYear:merged.serviceVisitsPerYear,
  operatingEstimateRef:merged.operatingEstimateRef,finance:merged.finance,stockVerified:true,stockKind:stock.kind};
}
async function approvedContext(env,scope,decision){
 if(!exact(decision,scope)||!ref(decision.receipt)||!ref(decision.approval)||decision.modelOnly===true||
  decision.completePeriod!==true||decision.budgetApproved!==true||decision.travelVerified!==true||
  !decision.budget||!decision.need||!int(decision.from)||!int(decision.closedAt)||!int(decision.until)||
  decision.until<=scope.worldMs||decision.until>decision.closedAt+31*86400000)return null;
 const ctx=await actualContext(env,scope);
 if(!ctx)return null;
 try{await readFamilyWagePeriod(ctx.db,ctx.family,decision)}catch{return null}
 return ctx;
}
// Callback belongs to the existing authenticated decision owner, not a
// browser payload. Until that owner supplies a verified current decision,
// this returns null rather than fabricating household income or trips.
export async function readVerifiedPlayerOffer(env,scope,{readApprovedDecision}={}){
 if(scope?.sourceKind!=='player'||typeof readApprovedDecision!=='function')return null;
 const decision=await readApprovedDecision(env,scope);
 const ctx=await approvedContext(env,scope,decision);
 if(!ctx||decision.offerApproved!==true||!['cash','bank'].includes(decision.payment))return null;
 const uid=ctx.family.members.find(x=>x.ordinal===scope.ordinal)?.sourceKey;
 if(!ref(uid)||decision.uid!==uid)return null;
 const offer=await completeOffer(ctx,scope,decision,decision);
 if(!offer)return null;
 return {...decision,...offer,uid,consent:false,personalConfirmation:false,sourceReceipt:decision.receipt};
}
export function bindFormalNpcDealerOpportunity(readApprovedDecision,office){
 if(office!==familyMarketOffice||typeof readApprovedDecision!=='function')return null;
 return bindFamilySource('opportunity',async(env,scope,receipt)=>{
  if(scope.sourceKind!=='generated-npc')return null;
  const decision=await readApprovedDecision(env,scope,receipt);
  const ctx=await approvedContext(env,scope,decision);
  if(!ctx||decision.receipt!==receipt||decision.approval!==receipt||decision.automaticPurchaseApproved!==true||!Array.isArray(decision.offers)||
   decision.offers.length<1||decision.offers.length>8)return null;
  const offers=[];
  for(const offer of decision.offers){const verified=await completeOffer(ctx,scope,decision,offer);if(verified)offers.push(verified)}
  return offers.length?{...decision,offers,stockVerified:true}:null;
 },office);
}
export function bindFormalDealerUnderwriting(readApprovedUnderwriting,office){
 if(office!==familyDealerOffice||typeof readApprovedUnderwriting!=='function')return null;
 return bindFamilySource('underwriting',async(env,scope,receipt)=>{
  if(scope.sourceKind!=='generated-npc')return null;
  const proof=await readApprovedUnderwriting(env,scope,receipt);
  if(!exact(proof,scope)||proof.receipt!==receipt||proof.underwritten!==true||!ref(proof.contract)||!ref(proof.evidence))return null;
  const ctx=await actualContext(env,scope);
  if(!ctx||!await verifyDealerReserve(ctx.db,scope,proof))return null;
  // The original reviewDealerFunding performs the full schedule, reserve,
  // loan amount, grant and processed-world-clock checks before writing.
  return proof;
 },office);
}
