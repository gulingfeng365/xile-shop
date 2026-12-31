// Official player CASH application only. This wires the actual formal budget,
// travel, operating-cost and dealer stock/parking/license owner readers into
// the existing self-consent application. No money, stock, title, motion or
// permission is created here; no automatic NPC policy or model slot accepted.
import {familyMarketOffice} from './world63-family-mobility-market.mjs';
import {familyConsentScope} from './world63-family-mobility-player-consent.mjs';
import {createFormalMobilityDecisionProvider} from './world63-family-mobility-decision-source.mjs';
import {readVerifiedPlayerOffer} from './world63-family-dealer-formal-bridge.mjs';
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {openNativeFamilyBank,familyNativeBankAuthority} from './world63-family-mobility-native-bank.mjs';
import {createFamilyFinance,familyFinanceAuthority,familyFinancePath} from './world63-family-mobility-loans.mjs';
import {openFamilyCivilConsentMount,familyCivilConsentMountAuthority} from './world63-family-mobility-civil-consent-mount.mjs';
export const nativeFamilyCashConsentAuthority=Symbol('actual family cash application mount only');
const mode='owner-approved-family-cash-application-v1',checkoutMode='owner-approved-family-cash-checkout-v1';
const deny=()=>new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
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
export async function openNativeFamilyCashConsentMount(env,{site,installation,owners,authorizeIdentity}={},authority){
 if(authority!==nativeFamilyCashConsentAuthority||env?.WORLD63_FAMILY_CASH_APPLICATION!==mode)return null;
 // Never turn absence of the three actual authorities into a functioning
 // offer callback. The independent older enrollment read may remain mounted
 // by its own owner, but this new cash path is all-or-nothing.
 const readVerifiedPlayerOffer=actualFamilyCashOfferReader(owners,authority);
 if(!readVerifiedPlayerOffer||authorizeIdentity!==undefined&&typeof authorizeIdentity!=='function')return null;
 const bound=env.XILE_DB,origin=env.C38_FORMAL_ORIGIN,alias=JSON.stringify(env.WORLD63_C38_ALIAS_SCOPE);
 const enabled=e=>e?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&
  e.WORLD63_FAMILY_CONSENT_ROLLOUT==='owner-approved-family-consent-v1'&&
  e.WORLD63_FAMILY_CASH_APPLICATION===mode&&e.XILE_DB===bound&&e.C38_FORMAL_ORIGIN===origin&&
  JSON.stringify(e.WORLD63_C38_ALIAS_SCOPE)===alias;
 const checkoutEnabled=e=>enabled(e)&&e.WORLD63_FAMILY_CASH_CHECKOUT===checkoutMode;
 const guard=allowed=>async(e,identity)=>allowed(e)&&(!authorizeIdentity||await authorizeIdentity(e,identity)===true)&&allowed(e);
 let cash=null;
 if(checkoutEnabled(env)){
  const original=await readFormalC38Bridge(env),bank=openNativeFamilyBank(bound,familyNativeBankAuthority);
  if(!original||!bank)return null;
  cash=createFamilyFinance({manifestId:original.manifestId,bank,readPeers:readOriginalDealerPeers,mapLink:true,cashOnly:true,authorizeIdentity:guard(checkoutEnabled)},familyFinanceAuthority);
  if(!cash)return null;
 }
 const siteWithCash=Object.freeze({...site,async fetch(request,current,ctx){
  const path=new URL(request.url).pathname;
  if(path===familyFinancePath)return cash&&checkoutEnabled(current)?cash(request,current):deny();
  const page=await site.fetch(request,current,ctx);
  return path==='/open-world'&&cash&&checkoutEnabled(current)?checkoutPolicy(page,request):page;
 }});
 const host=await openFamilyCivilConsentMount(env,{site:siteWithCash,installation,readVerifiedPlayerOffer,authorizeIdentity:guard(enabled)},familyCivilConsentMountAuthority);
 if(!host||host.readOnly!==false)return null;
 const worker=Object.freeze({...host.worker,async fetch(request,current,ctx){
  if(enabled(current))return host.worker.fetch(request,current,ctx);
  // Original pages remain available when the new application is revoked;
  // never fall through to an alternative write-capable implementation.
  const path=new URL(request.url).pathname;
  if(path==='/api/world/world63/society/family-vehicles/enrollment'||path==='/api/world/world63/society/family-vehicles/application'||path===familyFinancePath)
   return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
  return site.fetch(request,current,ctx);
 }});
 return Object.freeze({worker,readOnly:false,applicationOnly:!cash,checkoutMounted:!!cash,purchaseEnabled:!!cash,financeEnabled:false,driverLicenceEnabled:false});
}

async function readOriginalDealerPeers(env,q){
 const {results}=await env.XILE_DB.prepare(`SELECT p.x,p.y FROM world63_formal_motion_heads h
  CROSS JOIN society_presence p INDEXED BY society_nearby
  WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=?
  AND h.topology_hash=? AND p.actor<>h.subject_key AND p.room='street' AND p.vehicle=1
  AND p.x BETWEEN h.x-300 AND h.x+300 AND p.y BETWEEN h.y-300 AND h.y+300
  AND p.seen>=CAST(unixepoch('subsec')*1000 AS INTEGER)-2000 LIMIT 129`)
  .bind(q.epochId,q.epochAt,q.uid,q.cid,q.generation,q.topologyHash).all();
 if(results.length>128)throw Error('附近车辆过多，暂缓交车');
 return results;
}
function checkoutPolicy(page,request){
 if(!page.ok||!page.headers.get('Content-Type')?.startsWith('text/html'))return page;
 const origin=new URL(request.url).origin,existing=origin+'/api/world/world63/society',url=origin+familyFinancePath;
 const directives=page.headers.get('Content-Security-Policy')?.split(';'),clauses=directives?.filter(x=>x.trim().startsWith('connect-src '));
 if(clauses?.length!==1||!clauses[0].split(/\s+/).includes(existing))return page;
 const headers=new Headers(page.headers);
 headers.set('Content-Security-Policy',directives.map(x=>x===clauses[0]&&!x.split(/\s+/).includes(url)?x+' '+url:x).join(';'));
 return new Response(page.body,{status:page.status,statusText:page.statusText,headers});
}
