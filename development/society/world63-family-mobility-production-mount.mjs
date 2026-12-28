// Exact private assembly entry for the existing official host. No generic
// issuer, schema migration, scheduler, or silent use of an incomplete owner.
import {openFamilyVehicleOwner,familyOwnerAuthority} from './world63-family-mobility-owner.mjs';
import {reviewFamilySources,familyServiceAuthority} from './world63-family-mobility-service.mjs';
import {openNativeFamilyBank,familyNativeBankAuthority} from './world63-family-mobility-native-bank.mjs';
import {openNativeFamilyTitleOffice} from './world63-family-mobility-native-title.mjs';
import {familyTitleOffice} from './world63-family-mobility-rights.mjs';
import {openNativeFamilyPlayerConsent,familyPlayerConsentAuthority,familyApplicationPath} from './world63-family-mobility-player-consent.mjs';
import {openNativeFamilyMemberConsent,createNativeFamilyEnrollment,familyMemberConsentAuthority,familyEnrollmentPath,
 familyDriverLicencePath,familyMemberConsentPath} from './world63-family-mobility-member-consent.mjs';
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {familyVehiclePath} from './world63-family-mobility-gateway.mjs';
export const familyProductionMountAuthority=Symbol('official family host owner activation');
const mode='owner-approved-family-vehicles-v1',trafficMode='owner-verified-six-source-family-traffic-v1';
const unavailable=()=>new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
const familyRoute=path=>path===familyVehiclePath||path.startsWith(familyVehiclePath+'/');
const allowed=['site','installation','channels','readServices','readModes','readFrame','projectionProof',
 'readVerifiedPlayerOffer','readVerifiedDriverQualification','readVerifiedSelfUseOffer','reviewAtomicFamilyTrafficOwner'];
