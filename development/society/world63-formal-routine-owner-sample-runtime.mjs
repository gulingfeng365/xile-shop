// No default deployment: trusted existing worker host must supply actual regional
// swept evidence owner and separately approved sample scope.
import {createFormalRegionalSweepProvider} from './world63-formal-regional-sweep-provider.mjs';
import {createRoutineOwnerSample} from './world63-formal-routine-owner-sample.mjs';
import {createCommittedLocalSceneReader,committedLocalSceneAuthority} from './world63-pop-committed-local-scene.mjs';
import {createFormalPopulationStateInitializer,formalPopulationStateAuthority} from './world63-pop-initial-simulation-state.mjs';
import {createFormalPopulationActivityScheduler} from './world63-pop-national-daily-activity.mjs';
export function createRoutineOwnerSampleRuntime({c38,readRegionalCoverage,verifyRegionalCoverage,verifyRegionalLease,...host}={}){
 const state=createFormalPopulationStateInitializer({c38,readApprovedInitializationScope:async()=>null});
 const activityScheduler=createFormalPopulationActivityScheduler({readInitializedPartition:(env,q)=>state.readInitializedPartition(env,q,formalPopulationStateAuthority),readPopulationState:(env,q)=>state.readState(env,q,formalPopulationStateAuthority)});
 const regional=createFormalRegionalSweepProvider({readMotionContext:host.readMotionContext,readProcessedClock:host.readProcessedClock,readRegionalCoverage,verifyRegionalCoverage,verifyRegionalLease,now:host.now??Date.now});
 return createRoutineOwnerSample({...host,...regional,committedSceneReader:createCommittedLocalSceneReader({c38}),committedLocalSceneAuthority,activityScheduler});
}
export {createFormalRegionalSweepProvider} from './world63-formal-regional-sweep-provider.mjs';
export {createRoutineOwnerSample,routineSampleScopeDigest,parseRoutineSampleScope,routineSampleFeed} from './world63-formal-routine-owner-sample.mjs';
