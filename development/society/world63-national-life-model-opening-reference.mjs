// Reuse original #1316 roster/crosswalk implementation on the same digest-
// checked source shard. No new identity mapping and no per-member database row.
import {openingRoster} from './offline-district-cycle/national-roster.mjs';
import {openingCrosswalk} from './offline-district-cycle/national-opening-crosswalk.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {parseBytes} from './world63-national-life-checkpoint.mjs';
export function readOriginalOpeningModelReference(bytes,row,ordinal){
 try{
  const source=parseBytes(bytes),d=source?.d,index=populationIndexInfo().districts.find(x=>x.district===row?.district);
  if(!d||!index||d.district!==row.district||d.population!==row.population||d.city!==row.city||index.ordinalFirst!==row.ordinalFirst||index.ordinalLast!==row.ordinalLast||!Number.isSafeInteger(ordinal)||ordinal<row.ordinalFirst||ordinal>row.ordinalLast)return null;
  const book=openingRoster(d);if(book.posts!==row.employed||book.families.length!==row.households+1||book.units!==row.units||book.capacity!==row.jobs)return null;
  const original=openingCrosswalk(d,book,index),slot=original.toSlot(ordinal),inverseOrdinal=original.toOrdinal(slot),x=original.describe(slot);
  if(!x||inverseOrdinal!==ordinal||x.ordinal!==ordinal||x.slot!==slot||x.district!==row.district||x.modelOnly!==true||x.actualAssignment!==false)return null;
  // Return only the selected anonymous reference. Any roster arrays and
  // household model data stay within this invocation and are not cached.
  return {slot,ordinal,inverseOrdinal,district:x.district,status:x.status,modelOnly:true,actualAssignment:false};
 }catch{return null}
}
