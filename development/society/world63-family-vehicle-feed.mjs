import {indexedFamilyVehicleRead} from './world63-family-vehicle-feed-index.mjs';
import {createFamilyVehicleFeed,createPrivateFamilyRosterReader,familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {registeredOwner} from '../../site/city2d-registered-owner.js';
import {fleet,specialPermit} from '../../site/city2d-fleet.js';
import {catalog} from '../../site/city2d-catalog.js';
// Exact #997 privatePassenger classification, independent of write/drive modules.
export function privatePassenger(model){
 if(!Number.isSafeInteger(model)||model<0||!fleet[model]||specialPermit(model)||fleet[model][5]<1)return false;
 const style=fleet[model][4],spec=catalog[style];
 if(!spec)return ['sedan','compact','suv','wagon','van'].includes(style);
 return spec.group>=1&&spec.group<=5&&!['taxi','hail','ranger','flat'].includes(spec.kit);
}
const sources={
 readMember:(db,q)=>readFormalPopMember(db,q,formalPopDurableAuthority),
 readNpc:(db,q)=>readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority),
 vehicleInstanceId,registeredOwner,privatePassenger
};
export const readFormalFamilyVehicleFeed=createFamilyVehicleFeed(sources,familyVehicleReadAuthority);
export const readIndexedFamilyVehicleFeed=createFamilyVehicleFeed(sources,familyVehicleReadAuthority,indexedFamilyVehicleRead);
export const readIndexedPrivateFamilyRoster=createPrivateFamilyRosterReader(sources,familyVehicleReadAuthority,indexedFamilyVehicleRead);

export const readPrivateFormalFamilyRoster=createPrivateFamilyRosterReader(sources,familyVehicleReadAuthority);

export function createReviewedFamilyFeed(reviewMissing,authority){
 if(authority!==familyVehicleReadAuthority||typeof reviewMissing!=='function')return null;
 return createFamilyVehicleFeed({...sources,reviewMissing},authority,indexedFamilyVehicleRead);
}
