// Shared read-only queries for loopback and unpacked local viewers.
import {openingOccupationSlot} from '../world63-pop-generated-index.mjs';
import {industries} from '../../../site/city2d-jobs.js';

const valid=n=>Number.isSafeInteger(n)&&n>=1&&n<=25000000;
function openingSeat(run,slot){
 const p=run.openingPosition(slot);
 // Empty seats do not establish a person-to-person lookup, even if the
 // underlying permutation also pairs unclassified ranks for accounting.
 if(p?.status==='unclassified')return {status:p.status};
 const original=openingOccupationSlot(p?.ordinal);
 if(!original||p.status!=='model-employed'||p.slot!==slot||p.modelOnly!==true||p.actualAssignment!==false||
  p.unitId!==original.unitId||p.post!==original.post||p.sector!==original.sector||p.indexRole!==original.role||
  p.roleMatches!==(p.indexRole===p.rosterRole)||!industries[p.sector]?.jobs[p.rosterRole])throw Error('seat-changed');
 return {status:p.status,ordinal:p.ordinal,post:p.post,unit:original.unit,unitId:p.unitId,
  indexTitle:original.title,rosterTitle:industries[p.sector].jobs[p.rosterRole].title,roleMatches:p.roleMatches};
}

// A single, lazy, same-day request per selected resident. Never return a
// district trace or an arbitrary object from the checkpoint reader.
export function traceReader(run,day){
 return q=>{
  const raw=q.get('slot');
  if(q.size!==1||!/^[1-9][0-9]{0,7}$/.test(raw)||!valid(+raw)||typeof run.dayTrace!=='function')return null;
  const {slot,day:date,points}=run.dayTrace(+raw);
  if(date!==day||slot!==+raw||!Array.isArray(points)||points.length!==1440)throw Error('trace-changed');
  return {slot,day,points:points.map(([activity,mode,position])=>{
   if(typeof activity!=='string'||mode!=null&&typeof mode!=='string'||
    position!=null&&(!Array.isArray(position)||position.length!==2||!position.every(Number.isFinite)))throw Error('invalid-trace');
   return [activity,mode,position];
  })};
 };
}

export function familyReader(run,day,places){
 let first=1;
 const byPlace=new Map();
 for(const p of places){
  if(p.day!==day||byPlace.has(p.id)||!Number.isSafeInteger(p.population)||p.population<1)throw Error('invalid-settlement');
  byPlace.set(p.id,{first,last:first+p.population-1,name:p.name});
  first+=p.population;
 }
 if(first!==25000001||byPlace.size!==18138)throw Error('full-snapshot-required');
 return q=>{
  const m=q.get('minute');
  const movement=q.get('group');
  if(q.size!==(movement===null?2:4)||!/^(0|[1-9][0-9]{0,3})$/.test(m)||+m>=1440)return null;
  const raw=q.get('slot')??q.get('opening')??String(byPlace.get(q.get('place'))?.last);
  if(!/^[1-9][0-9]{0,7}$/.test(raw)||!valid(+raw))return null;
  let slot=+raw;
  if(movement!==null){
   const loc=byPlace.get(q.get('place')),after=q.get('after');
   if(!loc||!run.onStreet||!/^(0|[1-9][0-9]{0,7})$/.test(after)||+after&&(+after<loc.first||+after>loc.last)||
    !/^(walk:\d{1,4}:\d{1,4}:\d{1,3}:[A-Za-z0-9_\/-]{1,64}|ride:(enter|exit|bus|waiting):\d{1,4}:\d{1,4}|shop:\d{1,4}|meal:(market|restaurant|community|courier):\d{4})$/.test(movement))return null;
   slot=run.onStreet(loc.first,+m,movement,+after);
   if(!valid(slot)||slot<loc.first||slot>loc.last||slot<=+after)return null;
  }
  if(q.has('opening')){
   if(!openingOccupationSlot(slot)||!run.slotForOpening||!run.openingPosition)return null;
   slot=run.slotForOpening(slot);
   if(!valid(slot)||openingSeat(run,slot).ordinal!==+raw)return null;
  }
  const family=run.household(slot,+m),location=byPlace.get(family.place);
  if(!location||family.day!==day||slot<location.first||slot>location.last)throw Error('day-changed');
  const body={...family,selected:slot,label:location.name,canTrace:typeof run.dayTrace==='function'};
  if(movement!==null){
   const selected=body.members.find(p=>p.slot===slot);
   if(!selected?.position||!['outbound','returning','shopping','market','eatingOut','accompanying','collectMeal','delivering'].includes(selected.activity)||
    !['walk','waiting','bus','cycle'].includes(selected.travelMode))return null;
   body.movement=movement;
  }
  if(run.openingPosition)body.members=family.members.map(p=>({...p,seat:openingSeat(run,p.slot)}));
  return body;
 };
}
