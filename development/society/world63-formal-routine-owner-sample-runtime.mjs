// No default deployment: trusted existing worker host must supply actual regional
// swept evidence owner and separately approved sample scope.
import {createRoutineOwnerSample} from './world63-formal-routine-owner-sample.mjs';
import {createCommittedLocalSceneReader,committedLocalSceneAuthority} from './world63-pop-committed-local-scene.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler} from './world63-pop-national-daily-activity.mjs';
export function createRoutineOwnerSampleRuntime({c38,...host}={}){
 const state=createFormalPopulationStateInitializer({c38,readApprovedInitializationScope:async()=>null});
 const activityScheduler=createFormalPopulationActivityScheduler({readInitializedPartition:(env,q)=>state.readInitializedPartition(env,q,formalPopulationStateAuthority),readPopulationState:(env,q)=>state.readState(env,q,formalPopulationStateAuthority)});
 return createRoutineOwnerSample({...host,committedSceneReader:createCommittedLocalSceneReader({c38}),committedLocalSceneAuthority,activityScheduler});
}
export {createRoutineOwnerSample,routineSampleScopeDigest,parseRoutineSampleScope,routineSampleFeed} from './world63-formal-routine-owner-sample.mjs';
