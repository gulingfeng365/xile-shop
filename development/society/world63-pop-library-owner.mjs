import {openLibrary} from './world63-pop-library-ledger.mjs';
import {librarySceneActions} from './world63-pop-library-bootstrap.mjs';
export function createLibraryOwner(db){
 const motion=librarySceneActions(db,5),library=openLibrary(db),no=()=>({ok:false,formal:false,reason:'private-library-action-unavailable'});
 return {
  async get(role){const s=await motion.get(role),v=await library.view(role);return s?.ok&&v?.ok?{...v,scene:s.scene}:no()},
  async action(input,role){
   if(['start-commute','advance-commute','check-in','wait-for-shift'].includes(input?.action)){const s=await motion.action(input,role);if(!s?.ok)return s??no();const v=await library.view(role);return v.ok?{...v,...s}:no()}
   const s=await library.action(input,role);if(!s.ok)return s;const p=await motion.get(role);return p?{...s,scene:p.scene}:no();
  }
 }
}
