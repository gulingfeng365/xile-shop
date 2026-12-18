// Keep an employee-private pointer to the same committed bank receipt.
// Never settle or replay a payment here.
import {shiftMs} from '../../site/city2d-jobs.js';
const limit=8;
const whole=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(s);
const allowedType=t=>t==='pay'||t==='cancel'||t==='quit';
export function keepOfficialPayEvidence(person,{command,before,amount,worldMs}){
 const type=command?.type;
 if(!allowedType(type)||type==='quit'&&command.settle!==true||
   !id(command.request)||!whole(amount)||amount===0||!whole(worldMs)||
   !whole(before?.firm)||!whole(before?.role)||before.done!==true||
   !whole(before.elapsed)||before.elapsed>shiftMs||!whole(before.escrow)||
   person?.work!==null)return;
 const full=before.elapsed===shiftMs;
 if(type==='pay'&&!full||amount!==Math.floor(before.escrow*before.elapsed/shiftMs))return;
 const old=Array.isArray(person.privatePaidShifts)?person.privatePaidShifts:[];
 const next={request:command.request,worldMs,firm:before.firm,role:before.role,amount};
 if(type!=='pay')Object.assign(next,{type,settlement:full?'full':'early'});
 person.privatePaidShifts=[next,...old.filter(p=>p?.request!==command.request)].slice(0,limit);
}
export async function readOfficialPayEvidence(db,actor,person,version){
 if(!whole(version)||!Array.isArray(person?.privatePaidShifts))return [];
 const entries=person.privatePaidShifts.slice(0,limit).filter(p=>id(p?.request)&&whole(p.worldMs)&&
  whole(p.firm)&&whole(p.role)&&whole(p.amount)&&p.amount>0&&
  (p.type===undefined&&p.settlement===undefined||
   (p.type==='cancel'||p.type==='quit')&&(p.settlement==='full'||p.settlement==='early')));
 if(!entries.length)return [];
 const {results}=await db.prepare(`SELECT DISTINCT json_extract(j.value,'$.firm') AS firm,
  json_extract(j.value,'$.role') AS role,r.world_ms AS worldMs,r.delta AS amountMinor,
  COALESCE(json_extract(j.value,'$.settlement'),'full') AS settlement,r.version
  FROM json_each(?1) j JOIN society_receipts r ON r.actor=?2 AND r.request_id=json_extract(j.value,'$.request')
  AND r.world_ms=json_extract(j.value,'$.worldMs') AND r.delta=json_extract(j.value,'$.amount')
  WHERE r.version<=?3 AND CASE WHEN json_valid(r.command) THEN
   json_extract(r.command,'$.type')=COALESCE(json_extract(j.value,'$.type'),'pay')
   AND (json_extract(r.command,'$.type')<>'quit' OR json_type(r.command,'$.settle')='true')
   ELSE 0 END
  ORDER BY r.version DESC LIMIT 8`).bind(JSON.stringify(entries),actor,version).all();
 return results.map(({firm,role,worldMs,amountMinor,settlement})=>({kind:'work.paid',firm,role,worldMs,amountMinor,settlement}));
}
