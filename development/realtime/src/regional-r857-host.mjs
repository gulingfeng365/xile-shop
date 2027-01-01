// Private assembly seam for the packed official Worker owner. No public route,
// binding, migration, automatic collection, or activation is introduced here.
// The host supplies the exact existing authenticated role and processed-clock
// readers from its packed build; browser fields are never forwarded.
import {createRegionalReadinessOwner,regionalReadinessAuthority} from './regional-readiness.mjs';
import {createRegionalPartialReader} from './regional-positive-source-subsets.mjs';
export function createRegionalR857Host({readFormalMotionContext,formalMotionAuthority,readCurrentRoleAuthority,readCommittedProcessedClock,pins=[],providers=[],verifyFamilyCabin,readOwnRegisteredObservation,collectSourceFrames,verifyMotionOwner,projectRegisteredParkedHull,wall=Date.now}={}){
 if(typeof readFormalMotionContext!=='function'||typeof readCurrentRoleAuthority!=='function'||typeof readCommittedProcessedClock!=='function'||typeof formalMotionAuthority!=='symbol')throw Error('original packed owner readers required');
 const readMotionContext=async(env,uid)=>{
  const identity=await readCurrentRoleAuthority(env,uid);
  if(!identity)return null;
  // The original private role source owns UID/CID/generation verification.
  return readFormalMotionContext(env,uid,identity,formalMotionAuthority);
 };
 const owner=createRegionalReadinessOwner({pins,providers,readMotionContext,readProcessedClock:readCommittedProcessedClock,wall,collectSourceFrames,verifyMotionOwner,projectRegisteredParkedHull,partialReader:createRegionalPartialReader({verifyFamilyCabin,readOwnRegisteredObservation,wall})});
 return Object.freeze({
  inspect:env=>owner.inspect(env,regionalReadinessAuthority),
  reviewFamilyTraffic:(env,input)=>owner.reviewFamilyTraffic(env,input,regionalReadinessAuthority),
  readPositive:(env,input)=>owner.readPositive(env,input,regionalReadinessAuthority),
  acquireGeneratedFoot:(env,input)=>owner.acquireGeneratedFoot(env,input,regionalReadinessAuthority),
  coordinator:owner.coordinator
 });
}
