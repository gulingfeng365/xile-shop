// R879 source-only owner entry for original #1413/#1516. No production
// grant or owner reader is embedded. The current shared worker routes here
// only after its existing QA gate. This module never creates a permission,
// identity, account, budget, licence, parking right or transaction itself.
import {openNativeFamilyCashConsentMount,nativeFamilyCashConsentAuthority} from './world63-family-native-cash-consent-mount.mjs';
import {createFamilySessionHandler,familyGatewayAuthority,familyVehiclePath} from './world63-family-mobility-gateway.mjs';
import {familyConsentScope} from './world63-family-mobility-player-consent.mjs';
import {readProspectiveCashOperatingEvidence,readClosedCashBudgetEvidence,formalFamilyOperatingReadAuthority} from './world63-family-formal-operating-evidence.mjs';
import {closedElapsedPeriod} from './world63-family-mobility-decision-core.mjs';
import {verifyFamilyInstallation,familySchemaReview} from './world63-family-mobility-assembly.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';

export const r879FamilyCashAuthority=Symbol('compiled approved family cash owner configuration');
const application=familyVehiclePath+'/application',finance=familyVehiclePath+'/finance',enrollment=familyVehiclePath+'/enrollment';
const paths=new Set([application,finance,enrollment]);
const flags={application:'owner-approved-family-cash-application-v1',consent:'owner-approved-family-consent-v1'};
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, X-Xile-Map-Mode','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'};
const reply=(value,status=200)=>Response.json(value,{status,headers});
const deny=(status=404)=>reply({ready:false,error:'family-cash-unavailable'},status);
const fields=['uid','cid','generation','ordinal','householdId','epochId','epochAt','manifestId','topologyHash'];
const grantKeys=['mode','verified','approvalReceipt',...fields];
const token=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/.test(v);
const nat=n=>Number.isSafeInteger(n)&&n>0;
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const exact=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const validGrant=g=>!!g&&Object.isFrozen(g)&&Object.keys(g).length===grantKeys.length&&grantKeys.every(k=>Object.hasOwn(g,k))&&
 g.mode==='owner-approved-dedicated-family-cash-v1'&&g.verified===true&&
 ['approvalReceipt','uid','cid','householdId','epochId','manifestId'].every(k=>token(g[k]))&&
 ['generation','ordinal','epochAt'].every(k=>nat(g[k]))&&g.ordinal<=25000000&&hash(g.topologyHash);
const validInstall=x=>!!x&&Object.isFrozen(x)&&Object.keys(x).length===2&&nat(x.objects)&&hash(x.sha256);
const sourceNames=['readBudgetPolicy','readTravelCoverage','readOperatingOffer'];
const enabled=e=>e?.SOCIETY==='enabled'&&e.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&e.WORLD63_DUAL_PHASE==='cutover-v1'&&
 e.WORLD63_FAMILY_CASH_APPLICATION===flags.application&&e.WORLD63_FAMILY_CONSENT_ROLLOUT===flags.consent;
