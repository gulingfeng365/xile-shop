// Server presence can block an occupied space. It can never establish
// ownership, confer parking rights or stand in for a motion receipt.
import {deliverySpace} from './world63-family-mobility-lookup.mjs';
import {FamilyOfferDeclined} from './world63-family-mobility-declined.mjs';
const x="json_extract(l.detail,'$.trip.motion.pose.x')",y="json_extract(l.detail,'$.trip.motion.pose.y')";
const inside=(a,b)=>`${a} BETWEEN s.x-s.r AND s.x+s.r AND ${b} BETWEEN s.y-s.r AND s.y+s.r
 AND (${a}-s.x)*(${a}-s.x)+(${b}-s.y)*(${b}-s.y)<=s.r*s.r`;
const clear=`NOT EXISTS(WITH spots(x,y,r) AS (
 SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]') FROM json_each(?))
 SELECT 1 FROM spots s CROSS JOIN society_presence p INDEXED BY society_nearby
 WHERE p.room='street' AND p.vehicle=1 AND p.actor IS NOT ? AND p.seen>=CAST(unixepoch('subsec')*1000 AS INTEGER)-2000
  AND ${inside('p.x','p.y')}
 UNION ALL SELECT 1 FROM spots s CROSS JOIN world63_family_vehicle_live_v1 l INDEXED BY world63_family_vehicle_traffic_scope_v1
 WHERE l.stage='driving' AND json_extract(l.detail,'$.binding.epochId')=? AND json_extract(l.detail,'$.binding.epochAt')=?
  AND l.vehicle_id IS NOT ? AND ${inside(x,y)})`;
export function clearVehicleBays(q,spots,own=null,actor=null){
 if(!Array.isArray(spots)||!spots.length||spots.length>2||spots.some(({pose:p,radius:r})=>
   !Number.isSafeInteger(p?.x)||!Number.isSafeInteger(p.y)||!Number.isFinite(r)||r<=0||r>1000))
  throw Error('泊位范围不可核验');
 return {sql:clear,bind:[JSON.stringify(spots.map(s=>[s.pose.x,s.pose.y,s.radius])),actor,q.epochId,q.epochAt,own]};
}
export async function marketBays(db,q,result,right){
 const {chosen:c,state}=result;
 const used=c.condition==='used'?state.districts[q.city]?.preowned?.find(v=>v.vehicleInstanceId===c.unitId):null;
 if(c.condition==='used'&&!used)throw new FamilyOfferDeclined('原车行库存已变化');
 const delivery=deliverySpace(q.world,q.city,c.model,used);
 if(!delivery||delivery.key!==c.delivery)throw new FamilyOfferDeclined('无原车行交车位');
 const fence=clearVehicleBays(q,[delivery,{pose:right.pose,radius:delivery.radius}]);
 const row=await db.prepare('SELECT '+fence.sql+' AS available').bind(...fence.bind).first();
 if(row?.available!==1)throw new FamilyOfferDeclined('交车位或停车位已占用');
 return fence;
}
