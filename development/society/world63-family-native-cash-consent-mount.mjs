// Official player CASH application only. This wires the actual formal budget,
// travel, operating-cost and dealer stock/parking/license owner readers into
// the existing self-consent application. No money, stock, title, motion or
// permission is created here; no automatic NPC policy or model slot accepted.
import {familyMarketOffice} from './world63-family-mobility-market.mjs';
import {familyConsentScope} from './world63-family-mobility-player-consent.mjs';
import {createFormalMobilityDecisionProvider} from './world63-family-mobility-decision-source.mjs';
import {readVerifiedPlayerOffer} from './world63-family-dealer-formal-bridge.mjs';
import {openFamilyCivilConsentMount,familyCivilConsentMountAuthority} from './world63-family-mobility-civil-consent-mount.mjs';
export const nativeFamilyCashConsentAuthority=Symbol('actual family cash application mount only');
const mode='owner-approved-family-cash-application-v1';
const exact=(a,b)=>!!a&&!!b&&Object.keys(b).every(k=>a[k]===b[k]);
const complete=owners=>owners&&['readBudgetPolicy','readTravelCoverage','readOperatingOffer'].every(k=>typeof owners[k]==='function');
export function actualFamilyCashOfferReader(owners,authority){
 if(authority!==nativeFamilyCashConsentAuthority||!complete(owners))return null;
 const source=createFormalMobilityDecisionProvider({
  readBudgetPolicy:owners.readBudgetPolicy,readTravelCoverage:owners.readTravelCoverage,readOperatingOffer:owners.readOperatingOffer
 },familyMarketOffice);
 if(!source)return null;
 return async(env,scope,identity)=>{
  const authenticated=familyConsentScope(identity,scope?.manifestId);
  if(env?.WORLD63_FAMILY_CASH_APPLICATION!==mode||scope?.sourceKind!=='player'||
   !exact(scope,authenticated)||Object.keys(scope).length!==Object.keys(authenticated).length)return null;
  const candidate=await readVerifiedPlayerOffer(env,scope,{readApprovedDecision:source});
  if(env?.WORLD63_FAMILY_CASH_APPLICATION!==mode||!exact(candidate,scope)||candidate.payment!=='cash'||candidate.verified!==true||candidate.offerApproved!==true||
   candidate.consent!==false||candidate.personalConfirmation!==false||candidate.modelOnly===true||candidate.automaticPurchaseApproved===true||
   candidate.finance!==undefined||candidate.uid!==scope.uid||candidate.driverOrdinal!==scope.ordinal||
   candidate.stockVerified!==true||candidate.budgetApproved!==true||candidate.travelVerified!==true)return null;
  return candidate;
 };
}
export async function openNativeFamilyCashConsentMount(env,{site,installation,owners}={},authority){
 if(authority!==nativeFamilyCashConsentAuthority||env?.WORLD63_FAMILY_CASH_APPLICATION!==mode)return null;
 // Never turn absence of the three actual authorities into a functioning
 // offer callback. The independent older enrollment read may remain mounted
 // by its own owner, but this new cash path is all-or-nothing.
 const readVerifiedPlayerOffer=actualFamilyCashOfferReader(owners,authority);
 if(!readVerifiedPlayerOffer)return null;
 const host=await openFamilyCivilConsentMount(env,{site,installation,readVerifiedPlayerOffer},familyCivilConsentMountAuthority);
 if(!host||host.readOnly!==false)return null;
 const bound=env.XILE_DB,origin=env.C38_FORMAL_ORIGIN,alias=JSON.stringify(env.WORLD63_C38_ALIAS_SCOPE);
 const enabled=e=>e?.WORLD63_FAMILY_CASH_APPLICATION===mode&&e.XILE_DB===bound&&e.C38_FORMAL_ORIGIN===origin&&
  JSON.stringify(e.WORLD63_C38_ALIAS_SCOPE)===alias;
 const worker=Object.freeze({...host.worker,async fetch(request,current,ctx){
  if(enabled(current))return host.worker.fetch(request,current,ctx);
  // Original pages remain available when the new application is revoked;
  // never fall through to an alternative write-capable implementation.
  const path=new URL(request.url).pathname;
  if(path==='/api/world/world63/society/family-vehicles/enrollment'||path==='/api/world/world63/society/family-vehicles/application')
   return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
  return site.fetch(request,current,ctx);
 }});
 return Object.freeze({worker,readOnly:false,applicationOnly:true,purchaseEnabled:false,financeEnabled:false,driverLicenceEnabled:false});
}
