// One external ESM for the *actual* reviewed map runtime and existing society
// writer/model. When packed, both must import exactly this instance. This
// entry does not independently open a map, world, D1, clock or auth session.
import {createBusinessSceneReader} from './business-scene-proof.mjs';
import {installReviewedSchoolSceneProvider} from '../../../society/world63-school-scene-atomic-candidate.mjs';
export {schoolSceneCommand,validSchoolOpening,readSchoolSceneCandidate,schoolLocationEquivalent} from '../../../society/world63-school-scene-atomic-candidate.mjs';
export {createBusinessSceneReader};
export function registerReviewedSchoolSceneProvider(db,{asset,pin,bundleDigest,releaseDigest,activeRelease,open,contracts}){
 // The production shared artifact is expressly school-only. Even if a caller
 // supplies market data, it is not passed to the reader or exposed as proof.
 const schoolContracts={...contracts,market:undefined};
 return installReviewedSchoolSceneProvider(db,{asset,pin,bundleDigest,releaseDigest,activeRelease},async(nativeEnv,user,expected,command)=>{
  if(nativeEnv?.XILE_DB!==db||activeRelease()!==releaseDigest||command?.type!=='school'||!['attend','practice'].includes(command.op))return null;
  const {view,openActor}=await open();
  const reader=createBusinessSceneReader({view,openActor,activeRelease,contracts:schoolContracts});
  return reader.readCurrent(nativeEnv,{user,pin,action:'pose',bundleDigest,releaseDigest},expected,command);
 });
}
// Never displace an existing original receipt fence if another guard also
// applies. Both conditions must hold in the one original receipt statement.
export function combineSchoolFence(original,school){
 if(!original)return school;if(!school)return original;
 if(typeof original.sql!=='string'||typeof school.sql!=='string'||!Array.isArray(original.bind)||!Array.isArray(school.bind))throw Error('school receipt fence invalid');
 return {sql:'('+original.sql+') AND ('+school.sql+')',bind:[...original.bind,...school.bind]};
}
