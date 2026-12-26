// Opt-in for an explicitly isolated pilot only. V1 default is unchanged.
// Coordinates are the existing civilianWorkstation first-floor painted feet
// in site/city2d-routine.js. They are not new map objects or service counters.
import {civicWorksite} from './world63-occupation-duty-scene.mjs';
import {blocker} from '../../site/city2d-geometry.js';
export const multiSceneVersion='private-pop-scene-multirole-v2';
const mode='isolated-nonplayer-v1';
export function roleWorkstation(map,site,roleKey){
 const p=civicWorksite(map,site),i=/^base:([0-4])$/.exec(roleKey)?.[1];
 if(!p||site.floor!==1||i===undefined)return null;
 const at=[[site.sector===5?359:420,153],[107,244],[704,244],[107,297],[704,297]][Number(i)];
 return blocker(p.room,at[0],at[1],map,true)?null:{source:'mapped-role-workstation-v2',room:p.room,position:at};
}
export async function readMultiSceneConfig(db,scope){
 if(!db?.prepare||scope?.mode!==mode||!scope.epoch?.startsWith('synthetic.'))return null;
 try{const r=await db.prepare(`SELECT c.* FROM pop_pilot_scene_v2_config c WHERE c.pilot_id=? AND c.epoch=? AND c.version=?
 AND (SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=c.pilot_id AND epoch=c.epoch AND mode='isolated-nonplayer-v1')
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))`).bind(scope.pilotId,scope.epoch,multiSceneVersion).first();
 return r&&Number.isSafeInteger(r.capacity)&&r.capacity>=3&&r.capacity<=5?{capacity:r.capacity,employerId:r.employer_id}:null;
 }catch{return null}
}
