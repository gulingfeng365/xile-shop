// Internal assembly only. The host supplies pinned source modules and
// independent domain owners. There is deliberately no HTTP or cron entry.
import {createNationalScheduler,nationalSchedulerAuthority,
 createNationalActivityRunner,nationalActivityAuthority} from './world63-national-scheduler.mjs';
import {createNationalWorkDispatch,nationalWorkDispatchAuthority} from './world63-national-work-dispatch.mjs';
import {createNationalRuralHomeReader,nationalRuralHomeAuthority} from './world63-national-rural-home.mjs';
import {createNationalWorkIntents,nationalWorkIntentAuthority} from './world63-national-work-intents.mjs';

import {nationalAssemblyAuthority} from './world63-national-life-binding.mjs';
export {nationalAssemblyAuthority,bindClockedNationalLife} from './world63-national-life-binding.mjs';
const readers={
 household:'readGeneratedNpcHousehold',daily:'scheduleFormalNpcDay',
 assessment:'evaluateFormalJobAssessmentBatch',funded:'createFormalFundedVacancyProviders',
 queue:'createIncrementalActivityQueue',directory:'createIncrementalDueDirectory',
 regional:'createFormalRegionalSweepProvider'
};

export function assembleNationalWork(env,modules,options,authority){
 if(authority!==nationalAssemblyAuthority||options?.enabled!==true||
    env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||
    env.WORLD63_DUAL_PHASE!=='cutover-v1'||!options.workOwners||
    !Object.entries(readers).every(([name,fn])=>typeof modules?.[name]?.[fn]==='function'))return null;
 // A configured active rural tenancy reader is an independent home
 // source. Never replace an explicit provider or retry a denial elsewhere.
 if(options.ruralHome?.enabled===true){
  if(options.workOwners.readVerifiedHome!==undefined)return null;
  const rural=createNationalRuralHomeReader(env,options.ruralHome,nationalRuralHomeAuthority);
  if(!rural)return null;
  const providers={...options.workOwners,readVerifiedHome:rural.readVerifiedHome};
  // Retain live enablement and clock/access revocations on the original
  // host options instead of snapshotting a stale permission.
  options=Object.create(options,{workOwners:{value:providers}});
 }
 const scheduler=createNationalScheduler(env,modules,options,nationalSchedulerAuthority);
 const work=createNationalWorkIntents(env,modules,options.workOwners,nationalWorkIntentAuthority);
 if(!scheduler||!work)return null;
 // Surface evidence is optional and is never an approval for movement.
 // Use the same processed clock for regional checks and queue inspection.
 const m=options.motionOwners;
 const regional=m&&['readMotionContext','readRegionalCoverage','verifyRegionalCoverage','verifyRegionalLease']
  .every(k=>typeof m[k]==='function')?modules.regional.createFormalRegionalSweepProvider({
   ...m,readProcessedClock:readSchedulerClock,now:options.now??Date.now
  }):null;
 // Independent explicit opt-in. There is no fallback from a missing
 // approval reader or owner to a planner, synthetic role or generic write.
 const dispatch=options.attendanceOwners?.enabled===true?
  createNationalWorkDispatch(env,scheduler,options.attendanceOwners,nationalWorkDispatchAuthority):null;
 const activity=createNationalActivityRunner(env,scheduler,options.activityOwners,nationalActivityAuthority);
 return Object.freeze({scheduler,work,regional,activity,dispatch});
}
