import {farmTrialConfig} from './farm-trial.mjs';
import {indoorFarmTrialId,outdoorFarmTrial} from '../../site/city2d-farm-sites.js';

const natural=n=>Number.isSafeInteger(n)&&n>=0;

// An owner-only view of an already persisted crop in the formal world.
// The caller supplies the actor selected by validated session, never by query
// or a client location. No ownership grant, placement or inventory mutation.
export function readOfficialFarm(state,uid,authority){
 if(!authority?.ok||authority.uid!==uid||!Object.hasOwn(state?.people??{},uid)||
    !natural(authority.clock?.worldMs)||typeof authority.clock.paused!=='boolean'||
    !natural(state.now)||state.now!==authority.world?.processedMs||state.now>authority.clock.worldMs)
  return null;
 const result={source:'official-farm-read',worldMs:authority.clock.worldMs,
  paused:authority.clock.paused,plot:null,site:null};
 const saved=state.people[uid]?.farmTrial;
 if(saved==null)return {...result,status:'empty'};
 if(typeof saved!=='object'||Array.isArray(saved))return {...result,status:'unavailable'};
 const {startedAt,readyAt}=saved,site=Object.hasOwn(saved,'site')?saved.site:indoorFarmTrialId;
 if(![indoorFarmTrialId,outdoorFarmTrial.id].includes(site)||!natural(startedAt)||!natural(readyAt)||
    startedAt>state.now||readyAt-startedAt!==farmTrialConfig.cropMs)
  return {...result,status:'unavailable'};
 return {...result,status:'recorded',plot:{startedAt,readyAt},site}
}
