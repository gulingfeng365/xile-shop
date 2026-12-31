import {readAddressInventoryFrameWitness,addressInventoryCurrentFrameAuthority} from './world63-address-inventory-current-frame.mjs';
import {createAddressInventoryControl,createAddressGeometryMemo} from './world63-address-inventory-control.mjs';
import {createAddressInventoryOwner,addressInventoryOwnerAuthority,addressInventoryScopeBytes} from './world63-address-inventory-owner-core.mjs';
import {createResidentialInventoryPreflight,residentialInventoryPreflightAuthority} from './world63-residential-inventory-preflight-core.mjs';
import {verifyAddressOnlyGroupReview} from './world63-residential-inventory-manifest.mjs';
import {createResidentialRegistrationOwner,residentialRegistrationAuthority,residentialGrantBytes,openVerifiedResidentialGeometryCatalogue} from './world63-residential-unit-registration.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from './world63-residential-live-topology.mjs';
import {verifyRegisteredFloorGeometry} from './world63-residential-geometry.mjs';
// Source entry matching the packed runtime. Caller supplies ordinary existing
// owner auth and approved exact public catalogue+review manifest. No secret
// provisioning, database migration, deployment or unprotected route.
export async function createOfficialAddressInventoryControl({authorize,rawCatalogue,manifest}={}){
 const openCatalogue=raw=>openVerifiedResidentialGeometryCatalogue(raw,residentialRegistrationAuthority);
 const catalogue=await openCatalogue(rawCatalogue);if(!catalogue)return null;
 const readFrameWitness=(db,scope)=>readAddressInventoryFrameWitness(db,scope,addressInventoryCurrentFrameAuthority);
 const readWorldGeometry=(env,pin)=>readResidentialWorldGeometry(env,pin,residentialWorldGeometryAuthority);
 const verifyGeometry=createAddressGeometryMemo(verifyRegisteredFloorGeometry);
 const preflight=createResidentialInventoryPreflight({openCatalogue,readWorldGeometry,verifyGeometry},residentialInventoryPreflightAuthority);
 const createRegistryOwner=opts=>{const owner=createResidentialRegistrationOwner(opts);return Object.freeze({register:owner.register})};
 return createAddressInventoryControl({authorize,manifest,rawCatalogue,readFrameWitness,scopeBytes:addressInventoryScopeBytes,grantBytes:residentialGrantBytes,
  createOwner:opts=>createAddressInventoryOwner({...opts,readFrameWitness,catalogue,registrationGrantBytes:residentialGrantBytes,createRegistryOwner,registryAuthority:residentialRegistrationAuthority,
   readInventoryPreflight:(env,q)=>preflight(env,{...q,rawCatalogue}),readWorldGeometry,verifyGeometry,verifyGroupReview:verifyAddressOnlyGroupReview},addressInventoryOwnerAuthority)});
}
