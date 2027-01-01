// Private read adapter for the registered-car owner. An asset's parked
// position is not the driver's position. No HTTP route or movement grant.
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>natural(n)&&n>0;
const text=s=>typeof s==='string'&&s.length>0&&s.length<=256;
const digest=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const sql=`SELECT p.revision actorRevision,json_extract(p.body,'$.caravan') car,
 r.request_id requestId,r.command command,r.delta delta,r.version eventVersion,r.world_ms worldMs
 FROM society_entities p JOIN society_receipts r ON r.actor=p.entity_id AND
 r.request_id=json_extract(p.body,'$.caravan.vehicleParking.footHead.receiptId')
 WHERE p.kind='people' AND p.entity_id=?1 AND json_extract(p.body,'$.cid')=?2
 AND coalesce(json_extract(p.body,'$.generation'),1)=?3 AND p.revision=?4
 AND NOT EXISTS (SELECT 1 FROM society_receipts n WHERE n.actor=p.entity_id AND n.version>r.version AND (CASE WHEN json_valid(n.command) THEN
 CASE WHEN json_extract(n.command,'$.request')=n.request_id AND n.world_ms>=r.world_ms AND
 ((json_extract(n.command,'$.type')='shop' AND n.delta<0) OR
 (json_extract(n.command,'$.type') IN ('divideMeal','eat','eatServing') AND n.delta=0)) THEN 0 ELSE 1 END ELSE 1 END)=1)
 LIMIT 1`;
function parsed(raw){try{return JSON.parse(raw)}catch{return null}}
// A caller must already open the authenticated original role. Return only
// that role's last committed *park* egress, and never either the browser's
// position, the vehicle centre, an old egress after an unproved/nonneutral action, a
// rail-origin parking-foot head, a nearby parking bay or an in-motion feed.
export async function readRegisteredParkExit(db,actor){
 if(!db?.prepare||!text(actor?.user)||!digest(actor.scope)||!text(actor.cid)||!positive(actor.generation)||
    !text(actor.epochId)||!natural(actor.epochAt)||!positive(actor.revision))return null;
 const row=await db.prepare(sql).bind(actor.user,actor.cid,actor.generation,actor.revision).first();
 if(!row||row.actorRevision!==actor.revision||!positive(row.eventVersion)||row.eventVersion>actor.revision||
    !text(row.requestId)||row.delta!==0||!natural(row.worldMs)||row.worldMs<actor.epochAt)return null;
 const car=parsed(row.car),command=parsed(row.command),p=car?.vehicleParking,h=p?.footHead;
 if(!text(car?.vehicleInstanceId)||!text(car.plate)||!natural(car.purchased)||!natural(car.model)||!natural(car.city)||
    !p||p.status!=='parked'||!['marked-street','depot'].includes(p.kind)||!text(p.key)||p.pickup||
    !positive(p.revision)||p.at!==row.worldMs||h?.seq!==0||!point(h.position)||!natural(h.realMs)||
    h.parkingRevision!==p.revision||h.receiptId!==row.requestId||h.epochId!==actor.epochId||
    h.epochAt!==actor.epochAt||!digest(h.topologyHash)||
    h.title!==JSON.stringify([actor.cid,actor.generation,car.vehicleInstanceId,car.plate,car.purchased,car.model,car.city])||
    command?.type!=='vehicleParking'||command.op!=='park'||command.request!==row.requestId||
    command.scope!==actor.scope||command.plate!==car.plate||command.purchased!==car.purchased)return null;
 // Deliberately not a readArrival() proof: native topology is not the
 // reviewed map pin and a wall timestamp is not its motion clock.
 return {source:'original-registered-parking-egress',receiptId:row.requestId,receiptVersion:row.eventVersion,
   vehicleId:car.vehicleInstanceId,parkingRevision:p.revision,epochId:actor.epochId,epochAt:actor.epochAt,
   topologyHash:h.topologyHash,position:[...h.position],authorizesMapHandoff:false};
}
