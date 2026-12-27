import {existingWorld63,validWorld63} from './world63-boundary.mjs';
import {fixedWorkers,shiftMs,towns} from '../../site/city2d-jobs.js';

// The shared entry may opt an existing national society into NPC routines
// only. The separate owner rollout has different ledgers and admissions.
// Neither a request field nor a trial cookie can grant either capability.
export const signedCityLife='npc-v1';
export function cityLifeMode(env,row,trial){
 if(env[existingWorld63]||towns.length!==63)return false;
 const s=row.state;
 if(trial)return !s?.cityLife?.channel&&(!s||validWorld63(s));
 if(env.SOCIETY!=='enabled'||env.SOCIETY_CITY_LIFE!==signedCityLife||!row.version||
    !validWorld63(s)||!Array.isArray(s.npcs)||s.npcs.length<fixedWorkers||
    (s.cityLife&&s.cityLife.channel!==signedCityLife))return false;
 return signedCityLife;
}

// Preserve balances, leases, news, contacts and completed visits. Pending
// appointments cannot jump across a period when the feature was disabled.
export function suspendCityLife(s,at){
 const life=s.cityLife;
 if(life?.channel!==signedCityLife||life.suspendedAt!=null)return false;
 life.suspendedAt=at;
 for(const {city} of Object.values(life.districts)){
  for(const n of s.npcs.slice(city*60,city*60+60)){
   if(n.plan){delete n.plan.phone;delete n.plan.meeting}
   const b=n.phone?.booking;
   if(b?.status==='sent'||b?.status==='accepted'){
    b.status='cancelled';b.expires=at;
   }
  }
 }
 return true;
}

export function startCityLife(s,at){
 const life=s.cityLife??={channel:signedCityLife,districts:{},startedAt:at};
 if(life.suspendedAt==null)return;
 const gap=s.tick-Math.floor(life.suspendedAt/shiftMs);
 for(const d of Object.values(life.districts))for(const v of d.venues){
  if(v.contract?.due!=null)v.contract.due+=gap;
  if(v.relist!=null)v.relist+=gap;
 }
 delete life.suspendedAt;
}
