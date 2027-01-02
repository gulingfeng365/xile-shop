// Private transaction context shared by the exact two original owners and the single atomic consumer.
// No route, no user identity, no credentials, no deployment.
import {isOriginalAtomicMapOwner} from './world63-original-formal-map-authority-r1254.mjs';
import {isOriginalAtomicGateOwner} from './world63-original-official-release-coordinator.mjs';
export const originalMapReleaseAtomicAuthority=Symbol('private original joint map+release transaction owner');
const contexts=new WeakMap,usedMapCapsules=new WeakSet,usedGateCapsules=new WeakSet;
export function openOriginalMapReleaseTransactionContext({db,request,mapOwner,gateOwner,mapOwnerCapsule,gateCapsule},a){
 if(a!==originalMapReleaseAtomicAuthority||!db?.batch||!request||!isOriginalAtomicMapOwner(mapOwner)||!isOriginalAtomicGateOwner(gateOwner)||!mapOwnerCapsule||typeof mapOwnerCapsule!=='object'||!gateCapsule||typeof gateCapsule!=='object'||usedMapCapsules.has(mapOwnerCapsule)||usedGateCapsules.has(gateCapsule))return null;
 usedMapCapsules.add(mapOwnerCapsule);usedGateCapsules.add(gateCapsule);
 const ticket=Object.freeze({source:'opaque-original-map-release-transaction-context-v1'});
 contexts.set(ticket,Object.freeze({db,request,mapOwner,gateOwner,mapOwnerCapsule,gateCapsule}));return ticket;
}
export function readOriginalMapReleaseTransactionContext(x,a){return a===originalMapReleaseAtomicAuthority?contexts.get(x)??null:null}
export function closeOriginalMapReleaseTransactionContext(x,a){return a===originalMapReleaseAtomicAuthority&&contexts.delete(x)}
