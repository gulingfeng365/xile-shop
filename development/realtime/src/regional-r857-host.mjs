// Private assembly seam for the packed official Worker owner. No public route,
// binding, migration, automatic collection, or activation is introduced here.
// The host supplies the exact existing authenticated role and processed-clock
// readers from its packed build; browser fields are never forwarded.
import {createRegionalReadinessOwner,regionalReadinessAuthority} from './regional-readiness.mjs';
import {createRegionalPartialReader} from './regional-positive-source-subsets.mjs';
import {createFormalStationaryOwner} from './regional-formal-stationary-source.mjs';
export function createRegionalR857Host({readFormalMotionContext,formalMotionAuthority,readCurrentRoleAuthority,readCommittedProcessedClock,pins=[],providers=[],formalStationarySourceHash=null,blocker=null,pedestrianRoadPlace=null,verifyFamilyCabin,readOwnRegisteredObservation,collectSourceFrames,verifyMotionOwner,projectRegisteredParkedHull,wall=Date.now}={}){
 if(typeof readFormalMotionContext!=='function'||typeof readCurrentRoleAuthority!=='function'||typeof readCommittedProcessedClock!=='function'||typeof formalMotionAuthority!=='symbol')throw Error('original packed owner readers required');
 const readMotionContext=async(env,uid)=>{
  const identity=await readCurrentRoleAuthority(env,uid);
  if(!identity)return null;
  // The original private role source owns UID/CID/generation verification.
  return readFormalMotionContext(env,uid,identity,formalMotionAuthority);
 };
 let formalStationary=null;
 if(formalStationarySourceHash!==null){
  if(typeof blocker!=='function'||typeof pedestrianRoadPlace!=='function')throw Error('original formal map legal point owner required');
  formalStationary=createFormalStationaryOwner({sourceHash:formalStationarySourceHash,readMotionContext,wall,legalPoint:(ctx,p)=>{const tile=ctx.map.at(...p);return !!tile&&!tile.lake&&!tile.water&&!tile.network?.tunnel&&!blocker('street',...p,ctx.map,true)&&pedestrianRoadPlace(tile,...p)!=='road'}});
  if(providers.some(p=>p.category===formalStationary.category)||pins.some(p=>p.category===formalStationary.category))throw Error('duplicate formal source owner');
  providers=[...providers,formalStationary];pins=[...pins,{category:formalStationary.category,sourceOwner:formalStationary.sourceOwner,sourceHash:formalStationary.sourceHash}];
 }
 const owner=createRegionalReadinessOwner({pins,providers,readMotionContext,readProcessedClock:readCommittedProcessedClock,wall,collectSourceFrames,verifyMotionOwner,projectRegisteredParkedHull,partialReader:createRegionalPartialReader({verifyFamilyCabin,readOwnRegisteredObservation,wall})});
 return Object.freeze({
  inspect:env=>owner.inspect(env,regionalReadinessAuthority),
  reviewFamilyTraffic:(env,input)=>owner.reviewFamilyTraffic(env,input,regionalReadinessAuthority),
  readPositive:(env,input)=>owner.readPositive(env,input,regionalReadinessAuthority),
  acquireGeneratedFoot:(env,input)=>owner.acquireGeneratedFoot(env,input,regionalReadinessAuthority),
  formalStationary,coordinator:owner.coordinator
 });
}
