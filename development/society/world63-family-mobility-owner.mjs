// Private activation by the #32 entry owner. Resolve the current manifest
// only through the existing signed C38 allocation. No approval from HTTP.
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {readDispatchPin,familyDispatchAuthority} from './world63-family-mobility-dispatch-clock.mjs';
import {familySchemaReview,verifyFamilyInstallation} from './world63-family-mobility-assembly.mjs';
import {familyRuntimeAuthority,createFamilyVehicleRuntime} from './world63-family-mobility-runtime.mjs';
import {familyVehiclePath} from './world63-family-mobility-gateway.mjs';

export const familyOwnerAuthority=Symbol('reviewed family vehicle cutover');

export async function openFamilyVehicleOwner(env,options,authority){
 if(authority!==familyOwnerAuthority||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||
   !env.XILE_DB?.prepare||!options||Object.hasOwn(options,'manifestId'))return null;
 const {site,bank,installation,channels,readServices,readModes,readFrame,projectionProof}=options;
 if(!site?.fetch||!bank?.fetch||!Array.isArray(channels)||!channels.length)return null;
 const db=env.XILE_DB;
 try{
  if(!await verifyFamilyInstallation(db,installation,familySchemaReview))return null;
  const binding=await readFormalC38Bridge(env);
  const summary=await binding?.bridge.readVerifiedManifestSummary(identityBridgeAuthority);
  if(!summary||summary.manifestId!==binding.manifestId||
    (options.expectedManifestId!==undefined&&options.expectedManifestId!==summary.manifestId)||summary.aliasOnly!==true||
    summary.authorizesAssets!==false||summary.addedPopulation!==0)return null;
  const {manifestId}=summary;
  const pin=await readDispatchPin(env,manifestId,familyDispatchAuthority);
  if(!pin||pin.epochId!==summary.epochId||pin.epochAt!==summary.epochAt)return null;
  const runtime=createFamilyVehicleRuntime({site,bank,channels,manifestId,readServices,readModes,
   readFrame,projectionProof,mapLink:true},familyRuntimeAuthority);
  if(!runtime?.service)return null;
  const scope=JSON.stringify(env.WORLD63_C38_ALIAS_SCOPE),origin=env.C38_FORMAL_ORIGIN;
  const active=current=>current?.XILE_DB===db&&current.C38_FORMAL_ORIGIN===origin&&current.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&
   JSON.stringify(current.WORLD63_C38_ALIAS_SCOPE)===scope;
  // Keep the original entry's other methods and exports. No public
  // dispatch, statistics, migration, signature or issuer method.
  const worker=Object.freeze({...runtime.worker,fetch(request,current,ctx){
   if(!active(current)){
    const path=new URL(request.url).pathname;
    if(path===familyVehiclePath||path.startsWith(familyVehiclePath+'/'))
     return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store'}});
    return site.fetch(request,current,ctx);
   }
   return runtime.worker.fetch(request,current,ctx);
  }});
  const service=Object.freeze(Object.fromEntries(['apply','consider','advance'].map(k=>[k,
   async(current,event)=>active(current)?runtime.service[k](current,event):{status:'unavailable'}])));
  return Object.freeze({worker,service,snapshot:async current=>active(current)?runtime.snapshot(current):null});
 }catch{return null}
}
