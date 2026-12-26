// Private server adapter for a previously authenticated scene frame (#338).
// Only establishes who holds the exact instance at this head; a title is
// never a pose, a bay allocation, a physical handoff or a driving grant.
import {parseFleetPlate} from '../../site/city2d-fleet.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
export const vehicleInstanceId = id => typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const clean=s=>typeof s==='string'&&s.length>0&&s.length<=128&&!/\s/.test(s);
export async function readRegisteredVehicleKey(db,frame){
 const {actor,clock,expectedVersion,epoch}=frame??{};
 if(frame?.ok!==true||!clean(actor?.uid)||!clean(actor.cid)||!nat(actor.generation)||actor.generation<1||
    !nat(expectedVersion)||expectedVersion<1||!clean(epoch?.id)||!nat(epoch.at)||!nat(clock?.worldMs)||clock.paused!==false)return null;
 try{
  const row=await db.prepare(`WITH latest AS (
   SELECT request_id,command,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND
   ((request_id='national-initial-world.formal.v1' AND version=1) OR
   (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)
   SELECT json_extract(p.body,'$.caravan') AS title FROM society_world w CROSS JOIN latest e
   JOIN society_entities p ON p.kind='people' AND p.entity_id=? AND p.revision<=w.version
   WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND
   json_extract(w.body,'$.now')<=? AND e.command='initial-national-world' AND e.request_id=? AND e.world_ms=?
   AND json_extract(p.body,'$.cid')=? AND COALESCE(json_extract(p.body,'$.generation'),1)=?
   AND COALESCE(json_type(p.body,'$.generation'),'null') IN ('integer','null')
   AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')!='deceased' AND COALESCE(json_extract(p.body,'$.deceased'),0)=0
   AND COALESCE(json_type(p.body,'$.ride'),'null')='null'
   AND COALESCE(json_extract(p.body,'$.incident.stage'),'')!='dead'`).bind(
    actor.uid,expectedVersion,clock.worldMs,epoch.id,epoch.at,actor.cid,actor.generation).first();
  const caravan=JSON.parse(row?.title??'null');
  if(!vehicleInstanceId(caravan?.vehicleInstanceId))return null;
  const title=activeDepotTitle({me:{caravan},now:clock.worldMs},()=>true);
  if(!title||parseFleetPlate(title.plate)?.city!==title.city)return null;
  return Object.freeze({vehicleInstanceId:caravan.vehicleInstanceId,titleKey:title.key,
   city:title.city,model:title.model,tenure:Object.hasOwn(caravan,'rentedUntil')?'rental':'owned'});
 }catch{return null}
}
