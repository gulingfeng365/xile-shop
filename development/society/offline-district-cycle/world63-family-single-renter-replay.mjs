// Specialized #994 one-person rental separation. Do not copy the market,
// rent charge, legal allocation, membership transition or residence owner.
// Revalidate the existing read-only pre-commit proof and confirm the existing
// atomic receipt, then hand minimal evidence to the existing family replay.
import {createIsolatedFamilyOwnerReplay,familyOwnerReplayAuthority} from './world63-family-lifecycle.mjs';
import {revalidateTypedNpcTenancy,verifyTypedNpcTenancyReceipt,typedNpcTenancyAuthority as T} from '../world63-typed-npc-tenancy-proof.mjs';
export const singleRenterReplayAuthority=Symbol('trusted isolated committed single-renter separation reader');
const N=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const K=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x&&!/[\u0000-\u001f]/.test(x);
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fail=()=>({ok:false,code:'committed-single-renter-evidence-unavailable',formal:false});
function closed(){return Object.freeze({available:false,replay:async()=>fail()})}
async function bindBundle(input,scope){
 const x=structuredClone(input);
 // Reader supplies the actual immutable pre-commit inputs and committed
 // journal receipt from their owner stores, not a current quote or request.
 if(!exact(x,['record','prepared','preCommit','receipt','currentOccupancy'])||
    x.record?.proof?.singleRenter!==undefined)return null;
 const record=structuredClone(x.record),e=record.event,p=x.prepared?.payload,r=x.receipt,o=x.currentOccupancy;
 if(!e||e.type!=='form'||e.synthetic!==true||e.formal!==false||
   e.epochId!==scope.epochId||e.epochAt!==scope.epochAt||e.sourceRef!==scope.eventRef||
   e.members?.length!==1||e.housing?.currentTenure!=='renter'||e.consents?.length!==1||
   e.consents[0].cid!==e.members[0].cid||e.consents[0].generation!==e.members[0].generation||
   !p||p.epochId!==e.epochId||p.epochAt!==e.epochAt||p.cid!==e.members[0].cid||
   p.generation!==e.members[0].generation||p.householdId!==e.householdId||p.memberCount!==1||
   p.homeId!==e.housing.actualHome||p.district!==e.housing.district||p.verifiedBeds!==e.housing.actualBeds||
   !N(p.worldVersion,1)||!N(e.worldVersion,p.worldVersion+1)||!K(p.requestId)||
   !H(x.prepared.proofDigest)||!H(x.preCommit?.tenureSnapshot?.shardDigest))return null;
 // These are the actual, existing typed market and receipt verifiers.
 // Neither function performs a write or authorizes a move.
 const fresh=await revalidateTypedNpcTenancy(x.prepared,x.preCommit,T);
 if(fresh?.status!=='ready-for-isolated-atomic-writer-review'||fresh.proofDigest!==x.prepared.proofDigest)return null;
 const checked=await verifyTypedNpcTenancyReceipt(fresh,r,T);
 if(checked?.verified!==true||checked.leaseCount!==1||checked.writes!==0||checked.authorizesMove!==false||
    !K(checked.receiptId)||checked.requestId!==p.requestId)return null;
 // An atomically committed lease is NOT evidence of physically occupied
 // residence. Require a separate current owner observation linked to that
 // very lease, in the final household bundle's world version/time.
 if(!exact(o,['verified','committed','source','epochId','epochAt','worldVersion','worldMs','tick','cid','generation',
   'householdId','homeId','district','memberCount','tenure','verifiedBeds','completeRights','otherOccupancyCount',
   'leaseReceiptId','leaseProofDigest','untilTick','receiptId'])||
   o.verified!==true||o.committed!==true||o.source!=='owner-current-verified-renter-occupancy'||
   o.epochId!==e.epochId||o.epochAt!==e.epochAt||o.worldVersion!==e.worldVersion||o.worldMs!==e.processedWorldMs||
   !N(o.tick,p.tick)||o.cid!==p.cid||o.generation!==p.generation||o.householdId!==p.householdId||
   o.homeId!==p.homeId||o.district!==p.district||o.memberCount!==1||o.tenure!=='renter'||
   o.verifiedBeds!==p.verifiedBeds||o.completeRights!==true||o.otherOccupancyCount!==0||
   o.leaseReceiptId!==checked.receiptId||o.leaseProofDigest!==checked.proofDigest||
   o.untilTick!==p.untilTick||!N(o.untilTick,o.tick+1)||!K(o.receiptId)||o.receiptId===checked.receiptId)return null;
 const proof=record.proof;
 if(!Array.isArray(proof?.receipts)||!Array.isArray(proof?.transitions))return null;
 const lease=proof.receipts.find(r=>r.kind==='destination-lease'&&r.subject===e.householdId);
 const occupancy=proof.receipts.find(r=>r.kind==='destination-occupancy'&&r.subject===e.householdId);
 if(lease?.ref!==checked.receiptId||occupancy?.ref!==o.receiptId)return null;
 // No financial balances, provider details, raw lease inputs, escrow or
 // private owner records are persisted in this family projection.
 proof.singleRenter={contract:'world63-single-renter-evidence-v1',cid:p.cid,generation:p.generation,
   householdId:p.householdId,homeId:p.homeId,district:p.district,verifiedBeds:p.verifiedBeds,
   leaseRequestId:p.requestId,leaseReceiptId:checked.receiptId,leaseProofDigest:checked.proofDigest,
   preVacancyDigest:x.preCommit.tenureSnapshot.shardDigest,leaseWorldBefore:p.worldVersion,
   leaseWorldAfter:r.worldVersionAfter,leaseTick:p.tick,memberRevision:p.memberRevision,
   leaseUntilTick:p.untilTick,finalTick:o.tick,occupancyReceiptId:o.receiptId,authorizesMove:false};
 return record;
}
export function createIsolatedSingleRenterReplay({db,seed,readCommittedRenterSeparation}={},authority){
 if(authority!==singleRenterReplayAuthority||seed?.synthetic!==true||seed.formal!==false||
   typeof readCommittedRenterSeparation!=='function')return closed();
 return createIsolatedFamilyOwnerReplay({db,seed,async readCommittedLifecycleEvent(scope){
   // Reader is a trusted internal dependency. No wire caller can supply
   // proof details or invoke an existing market transaction here.
   return await bindBundle(await readCommittedRenterSeparation(scope),scope);
 }},familyOwnerReplayAuthority);
}
