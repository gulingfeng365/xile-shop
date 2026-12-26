import {openHospitality} from './world63-pop-hospitality-ledger.mjs';
import {hospitalitySceneActions} from './world63-pop-hospitality-bootstrap.mjs';
export function createHospitalityOwner(db){
 const motion=hospitalitySceneActions(db,6),meal=openHospitality(db),no=()=>({ok:false,formal:false,reason:'private-meal-action-unavailable'});
 return {
  async get(role){const s=await motion.get(role),v=await meal.view();return s?.ok&&v?.ok?{...v,scene:s.scene}:no()},
  async action(input,role){
   if(['start-commute','advance-commute','check-in','wait-for-shift'].includes(input?.action)){const s=await motion.action(input,role);if(!s?.ok)return s??no();const v=await meal.view();return v.ok?{...v,...s}:no()}
   const s=await meal.action(input,role);if(!s.ok)return s;const p=await motion.get(role);return p?{...s,scene:p.scene}:no();
  }
 }
}