const identityGate=(grant,db)=>async(env,identity)=>{
 const q=familyConsentScope(identity,grant.manifestId);
 return enabled(env)&&env.XILE_DB===db&&q?.sourceKind==='player'&&exact(q,grant,fields);
};
function pending(g,installation,owners,db){
 const gate=identityGate(g,db);
 return createFamilySessionHandler('application',async(env,identity,input)=>{
  if(input)return deny(409);
  const q=familyConsentScope(identity,g.manifestId);
  const household=await readFamily(db,q),member=household?.members.find(m=>m.ordinal===q.ordinal&&m.sourceKind==='player'&&m.sourceKey===q.uid&&
   m.cid===q.cid&&m.generation===q.generation&&m.revision===q.memberRevision&&m.stateHash===q.stateHash&&m.lifeState==='active'&&m.age>=18);
  if(!member)return deny(409);
  const missing=[];
  if(!closedElapsedPeriod(q))missing.push('closed-elapsed-period-unavailable');
  let installed=false;
  if(validInstall(installation))try{installed=await verifyFamilyInstallation(db,installation,familySchemaReview)}catch{}
  if(!installed)missing.push('approved-installation-unavailable');
  const observed={closedBudgetLedgerVerified:null,catalogueQuoteCandidates:null,actualFuelCostVerified:false,approvedBudgetPolicy:false,approvedOperatingOffer:false};
  for(const name of sourceNames)if(typeof owners?.[name]!=='function')missing.push(name+'-unavailable');
  if(installed){
   const operating=await readProspectiveCashOperatingEvidence(env,q,formalFamilyOperatingReadAuthority);
   if(operating?.reason)missing.push(operating.reason);else missing.push('operating-evidence-unavailable');
   if(Array.isArray(operating?.known))observed.catalogueQuoteCandidates=operating.known.length;
   if(closedElapsedPeriod(q)){
    const budget=await readClosedCashBudgetEvidence(env,q,formalFamilyOperatingReadAuthority);
    if(budget?.reason)missing.push(budget.reason);else missing.push('budget-evidence-unavailable');
    observed.closedBudgetLedgerVerified=budget?.ledgerVerified===true;
   }
  }
  if(!missing.length)missing.push('independent-approved-decision-parking-stock-or-operating-evidence-unavailable');
  if(await gate(env,identity)!==true)return deny(409);
  return reply({ready:false,application:null,missing:[...new Set(missing)],observed,authorizesPurchase:false,authorizesFinance:false,modelOnly:false,readOnly:true});
 },familyGatewayAuthority,{authorizeIdentity:gate});
}
// The configuration is a private compiled artifact from the authorized
// owner, not a request value, environment object or self-observed schema.
export function createR879FamilyCashEntrypoint(configuration,authority){
 if(authority!==r879FamilyCashAuthority||!configuration||!Object.isFrozen(configuration)||!validGrant(configuration.grant))return null;
 const {grant,installation}=configuration,owners=Object.isFrozen(configuration.owners)?configuration.owners:null;
 return async function fetch(request,env,authorize){
  const path=new URL(request.url).pathname;
  if(!paths.has(path)||!enabled(env)||!env.XILE_DB?.prepare||typeof authorize!=='function')return deny();
  try{
   // This is the actual active worker's authorizer, in addition to the
   // original gateway's independent same-session/current-role validation.
   const uid=await authorize(request,env);
   if(typeof uid!=='string')return deny(uid?.status===401?401:503);
   if(uid!==grant.uid)return deny(403);
   const db=env.XILE_DB,gate=identityGate(grant,db);
   const configured=validInstall(installation)&&sourceNames.every(name=>typeof owners?.[name]==='function');
   const site=Object.freeze({fetch:()=>deny()});
   const native=configured?await openNativeFamilyCashConsentMount(env,{site,installation,owners,
    authorizeIdentity:gate},nativeFamilyCashConsentAuthority):null;
   if(native&&native.readOnly===false){
    const r=await native.worker.fetch(request,env);
    if(path!==application||request.method!=='GET'||r.status!==200)return r;
    const body=await r.clone().json();
    if(body.ready!==false)return r;
    return pending(grant,installation,owners,db)(request,env);
   }
   // The fallback is only the original authenticated GET application path;
   // an absent or invalid owner service cannot mint approval or debit.
   if(path!==application||request.method!=='GET')return deny(409);
   return pending(grant,installation,owners,db)(request,env);
  }catch{return deny(503)}
 };
}
// Deliberately no production grant: the previously installed schema alone
// does not authorize a family, purchase, account or source callback.
const compiledConfiguration=null;
const compiled=createR879FamilyCashEntrypoint(compiledConfiguration,r879FamilyCashAuthority);
export async function fetchR879FamilyCash(request,env,authorize){return compiled?compiled(request,env,authorize):deny()}
