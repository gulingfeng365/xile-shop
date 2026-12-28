// Private assembly seam for the packed official Worker owner. No public route,
// binding, migration, automatic collection, or activation is introduced here.
// The host supplies the exact existing authenticated role and processed-clock
// readers from its packed build; browser fields are never forwarded.
import {createRegionalReadinessOwner,regionalReadinessAuthority} from './regional-readiness.mjs';
import {createRegionalPartialReader} from './regional-positive-source-subsets.mjs';
import {createFormalStationaryOwner} from './regional-formal-stationary-source.mjs';
import {createOrdinaryAccountedReader} from './regional-ordinary-accounted-subset.mjs';
export function createRegionalR857Host({readFormalMotionContext,formalMotionAuthority,readCurrentRoleAuthority,readCommittedProcessedClock,pins=[],providers=[],formalStationarySourceHash=null,blocker=null,pedestrianRoadPlace=null,verifyFamilyCabin,readOwnRegisteredObservation,verifyBusFootOwner,collectSourceFrames,verifyMotionOwner,projectRegisteredParkedHull,wall=Date.now}={}){
 if(typeof readFormalMotionContext!=='function'||typeof readCurrentRoleAuthority!=='function'||typeof readCommittedProcessedClock!=='function'||typeof formalMotionAuthority!=='symbol')throw Error('original packed owner readers required');
 const readMotionContext=async(env,uid)=>{
  const identity=await readCurrentRoleAuthority(env,uid);
  if(!identity)return null;
  // The original private role source owns UID/CID/generation verification.
  return readFormalMotionContext(env,uid,identity,formalMotionAuthority);
 };
 const legalPoint=typeof blocker==='function'&&typeof pedestrianRoadPlace==='function'?(ctx,p)=>{const tile=ctx.map.at(...p);return !!tile&&!tile.lake&&!tile.water&&!tile.network?.tunnel&&!blocker('street',...p,ctx.map,true)&&pedestrianRoadPlace(tile,...p)!=='road'}:null;
 const ordinary=legalPoint?createOrdinaryAccountedReader({readMotionContext,legalPoint,verifyBusFootOwner,wall}):null;
 let formalStationary=null;
 if(formalStationarySourceHash!==null){
  if(!legalPoint)throw Error('original formal map legal point owner required');
  formalStationary=createFormalStationaryOwner({sourceHash:formalStationarySourceHash,readMotionContext,wall,legalPoint});
  if(providers.some(p=>p.category===formalStationary.category)||pins.some(p=>p.category===formalStationary.category))throw Error('duplicate formal source owner');
  providers=[...providers,formalStationary];pins=[...pins,{category:formalStationary.category,sourceOwner:formalStationary.sourceOwner,sourceHash:formalStationary.sourceHash}];
 }
 const owner=createRegionalReadinessOwner({pins,providers,readMotionContext,readProcessedClock:readCommittedProcessedClock,wall,collectSourceFrames,verifyMotionOwner,projectRegisteredParkedHull,partialReader:createRegionalPartialReader({verifyFamilyCabin,readOwnRegisteredObservation,wall})});
 async function readOrdinaryAccounted(env,{observerUid,rect}={}){
  try{if(!ordinary||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isSafeInteger))return null;
   const [ctx,clock]=await Promise.all([readMotionContext(env,observerUid),readCommittedProcessedClock(env)]);
   if(!ctx||ctx.uid!==observerUid||ctx.clockRunning!==true||clock?.source!=='formal-committed-processed-clock-v1'||clock.ok!==true||clock.paused!==false||clock.readyForActualActivities!==true||ctx.epochId!==clock.epochId||ctx.epochAt!==clock.epochAt||ctx.worldVersion!==clock.worldVersion||ctx.processedMs!==clock.processedWorldMs)return null;
   const scope={epochId:ctx.epochId,epochAt:ctx.epochAt,worldVersion:ctx.worldVersion,worldMs:ctx.processedMs,city:ctx.resolveCity?.([(rect[0]+rect[2])/2,(rect[1]+rect[3])/2]),topologyHash:ctx.topologyHash,clockRevision:clock.clockRevision};
   return ordinary.inspect(env,{scope,rect,observerUid},regionalReadinessAuthority)
  }catch{return null}
 }
 return Object.freeze({
  readOrdinaryAccounted,
  inspect:env=>owner.inspect(env,regionalReadinessAuthority),
  reviewFamilyTraffic:(env,input)=>owner.reviewFamilyTraffic(env,input,regionalReadinessAuthority),
  readPositive:(env,input)=>owner.readPositive(env,input,regionalReadinessAuthority),
  acquireGeneratedFoot:(env,input)=>owner.acquireGeneratedFoot(env,input,regionalReadinessAuthority),
  formalStationary,coordinator:owner.coordinator
 });
}
