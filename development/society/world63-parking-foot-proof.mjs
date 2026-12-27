// Narrow internal proof reader, not a new movement grant. It only reuses an
// existing approved formal head/receipt belonging to this authenticated actor.
// Ordinary players without that authority retain their pre-existing gameplay.
import {readAuthority} from './authority-read.mjs';
import {staticMotionContextFence,combineStaticMotionFences} from './world63-static-motion-release-adapter.mjs';
export {staticMotionContextFence as parkingContextFence,combineStaticMotionFences as combineParkingFences};
import {formalMotionContextAuthority,readFormalMotionContext} from './world63-pop-formal-local-scene-feed.mjs';
import {formalMotionEncounterAuthority,readVerifiedFormalObserver} from './world63-formal-motion-encounter.mjs';
const int=n=>Number.isSafeInteger(n)&&n>=0,hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export async function readParkingFootProof(env,uid,{resume=false}={}){
 if(!env?.XILE_DB?.prepare||env.WORLD63_FORMAL_ENCOUNTER_ACTIVE!=='owner-approved-formal-encounter-v1'||typeof uid!=='string'||!uid)return null;
 let allowed;try{allowed=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE)}catch{return null}
 if(allowed?.uid!==uid||typeof allowed.cid!=='string'||!allowed.cid||!int(allowed.generation)||!hash(allowed.topologyHash))return null;
 const q=await readFormalMotionContext(env,uid,await readAuthority(env,uid),formalMotionContextAuthority);
 if(!q||q.actorCid!==allowed.cid||q.actorGeneration!==allowed.generation||q.epochId!==allowed.epochId||q.epochAt!==allowed.epochAt||q.topologyHash!==allowed.topologyHash)return null;
 // Preview is allowed only for the second, already issued permit recheck;
 // it never creates a new permit. The existing checked head must still match.
 const proof=await readVerifiedFormalObserver(env.XILE_DB,uid,q,formalMotionEncounterAuthority,resume===true);
 return proof&&q.staticMotionFence?{...proof,staticMotionFence:q.staticMotionFence}:proof
}
// Compare the exact head inside the existing atomic society receipt batch.
// If no row matches, the wrong version is supplied to its existing guard,
// forcing a full rollback (including entity changes) without a schema change.
export function parkingHeadFence(proof,expiresAtReal=null){
 if(!proof||!['server-owned-motion-receipt','server-owned-motion-preview'].includes(proof.source)||!Array.isArray(proof.position)||proof.position.length!==2||!proof.position.every(Number.isSafeInteger)||!int(proof.receiptRevision)||!hash(proof.topologyHash))throw Error('invalid parking proof fence');
 const old={sql:`EXISTS(SELECT 1 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.subject_kind=h.subject_kind AND r.subject_key=h.subject_key AND r.request_id=h.last_request WHERE h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=? AND h.epoch_id=? AND h.epoch_at=? AND h.topology_hash=? AND h.seq=? AND h.last_request=? AND h.x=? AND h.y=? AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.topology_hash=h.topology_hash AND r.x=h.x AND r.y=h.y)${expiresAtReal===null?'':' AND CAST(unixepoch(\'subsec\')*1000 AS INTEGER)<=?'}`,bind:[proof.uid,proof.actorCid,proof.actorGeneration,proof.epochId,proof.epochAt,proof.topologyHash,proof.receiptRevision,proof.receiptId,...proof.position,...(expiresAtReal===null?[]:[expiresAtReal])]};
 return combineStaticMotionFences(old,staticMotionContextFence(proof));
}
