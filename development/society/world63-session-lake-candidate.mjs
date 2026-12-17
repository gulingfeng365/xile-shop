// Dormant consumer: only a private server simulation may supply motionAuthority.
// Session, character and clock identify the life to which independent motion
// evidence belongs. They neither put somebody in water nor prove motion.
import {readWorld63SceneAuthority} from './world63-scene-authority.mjs';
import {readState} from './storage.mjs';
import {stageWorld63LakeExposure} from './world63-lake-exposure-candidate.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';

const no=reason=>({applied:false,reason});
const sameActor=(a,b)=>a?.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation;
const sameEpoch=(a,b)=>a?.id===b.id&&a.at===b.at;

// No I/O writes and no HTTP registration. exposureId is selected by the
// internal owning operation. Never build an authority or derive an exposure
// from the request, the rendered scene or the presence/outfit tables.
export async function stageWorld63SessionLakeExposure(request,env,exposureId,motionAuthority){
 if(typeof motionAuthority?.lookup!=='function'||!motionAuthority.officialWorld)return no('no-trusted-path');
 const bound=await readWorld63SceneAuthority(request,env);
 if(!bound.ok)return no(bound.code);
 const {actor,epoch,clock,expectedVersion}=bound;
 let snapshot;
 try{snapshot=await readState(env.XILE_DB)}catch{return no('state-unavailable')}
 if(snapshot.version!==expectedVersion)return no('scene-authority-changed');
 if(snapshot.state?.now!==clock.worldMs)return no('world-head-unsynced');
 const persisted=Object.hasOwn(snapshot.state.people??{},actor.uid)?snapshot.state.people[actor.uid]:null;
 if(!persisted||persisted.cid!==actor.cid||(persisted.generation??1)!==actor.generation)
  return no('scene-authority-changed');

 // Same private evidence envelope as the parking scene seam. A stable
 // operation label prevents a receipt from another scene being reused here.
 const evidence=Object.freeze({
  eventId:exposureId,op:'lake-exposure',actor,epoch,clockRevision:clock.revision,expectedVersion
 });
 let proofRefusal;
 const proposal=await stageWorld63LakeExposure(snapshot,{exposureId,clock,policy:world63LifePolicy},{
  officialWorld:motionAuthority.officialWorld,
  async lookup(){
   // Routing hints to the private provider are not the returned evidence.
   // The provider must already have a witness for each matching field.
   const observed=await motionAuthority.lookup(evidence);
   if(!observed)return null;
   if(observed.eventId!==evidence.eventId||observed.op!==evidence.op||
      observed.clockRevision!==evidence.clockRevision||observed.expectedVersion!==evidence.expectedVersion){
    proofRefusal='mismatched-scene-receipt';
    return null
   }
   if(!sameActor(observed.actor,actor)||!sameEpoch(observed.epoch,epoch)){
    proofRefusal='proof-not-for-current-life';
    return null
   }
   const {kind,room,from,at,sequence,segments}=observed.motion??{};
   // A trace from the previous world cannot be relabeled with the newest
   // initialization ID. Its whole interval must belong to this epoch.
   if(!Number.isSafeInteger(from)||from<epoch.at){
    proofRefusal='proof-precedes-world-epoch';
    return null
   }
   return {kind,room,from,at,sequence,segments,exposureId:evidence.eventId,
    actor:actor.uid,cid:actor.cid,generation:actor.generation,worldVersion:expectedVersion,clockRevision:clock.revision}
  }
 });
 if(!proposal.applied)return proofRefusal?no(proofRefusal):proposal;

 // Revalidate the same live session and world after the asynchronous evidence
 // lookup. Time can advance in the same running revision; it never rescues a
 // stale world or earlier life. The eventual transaction still has to enforce
 // the fence at write time, not treat a staged proposal as a commit permit.
 const current=await readWorld63SceneAuthority(request,env);
 if(!current.ok)return no(current.code);
 if(!sameActor(actor,current.actor)||!sameEpoch(epoch,current.epoch)||
    current.expectedVersion!==expectedVersion||current.clock.revision!==clock.revision||
    current.clock.worldMs<clock.worldMs)return no('scene-authority-changed');
 // A receipt may retain this compact identity/operation/version envelope
 // but never the path or coordinates. It is for private transaction owners,
 // not a bearer token or a proof that a write ran.
 return {...proposal,receipt:Object.freeze({...proposal.receipt,command:JSON.stringify(evidence)}),
  fence:Object.freeze({actor,epoch,clockRevision:clock.revision})};
}
