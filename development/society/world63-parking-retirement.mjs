// Internal read model only: never parse requests into these proof fields.
// Receipt, compare-and-delete of exact claim, and registry disposition must
// commit together. Clock advance and title/insurance expiration are not proofs.
const key=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9:_-]{0,79}$/i.test(x);
const version=x=>Number.isSafeInteger(x)&&x>=0;
const deny=reason=>({ok:false,reason});
export function planParkingRetirement({claim,proof,custody,prior}={}){
 if(!proof||!['towed','returned','retired'].includes(proof.disposition)||
    !key(proof.eventId)||!key(proof.worldEpoch)||!key(proof.vehicleId)||!key(proof.bayId)||!version(proof.motionSequence)||
    !version(proof.occupancySequence))return deny('proof-required');
 const {eventId,worldEpoch,vehicleId,bayId,motionSequence,occupancySequence,disposition}=proof;
 const receipt={eventId,worldEpoch,vehicleId,bayId,motionSequence,occupancySequence,disposition};
 if(prior)return Object.keys(receipt).every(k=>receipt[k]===prior[k])?{ok:true,replay:true}:deny('conflicting-replay');
 if(!claim||claim.worldEpoch!==worldEpoch||claim.vehicleId!==vehicleId||claim.bayId!==bayId||
    claim.seq!==occupancySequence||motionSequence<=claim.seq)return deny('stale-claim');
 if(custody?.authorized!==true||custody.worldEpoch!==worldEpoch||custody.vehicleId!==vehicleId||
    custody.disposition!==disposition)return deny('no-authorized-custodian');
 const left=proof.source==='authoritative-motion-v1'&&proof.hullBeyondBay===true&&proof.priorHullVerified===true;
 const depot=proof.source==='authoritative-depot-check-in-v1'&&key(proof.depotId)&&custody.depotId===proof.depotId&&
    proof.oldBayClearVerified===true&&proof.vehicleUniquelyScanned===true;
 if(!left&&!depot)return deny('not-physically-removed');
 return {ok:true,release:{worldEpoch,vehicleId,bayId,seq:claim.seq},receipt}
}
