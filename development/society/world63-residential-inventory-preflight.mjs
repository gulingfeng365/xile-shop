import {createResidentialInventoryPreflight,residentialInventoryPreflightAuthority} from './world63-residential-inventory-preflight-core.mjs';
import {openVerifiedResidentialGeometryCatalogue,residentialRegistrationAuthority} from './world63-residential-unit-registration.mjs';
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from './world63-residential-live-topology.mjs';
import {verifyRegisteredFloorGeometry} from './world63-residential-geometry.mjs';
export const readResidentialInventoryPreflight=createResidentialInventoryPreflight({
 openCatalogue:raw=>openVerifiedResidentialGeometryCatalogue(raw,residentialRegistrationAuthority),
 readWorldGeometry:(env,pin)=>readResidentialWorldGeometry(env,pin,residentialWorldGeometryAuthority),
 verifyGeometry:verifyRegisteredFloorGeometry
},residentialInventoryPreflightAuthority);
