import {national} from '../../site/city2d-grid.js';
import {readClock} from './worker.mjs';
import {readFormalProcessedClockContract} from './world63-formal-world-catchup.mjs';
export const familyDispatchAuthority=Symbol('approved family vehicle dispatch');
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const valid=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
export const version='EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,\'$.now\')=?)';
export const manifest=`EXISTS(SELECT 1 FROM world63_c38_allocation_manifest m
 WHERE m.manifest_id=? AND m.epoch_id=? AND m.epoch_at=? AND NOT EXISTS(
  SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id))`;
export async function readDispatchPin(env,manifestId,authority){
 if(authority!==familyDispatchAuthority||!national||!valid(manifestId)||
   env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1')return null;
 const c=await readFormalProcessedClockContract(env,{readClock});
 if(!c.ok||!c.readyForActualActivities||c.maxActualEventWorldMs!==c.processedWorldMs)return null;
 const {epochId,epochAt,worldVersion,processedWorldMs:worldMs}=c;
 if(!(await read(env.XILE_DB,'SELECT 1 ok WHERE '+manifest+' AND '+version,
  manifestId,epochId,epochAt,worldVersion,worldMs)))return null;
 return {epochId,epochAt,manifestId,worldVersion,worldMs,clockRunning:true,processedMs:worldMs,processedClock:c};
}
