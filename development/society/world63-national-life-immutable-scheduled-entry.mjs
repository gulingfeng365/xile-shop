// Only one original lease-protected batch per current cron. Preserve exact
// historical owner, strict/default/expiry and public read/queue behavior.
import original,{stepOfficialLife,NationalLifeHouseholds} from './national-life-official-owner.mjs';
import {stepWithImmutableNationalLifeReads} from './world63-national-life-immutable-read-window.mjs';
export {NationalLifeHouseholds};
export default {...original,async scheduled(event,env,ctx){
 if(env.WORLD63_NATIONAL_LIFE_QUEUE!=='disabled')return original.scheduled(event,env,ctx);
 const r=await stepWithImmutableNationalLifeReads(env,stepOfficialLife);
 if(!r.ok&&!['disabled','clock-unavailable','clock-changed','busy','historical-model-scope-expired','historical-model-clock-unavailable'].includes(r.code))throw Error('national life: '+r.code);
 return r;
}};
