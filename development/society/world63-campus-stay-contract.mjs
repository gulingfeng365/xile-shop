// An isolated read contract. No official Worker or scene currently imports it.
// The caller must wire these readers to authorized server data, never to an
// arbitrary request body, raw visual presence, or campusDay bookkeeping.
// Every record must refer to a common committed world snapshot; `lesson`
// must be issued by the school authority, not inferred from enrolled/attended.
// This prototype recognizes only the existing designated first-floor classroom.
import {identity} from '../../site/city2d-routine.js';
import {schools} from '../../site/city2d-schools.js';
import {width,originY} from '../../site/city2d-region.js';

const filled=v=>typeof v==='string'&&v.length>0;
const whole=v=>Number.isSafeInteger(v)&&v>=0;
const bound=(row,actor,clock)=>row?.npcId===actor.npcId&&row.cid===actor.cid&&
 row.generation===actor.generation&&row.worldEpoch===clock.worldEpoch&&row.stateVersion===clock.stateVersion;

export async function projectRegisteredClassroomStay({map,npcId,readers}){
 if(identity(npcId)?.index==null)return null;
 if(!map?.at||!['clock','actor','enrollment','lesson','presence'].every(k=>typeof readers?.[k]==='function'))return null;
 try{
  const clock=await readers.clock();
  if(!whole(clock?.worldMs)||!whole(clock.revision)||!whole(clock.stateVersion)||clock.stateVersion===0||!filled(clock.worldEpoch)||typeof clock.paused!=='boolean')return null;
  const actor=await readers.actor(npcId,clock);
  if(actor?.npcId!==npcId||actor.active!==true||actor.worldEpoch!==clock.worldEpoch||actor.stateVersion!==clock.stateVersion||!filled(actor.cid)||
   !whole(actor.generation)||actor.generation===0)return null;
  const enrolled=await readers.enrollment(actor,clock);
  if(!bound(enrolled,actor,clock)||enrolled.active!==true||enrolled.member!=='self'||!whole(enrolled.school))return null;
  const school=schools[enrolled.school];
  if(!school?.id)return null;
  const tile=map.at(school.i*width,originY(school.j)),door=tile?.stops?.[school.id];
  if(![door?.[0],door?.[1]].every(Number.isFinite)||!tile?.lots?.some(l=>l.plotId===school.id&&l.use==='education'))return null;
  const room=school.id+':1';
  const lesson=await readers.lesson(actor,school,clock);
  if(!bound(lesson,actor,clock)||lesson.school!==school.index||lesson.room!==room||!filled(lesson.id)||!filled(lesson.scheduleRevision)||
   !whole(lesson.startWorldMs)||!whole(lesson.endWorldMs)||clock.worldMs<lesson.startWorldMs||clock.worldMs>=lesson.endWorldMs)return null;
  const presence=await readers.presence(actor,clock);
  if(!bound(presence,actor,clock)||presence.room!==room||presence.worldMs!==clock.worldMs||
   presence.clockRevision!==clock.revision)return null;
  // Room confirmation is used for display only. Do not update locomotion,
  // study credits, laws, ledger, school assignments, or any saved state.
  return {npcId,schoolId:school.id,room,activity:'上课',lessonId:lesson.id};
 }catch{return null} // missing or failing authority never falls back to a timetable
}
