import {createPopulationLifecycleClockGateway,populationLifecycleOperatorRole} from './world63-occupation-lifecycle-clock-gateway.mjs';
export async function fetchWorld63PopulationLifecyclePilot(request,env,authorize){
 return createPopulationLifecycleClockGateway({authorize:async(r,e)=>{
  const uid=await authorize(r,e);
  return typeof uid==='string'&&uid===e.WORLD63_POP_LIFECYCLE_UID?{uid,role:populationLifecycleOperatorRole,authenticated:true}:null;
 }})(request,env);
}
