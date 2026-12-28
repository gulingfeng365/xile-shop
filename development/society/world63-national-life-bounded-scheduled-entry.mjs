// Dedicated owner source-only overlay: exact original worker remains an
// unchanged module. Default existing public read/queue behavior unchanged.
import original,{stepOfficialLife,NationalLifeHouseholds} from './national-life-official-owner.mjs';
import {runBoundedNationalLifeSchedule} from './world63-national-life-bounded-schedule.mjs';
export {NationalLifeHouseholds};
export default {...original,async scheduled(event,env,ctx){
 if(env.WORLD63_NATIONAL_LIFE_QUEUE!=='disabled')return original.scheduled(event,env,ctx);
 const r=await runBoundedNationalLifeSchedule(env,stepOfficialLife);
 if(!r.ok&&!['disabled','clock-unavailable','clock-changed','busy','historical-model-scope-expired','historical-model-clock-unavailable'].includes(r.code))throw Error('national life: '+r.code);
 return r;
}};
