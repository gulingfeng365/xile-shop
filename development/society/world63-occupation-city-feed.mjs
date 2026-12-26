import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readCityOccupationSummary} from './world63-occupation-city-summary.mjs';

// The occupation summary is aggregate only. Keep the normal authenticated
// character boundary; tie the actor check, world version and reset epoch to
// the same read. An epoch reset or concurrent save rejects the projection.
export async function readAuthorizedOccupationCity(db,{uid,city,version,processedMs}={}){
 if(typeof uid!=='string'||!uid||!Number.isSafeInteger(version)||version<=0||
    !Number.isSafeInteger(processedMs)||processedMs<0)return null;
 try{
  const actor=await db.prepare(`SELECT 1 AS admitted FROM society_world h WHERE singleton=1
   AND version=? AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2
   AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND json_type(body)='object')`)
   .bind(version,processedMs,uid).first();
  if(actor?.admitted!==1)return null;
  const epoch=await readWorld63Epoch(db);
  if(!epoch)return null;
  const result=await readCityOccupationSummary(db,{epochId:epoch.request_id,expectedVersion:version,city});
  if(!result?.ok||result.epochId!==epoch.request_id||result.epochAt!==epoch.world_ms||result.worldVersion!==version)return null;
  // The summary uses a one-statement snapshot. Recheck the same actor/head
  // now to reject a reset with reused version, or a save during the reads.
  const check=await db.prepare(`SELECT 1 AS admitted FROM society_world h WHERE singleton=1
   AND version=? AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2
   AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND json_type(body)='object')
   AND EXISTS(SELECT 1 FROM (
    SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
    AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
     (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
   ) canonical_epoch WHERE request_id=? AND world_ms=?)`)
   .bind(version,processedMs,uid,epoch.request_id,epoch.world_ms).first();
  return check?.admitted===1?{...result,asOfWorldMs:processedMs}:null
 }catch{return null}
}
