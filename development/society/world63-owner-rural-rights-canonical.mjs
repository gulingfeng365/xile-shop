// Canonical server adapter. Bundle with the exact current released site
// map source; never inject a browser map or an old geometry fixture into
// production. The canonical reader independently checks formal D1 epoch,
// actual works, development and firm frontage before/after the read.
import {readResidentialWorldGeometry,residentialWorldGeometryAuthority} from './world63-residential-live-topology.mjs';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {ruralParcelSettlements} from '../../site/city2d-rural-parcel-manifest.js';
import * as ruralMount from '../../site/city2d-rural-parcel-mount.js?v=rural-parcel-batch-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1';
import {prepareNativeRuralMap} from '../releases/rural-district-shards/native-map-source-compatibility.mjs';
import {createOwnerRuralRightsRead,ownerRuralRightsAuthority} from './world63-owner-rural-rights-read.mjs';
export const canonicalOwnerRuralRightsAuthority=Symbol('internal owner rural rights runtime');
// R621 compatibility uses the exact same mount-module instance as its
// canonical map. It loads the original published geometry, not invented
// roads or homes. All connected districts are loaded because a feeder can
// reach neighbouring tiles. Lazy first authorized request, never at startup.
let prepared;
const ensurePrepared=()=>prepared??=(async()=>{const p=await prepareNativeRuralMap({rows:ruralParcelSettlements,mountModule:ruralMount,all:true});if(p.prepared.length!==31||p.actualHomes()!==16822)throw Error('wrong exact R621 published rural geometry');return p;})();
export function createCanonicalOwnerRuralRights({authorize,readManifest,readShard,approval}={},authority){
 if(authority!==canonicalOwnerRuralRightsAuthority)return null;
 return createOwnerRuralRightsRead({authorize,readManifest,readShard,approval,readGeometry:async(env,q)=>{await ensurePrepared();return readResidentialWorldGeometry(env,q,residentialWorldGeometryAuthority)},interiorPlan:ruralInteriorPlan,residentialUnits},ownerRuralRightsAuthority);
}
