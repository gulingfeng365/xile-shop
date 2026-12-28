// Offline position comparison only. Both domains use national 1-based
// numbers, but neither a matched post nor a paired empty slot links people.
// Never use these numbers for a C38 alias, household, age or entitlement.
import {openingOccupationSlot,openingRankLookup,populationIndexInfo,populationIndexVersion}
 from '../world63-pop-generated-index.mjs';
import {establishment} from '../../../site/city2d-employment.js';
import {check} from './national-roster.mjs';

const index=new Map(populationIndexInfo().districts.map(row=>[row.district,row]));
export function openingCrosswalk(d,book,indexRow){
 const row=index.get(d?.district);
 check(row&&Object.keys(row).every(k=>indexRow?.[k]===row[k])&&row.city===d.city&&
  row.population===d.population&&book.posts===row.baselineEmployed&&
  book.assignment.length===row.population&&book.rows.length===12,'opening-index-mismatch');
 const {district,city,population,ordinalFirst:first,ordinalLast:last}=row;
 const rankOf=openingRankLookup(district);
 const {posts,assignment,role,sector,unit}=book;
 const unitStart=new Uint32Array(book.units);
 // In the occupied prefix the rank counts actual staff, skipping vacancies
 // in each establishment. Counting capacity here shifts all subsequent seats.
 let u=0,next=0;
 for(const [s,r] of book.rows.entries()){
  check(r.id===district&&r.city===city&&r.sector===s&&book.firstUnit[s]===u,'opening-market-mismatch');
  const start=next;
  for(let n=0;n<r.units;n++,u++){
   const site=establishment(r.key,n);
   check(site?.staff===book.staff[u]&&site.slots===book.seats[u],'opening-unit-mismatch');
   unitStart[u]=next;
   for(let j=0;j<site.staff;j++,next++){
    check(unit[next]===u&&sector[next]===s&&Number.isInteger(role[next])&&role[next]>=0&&role[next]<5,
     'opening-seat-mismatch');
   }
  }
  check(next-start===r.workers,'opening-market-staff');
 }
 check(next===posts&&u===book.units,'opening-staff-mismatch');
 // The unclassified tail has no workplace. Pair those ranks in order with
 // unassigned opening slots. A later hire must never redefine this pairing.
 const slots=new Uint32Array(population),ordinals=new Uint32Array(population);
 let unassigned=posts;
 for(let i=0;i<population;i++){
  const job=assignment[i],rank=job===-1?unassigned++:job;
  check((job===-1||Number.isInteger(job)&&job>=0&&job<posts)&&slots[rank]===0,'opening-duplicate-or-invalid');
  slots[rank]=first+i;
 }
 check(unassigned===population,'opening-unclassified-count');
 for(let ordinal=first;ordinal<=last;ordinal++){
  const i=slots[rankOf(ordinal)]-first;
  check(ordinals[i]===0,'opening-permutation');
  ordinals[i]=ordinal;
 }
 function toSlot(ordinal){
  const rank=rankOf(ordinal);
  return rank===null?null:slots[rank];
 }
 function toOrdinal(slot){
  return Number.isSafeInteger(slot)&&slot>=first&&slot<=last?ordinals[slot-first]:null;
 }
 function describe(slot){
  const ordinal=toOrdinal(slot);
  if(ordinal===null)return null;
  const rank=rankOf(ordinal);
  const source={slot,ordinal,city,district,source:populationIndexVersion,modelOnly:true,actualAssignment:false};
  if(rank>=posts)return {...source,status:'unclassified',sector:null,unitId:null,post:null,
   indexRole:null,rosterRole:null,roleMatches:null};
  const original=openingOccupationSlot(ordinal),s=sector[rank],id=unit[rank];
  const unitId=establishment(book.rows[s].key,id-book.firstUnit[s]).id,post=rank-unitStart[id]+1;
  check(original?.district===district&&original.sector===s&&original.unitId===unitId&&original.post===post,
   'opening-position-mismatch');
  return {...source,status:'model-employed',sector:s,unitId,post,indexRole:original.role,
   rosterRole:role[rank],roleMatches:original.role===role[rank]};
 }
 return Object.freeze({toSlot,toOrdinal,describe});
}
