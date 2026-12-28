import {createAddressInventoryOwner,addressInventoryOwnerAuthority} from './world63-address-inventory-owner-core.mjs';
import {createResidentialRegistrationOwner,residentialRegistrationAuthority,residentialGrantBytes,openVerifiedResidentialGeometryCatalogue} from './world63-residential-unit-registration.mjs';
import {readResidentialInventoryPreflight} from './world63-residential-inventory-preflight.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from './world63-residential-live-topology.mjs';
import {verifyRegisteredFloorGeometry} from './world63-residential-geometry.mjs';
import {verifyAddressOnlyGroupReview} from './world63-residential-inventory-manifest.mjs';
// Only an explicitly authorized internal owner with signed issuer adapter may
// construct this. No HTTP routes, environment secret reads or key provisioning.
export async function createOfficialAddressInventoryOwner({db,manifest,rawCatalogue,authorizeOwner,readTrustedIssuer,signChildGrant,now}={},authority){
 if(authority!==addressInventoryOwnerAuthority||!db?.prepare||!db?.batch)return null;
 const catalogue=await openVerifiedResidentialGeometryCatalogue(rawCatalogue,residentialRegistrationAuthority);
 if(!catalogue)return null;
 return createAddressInventoryOwner({db,manifest,catalogue,authorizeOwner,readTrustedIssuer,signChildGrant,now,
  registrationGrantBytes:residentialGrantBytes,createRegistryOwner:createResidentialRegistrationOwner,registryAuthority:residentialRegistrationAuthority,
  readInventoryPreflight:(env,q)=>readResidentialInventoryPreflight(env,{...q,rawCatalogue}),
  readWorldGeometry:(env,q)=>readResidentialWorldGeometry(env,q,residentialWorldGeometryAuthority),
  verifyGeometry:verifyRegisteredFloorGeometry,verifyGroupReview:verifyAddressOnlyGroupReview
 },authority);
}
