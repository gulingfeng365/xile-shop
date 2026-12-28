// Exact private assembly entry for the existing official host. This module
// deliberately has no scheduled handler, public issuer, migration or generic
// service-binding fallback. The old host is unchanged until the reviewed
// household source channels and installed D1 have both been verified.
import {openFamilyVehicleOwner,familyOwnerAuthority} from './world63-family-mobility-owner.mjs';
import {reviewFamilySources,familyServiceAuthority} from './world63-family-mobility-service.mjs';
import {openNativeFamilyBank,familyNativeBankAuthority} from './world63-family-mobility-native-bank.mjs';
import {openNativeFamilyTitleOffice} from './world63-family-mobility-native-title.mjs';
import {familyTitleOffice} from './world63-family-mobility-rights.mjs';
import {familyVehiclePath} from './world63-family-mobility-gateway.mjs';

export const familyProductionMountAuthority=Symbol('official family host owner activation');
const mode='owner-approved-family-vehicles-v1';
const trafficMode='owner-verified-six-source-family-traffic-v1';
const unavailable=()=>new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
const familyRoute=path=>path===familyVehiclePath||path.startsWith(familyVehiclePath+'/');
const allowed=['site','installation','channels','readServices','readModes','readFrame','projectionProof'];
export async function openReviewedFamilyProductionOwner(env,options,authority){
 if(authority!==familyProductionMountAuthority||env?.WORLD63_FAMILY_VEHICLE_ROLLOUT!==mode||
  env.WORLD63_FAMILY_REGIONAL_TRAFFIC_ROLLOUT!==trafficMode||!env.XILE_DB?.prepare||!options||Object.keys(options).some(k=>!allowed.includes(k)))return null;
 const {site,channels}=options;
 if(typeof site?.fetch!=='function')return null;
 // Production uses the canonical title examiner, never a caller-selected
 // vacancy document. The remaining thirteen owners still supply their own
 // original verified capabilities. Full regional integration is separate.
 const review=reviewFamilySources(channels,familyServiceAuthority);
 if(review?.missing.length!==1||review.missing[0]!=='vacancy')return null;
 const title=openNativeFamilyTitleOffice(familyTitleOffice);
 if(!title)return null;
 const complete=Object.freeze([...channels,title.channel]);
 if(!reviewFamilySources(complete,familyServiceAuthority)?.ready)return null;
 const bank=openNativeFamilyBank(env.XILE_DB,familyNativeBankAuthority);
 if(!bank)return null;
 const owner=await openFamilyVehicleOwner(env,{...options,bank,channels:complete},familyOwnerAuthority);
 if(!owner)return null;
 const db=env.XILE_DB;
 const active=current=>current?.XILE_DB===db&&current.WORLD63_FAMILY_VEHICLE_ROLLOUT===mode&&current.WORLD63_FAMILY_REGIONAL_TRAFFIC_ROLLOUT===trafficMode;
 const worker=Object.freeze({...owner.worker,fetch(request,current,context){
  if(!active(current)){
   if(familyRoute(new URL(request.url).pathname))return unavailable();
   return site.fetch(request,current,context);
  }
  return owner.worker.fetch(request,current,context);
 }});
 const service=Object.freeze(Object.fromEntries(['apply','consider','advance'].map(k=>[k,
  async(current,event)=>active(current)?owner.service[k](current,event):{status:'unavailable'}])));
 return Object.freeze({worker,service,inspectTitle:async(current,scope)=>active(current)?title.inspect(current,scope):null,snapshot:async current=>active(current)?owner.snapshot(current):null});
}
