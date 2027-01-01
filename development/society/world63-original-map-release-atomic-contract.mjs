// Private transaction context shared by the exact two original owners and the single atomic consumer.
// No route, no user identity, no credentials, no deployment.
import {isOriginalAtomicMapOwner} from './world63-original-formal-map-authority-r1254.mjs';
import {isOriginalAtomicGateOwner} from './world63-original-official-release-coordinator.mjs';
export const originalMapReleaseAtomicAuthority=Symbol('private original joint map+release transaction owner');
// The present original queue authority is external and has no verified native
// same-D1 revocation writer. A last asynchronous read cannot serialize a
// revocation with the map receipt. No caller flag, signed map certificate,
// recovery grant or private brand supplies this missing authority.
export const originalMapReleaseActivationBlockers=Object.freeze({
 source:'original-map-release-activation-prerequisites-v3',
 originalQueueRevocationsShareAtomicGate:false,
 originalQueueRevocationOwnerVerified:false,
 originalGrantRevocationReplayFenceVerified:false,
 readyForNativeInstallation:false
});
// Intentionally no input/setter/registration: only future reviewed original
// queue-owner source, verified real D1 identity and actual atomic proof can
// replace this source-only stop. In particular no arbitrary SQL is accepted.
export function originalMapReleaseQueueRevocationReady(){
 return originalMapReleaseActivationBlockers.originalQueueRevocationsShareAtomicGate===true&&
  originalMapReleaseActivationBlockers.originalQueueRevocationOwnerVerified===true&&
  originalMapReleaseActivationBlockers.originalGrantRevocationReplayFenceVerified===true&&
  originalMapReleaseActivationBlockers.readyForNativeInstallation===true;
}
const contexts=new WeakMap,usedMapCapsules=new WeakSet,usedGateCapsules=new WeakSet;
export function openOriginalMapReleaseTransactionContext({db,request,mapOwner,gateOwner,mapOwnerCapsule,gateCapsule},a){
 if(!originalMapReleaseQueueRevocationReady()||a!==originalMapReleaseAtomicAuthority||!db?.batch||!request||!isOriginalAtomicMapOwner(mapOwner)||!isOriginalAtomicGateOwner(gateOwner)||!mapOwnerCapsule||typeof mapOwnerCapsule!=='object'||!gateCapsule||typeof gateCapsule!=='object'||usedMapCapsules.has(mapOwnerCapsule)||usedGateCapsules.has(gateCapsule))return null;
 usedMapCapsules.add(mapOwnerCapsule);usedGateCapsules.add(gateCapsule);
 const ticket=Object.freeze({source:'opaque-original-map-release-transaction-context-v1'});
 contexts.set(ticket,Object.freeze({db,request,mapOwner,gateOwner,mapOwnerCapsule,gateCapsule}));return ticket;
}
export function readOriginalMapReleaseTransactionContext(x,a){return a===originalMapReleaseAtomicAuthority?contexts.get(x)??null:null}
export function closeOriginalMapReleaseTransactionContext(x,a){return a===originalMapReleaseAtomicAuthority&&contexts.delete(x)}
