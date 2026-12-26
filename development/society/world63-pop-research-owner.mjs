import {openResearch} from './world63-pop-research-ledger.mjs';
import {researchSceneActions} from './world63-pop-research-bootstrap.mjs';
export function createResearchOwner(db){
 const motion=researchSceneActions(db,5),research=openResearch(db),no=()=>({ok:false,formal:false,reason:'private-research-action-unavailable'});
 return {
  async get(role){const s=await motion.get(role),v=await research.view(role);return s?.ok&&v?.ok?{...v,scene:s.scene}:no()},
  async action(input,role){
   if(['start-commute','advance-commute','check-in','wait-for-shift'].includes(input?.action)){const s=await motion.action(input,role);if(!s?.ok)return s??no();const v=await research.view(role);return v.ok?{...v,...s}:no()}
   const s=await research.action(input,role);if(!s.ok)return s;const p=await motion.get(role);return p?{...s,scene:p.scene}:no();
  }
 }
}