const native=['licence','vacancy','playerOrder','sharing'];
const trafficReady=async(check,env,stage)=>{
 try{const proof=await check(env,stage);
 // A region sourceReady result is *not* a family atomic motion authority.
 return proof?.verified===true&&proof.mayTransition===true&&proof.familyMovementAtomic===true&&
  proof.source==='verified-family-atomic-traffic-owner-v1'}catch{return false}
};
function withConsentPolicy(page,request,routes){
 if(!page.ok||!page.headers.get('Content-Type')?.startsWith('text/html'))return page;
 const origin=new URL(request.url).origin,existing=origin+'/api/world/world63/society';
 const directives=page.headers.get('Content-Security-Policy')?.split(';'),clauses=directives?.filter(x=>x.trim().startsWith('connect-src '));
 if(clauses?.length!==1||!clauses[0].split(/\s+/).includes(existing))return page;
 const headers=new Headers(page.headers),urls=routes.map(path=>origin+path);
 headers.set('Content-Security-Policy',directives.map(x=>x===clauses[0]?[x,...urls.filter(u=>!x.split(/\s+/).includes(u))].join(' '):x).join(';'));
 return new Response(page.body,{status:page.status,statusText:page.statusText,headers});
}
export async function openReviewedFamilyProductionOwner(env,options,authority){
 if(authority!==familyProductionMountAuthority||env?.WORLD63_FAMILY_VEHICLE_ROLLOUT!==mode||
  env.WORLD63_FAMILY_REGIONAL_TRAFFIC_ROLLOUT!==trafficMode||!env.XILE_DB?.prepare||
  !options||Object.keys(options).some(k=>!allowed.includes(k)))return null;
 const {site,channels,installation,readServices,readModes,readFrame,projectionProof,
  readVerifiedPlayerOffer,readVerifiedDriverQualification,readVerifiedSelfUseOffer,reviewAtomicFamilyTrafficOwner}=options;
 if(typeof site?.fetch!=='function'||[readVerifiedPlayerOffer,readVerifiedDriverQualification,readVerifiedSelfUseOffer,
  reviewAtomicFamilyTrafficOwner].some(x=>typeof x!=='function'))return null;
 const review=reviewFamilySources(channels,familyServiceAuthority);
 if(review?.missing.length!==native.length||!native.every(k=>review.missing.includes(k)))return null;
 // The current regional coordinator verifies only source coverage; unless
 // the reviewed family-specific atomic owner exists, this full mount stays
 // closed. Read-only enrollment is independently mounted elsewhere.
 if(!await trafficReady(reviewAtomicFamilyTrafficOwner,env,{kind:'activation'}))return null;
 try{
  const bridge=await readFormalC38Bridge(env),summary=await bridge?.bridge.readVerifiedManifestSummary(identityBridgeAuthority);
  if(!summary||summary.manifestId!==bridge.manifestId||summary.aliasOnly!==true||
   summary.authorizesAssets!==false||summary.addedPopulation!==0)return null;
  const manifestId=summary.manifestId;
  const title=openNativeFamilyTitleOffice(familyTitleOffice);
  const player=openNativeFamilyPlayerConsent({manifestId,readVerifiedPlayerOffer},familyPlayerConsentAuthority);
  const driver=openNativeFamilyMemberConsent({manifestId,kind:'licence',readVerifiedDecision:readVerifiedDriverQualification},familyMemberConsentAuthority);
  const sharing=openNativeFamilyMemberConsent({manifestId,kind:'sharing',readVerifiedDecision:readVerifiedSelfUseOffer},familyMemberConsentAuthority);
  if(!title||!player||!driver||!sharing)return null;
  const complete=Object.freeze([...channels,title.channel,player.channel,driver.channel,sharing.channel]);
  if(!reviewFamilySources(complete,familyServiceAuthority)?.ready)return null;
  const bank=openNativeFamilyBank(env.XILE_DB,familyNativeBankAuthority);
  if(!bank)return null;
  const owner=await openFamilyVehicleOwner(env,{site,installation,readServices,readModes,readFrame,projectionProof,
   expectedManifestId:manifestId,bank,channels:complete},familyOwnerAuthority);
  if(!owner)return null;
  const routes=new Map([[familyEnrollmentPath,createNativeFamilyEnrollment(manifestId,familyMemberConsentAuthority)],
   [familyApplicationPath,player.handler(owner.service)],[familyDriverLicencePath,driver.handler(owner.service)],
   [familyMemberConsentPath,sharing.handler(owner.service)]]);
  if([...routes.values()].some(x=>typeof x!=='function'))return null;
  const db=env.XILE_DB,active=current=>current?.XILE_DB===db&&current.WORLD63_FAMILY_VEHICLE_ROLLOUT===mode&&
   current.WORLD63_FAMILY_REGIONAL_TRAFFIC_ROLLOUT===trafficMode;
  const worker=Object.freeze({...owner.worker,async fetch(request,current,context){
   const path=new URL(request.url).pathname;
   if(!active(current)){
    if(familyRoute(path))return unavailable();
    return site.fetch(request,current,context);
   }
   // Recheck the independently approved actual atomic traffic owner before
   // any family write. The provider receives only route classification, not
   // client positions, credentials or authority claims.
   if(familyRoute(path)&&request.method!=='GET'&&!await trafficReady(reviewAtomicFamilyTrafficOwner,current,{kind:'family-write',path}))
    return unavailable();
   if(routes.has(path))return routes.get(path)(request,current);
   const response=await owner.worker.fetch(request,current,context);
   return path==='/open-world'?withConsentPolicy(response,request,[...routes.keys()]):response;
  }});
  const service=Object.freeze(Object.fromEntries(['apply','consider','advance'].map(k=>[k,
   async(current,event)=>active(current)&&await trafficReady(reviewAtomicFamilyTrafficOwner,current,{kind:'private-service',operation:k})?
    owner.service[k](current,event):{status:'unavailable'}])));
  return Object.freeze({worker,service,inspectTitle:async(current,scope)=>active(current)?title.inspect(current,scope):null,
   snapshot:async current=>active(current)?owner.snapshot(current):null});
 }catch{return null}
}
