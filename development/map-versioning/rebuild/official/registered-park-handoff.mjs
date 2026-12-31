// Source-only bridge; the actual shared authority module is externalized
// by the candidate compiler for BOTH map host and society worker.
import {readReviewedMapParkingFoot as read} from './world63-reviewed-park-handoff.mjs';
import {combineStaticMotionFences,staticMotionContextFence} from '../../../society/world63-static-motion-release-adapter.mjs';
export {nativePositionObservation,commitNativePositionObservation,ordinarySeatRecoveryAvailable,mayStopOrdinaryCar,installRegisteredParkMap,reviewedMapFootSource,stagedParkingMapWitness,originalParkStillCurrent,readParkMapArrival} from './world63-reviewed-park-handoff.mjs';
export function readReviewedMapParkingFoot(env,user,command,person,clock,nativeContext) {
 return read(env,user,command,person,clock,nativeContext,{combineParkingFences:combineStaticMotionFences,parkingContextFence:staticMotionContextFence});
}
