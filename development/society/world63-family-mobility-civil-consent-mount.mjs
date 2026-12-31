// Independent original civil/player application mount. Unlike full vehicle
// activity, its read enrollment and unspent personal application neither
// acquire a car, drive, park, charge or issue a licence. No regional lease.
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch-clock.mjs';
import {verifyFamilyInstallation,familySchemaReview} from './world63-family-mobility-assembly.mjs';
import {openNativeFamilyPlayerConsent,familyPlayerConsentAuthority,familyApplicationPath} from './world63-family-mobility-player-consent.mjs';
import {createNativeFamilyEnrollment,familyMemberConsentAuthority,familyEnrollmentPath} from './world63-family-mobility-member-consent.mjs';
import {createFamilyService,familyServiceAuthority} from './world63-family-mobility-service.mjs';
export const familyCivilConsentMountAuthority=Symbol('official independent family civil-consent mount');
const mode='owner-approved-family-consent-v1';
const denied=()=>new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
function active(env){return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env?.WORLD63_FAMILY_CONSENT_ROLLOUT===mode}
function policy(page,request,routes){
 if(!page.ok||!page.headers.get('Content-Type')?.startsWith('text/html'))return page;
 const origin=new URL(request.url).origin,existing=origin+'/api/world/world63/society';
 const directives=page.headers.get('Content-Security-Policy')?.split(';'),clauses=directives?.filter(x=>x.trim().startsWith('connect-src '));
 if(clauses?.length!==1||!clauses[0].split(/\s+/).includes(existing))return page;
 const headers=new Headers(page.headers),urls=routes.map(path=>origin+path);
 headers.set('Content-Security-Policy',directives.map(x=>x===clauses[0]?[x,...urls.filter(u=>!x.split(/\s+/).includes(u))].join(' '):x).join(';'));
 return new Response(page.body,{status:page.status,statusText:page.statusText,headers});
}
export async function openFamilyCivilConsentMount(env,{site,installation,readVerifiedPlayerOffer,authorizeIdentity}={},authority){
 if(authority!==familyCivilConsentMountAuthority||!active(env)||!env.XILE_DB?.prepare||typeof site?.fetch!=='function'||
  readVerifiedPlayerOffer!==undefined&&typeof readVerifiedPlayerOffer!=='function')return null;
 try{
  const db=env.XILE_DB;
  if(!await verifyFamilyInstallation(db,installation,familySchemaReview))return null;
  const bridge=await readFormalC38Bridge(env),summary=await bridge?.bridge.readVerifiedManifestSummary(identityBridgeAuthority);
  if(!summary||summary.manifestId!==bridge.manifestId||summary.aliasOnly!==true||summary.authorizesAssets!==false||summary.addedPopulation!==0)return null;
  const {manifestId}=summary,pin=await readDispatchPin(env,manifestId,familyDispatchAuthority);
  if(!pin||pin.epochId!==summary.epochId||pin.epochAt!==summary.epochAt)return null;
  const routes=new Map([[familyEnrollmentPath,createNativeFamilyEnrollment(manifestId,familyMemberConsentAuthority,{authorizeIdentity})]]);
  if(readVerifiedPlayerOffer){
   const player=openNativeFamilyPlayerConsent({manifestId,readVerifiedPlayerOffer,authorizeIdentity},familyPlayerConsentAuthority);
   const service=player&&createFamilyService({manifestId,channels:[player.channel],step:async()=>({status:'unavailable'})},familyServiceAuthority);
   const handler=service&&player.handler(service);
   if(!handler)return null;
   routes.set(familyApplicationPath,handler);
  }
  if([...routes.values()].some(x=>typeof x!=='function'))return null;
  const origin=env.C38_FORMAL_ORIGIN,scope=JSON.stringify(env.WORLD63_C38_ALIAS_SCOPE);
  const still=current=>active(current)&&current.XILE_DB===db&&current.C38_FORMAL_ORIGIN===origin&&
   JSON.stringify(current.WORLD63_C38_ALIAS_SCOPE)===scope;
  const worker=Object.freeze({...site,async fetch(request,current,ctx){
   const path=new URL(request.url).pathname;
   if(path===familyEnrollmentPath||path===familyApplicationPath){
    if(!still(current)||!routes.has(path))return denied();
    return routes.get(path)(request,current);
   }
   const page=await site.fetch(request,current,ctx);
   return path==='/open-world'&&still(current)?policy(page,request,[...routes.keys()]):page;
  }});
  return Object.freeze({worker,readOnly:!routes.has(familyApplicationPath)});
 }catch{return null}
}
