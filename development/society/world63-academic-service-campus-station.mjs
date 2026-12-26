// Optional server-side station resolver for the shared scene and duty
// owners. No browser route, check-in writer, payroll ledger or clock.
import {campusVenue,campusIndoorRoute} from './world63-academic-service-campus-places.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';

const good=x=>{if(!x)throw Error('campus station unavailable')};
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,160}$/.test(x);
const same=(a,b)=>Array.isArray(a)&&a.length===2&&Array.isArray(b)&&b.length===2&&
 a.every((n,i)=>Number.isFinite(n)&&n===b[i]);

// readPermit is the protected site owner's current authorization. It must
// independently match the appointment, teaching point, slot and scene.
// Only a single member of staff commutes before the pupil in this pilot.
export function createCampusStation({db,scope,map,workplaces,course,slotId,readPermit}={}){
 const {pilotId,epoch,mode}=scope??{};
 good(key(pilotId)&&key(slotId)&&key(epoch)&&mode==='isolated-nonplayer-v1'&&
  pilotId==='trial-campus-duty-'+course?.kind+'-'+(course?.schoolIndex??'K')&&epoch==='synthetic.'+pilotId+'.v1'&&
  course?.kind!=='university'&&typeof readPermit==='function'&&db?.prepare&&db.batch);
 const plan=Object.freeze({...course});
 const venue=()=>campusVenue(map,workplaces,plan);
 good(venue());
 async function resolve(h,id,a){
  const site=venue();
  good(site&&h.epochId===epoch&&a.epoch===epoch&&a.formal===false&&a.active===true&&a.employerOpen===true&&
   a.localId===id.localId&&a.cid===id.cid&&a.generation===id.generation&&a.identityRevision===id.identityRevision&&
   a.site.plotId===site.plotId&&a.site.sector===5&&a.site.city===site.city&&a.site.floor===site.floor&&
   a.city===site.city&&a.sector===5&&a.roleKey===site.roleKey&&a.desk?.room===site.room&&
   same(a.desk.position,site.staff.position)&&a.wagePerShift>0);
  const grant=await readPermit(Object.freeze({...h}),Object.freeze({slotId,actorIndex:id.actorIndex}));
  const shift=scheduleIntent(a.shifts,a.shiftGroup,h.worldMs,{...a.calendar,commuteMinutes:30});
  good(grant?.source==='authorized-campus-owner'&&grant.approved===true&&grant.formal===false&&
   grant.epochId===epoch&&grant.worldVersion===h.worldVersion&&grant.sceneRevision===h.sceneRevision&&
   grant.sampleWorldMs===h.worldMs&&grant.motionMs===h.motionMs&&grant.slotId===slotId&&
   grant.cid===id.cid&&grant.generation===id.generation&&grant.actorIndex===id.actorIndex&&
   grant.employerId===a.employerId&&grant.employerRevision===a.employerContractRevision&&
   grant.assignmentId===a.assignmentId&&grant.assignmentRevision===a.assignmentRevision&&
   grant.roleKey===a.roleKey&&grant.stationId===site.staff.id&&grant.seatId===site.student.id&&
   grant.shiftStart===shift?.shiftStart&&['go-to-work','work'].includes(shift?.intent)&&
   grant.occupancyChecked===true&&grant.availableForAssignedTeacher===true);
  return {city:site.city,sector:5,plotId:site.plotId,floor:site.floor,room:site.room,place:site.venue,
   roleKey:site.roleKey,stationId:site.staff.id,position:site.staff.position.slice(),entrance:site.entrance.slice()};
 }
 function indoor(assignment){
  const site=venue(),first=workplaces.workplaceSpace(map,plan.plotId,1);
  good(first&&site&&site.staff.id===assignment.stationId&&same(assignment.position,site.staff.position)&&
   same(site.entrance,assignment.entrance));
  return campusIndoorRoute(map,workplaces,plan,{room:first.room,position:first.landing},'staff',[]);
 }
 // A class's immutable opening and its exclusive seat reservation commit
 // in one operation. Project them only at that same instant, in the new
 // head immediately after the validated opening. Never infer a lesson from
 // elapsed time, attendance alone, a grade or a scheduled shift.
 async function readLesson(d){
  const site=venue();
  good(site&&d?.confirmedOnDuty===true&&d.epochId===epoch&&d.state==='working'&&
   d.room===site.room&&same([d.x,d.y],site.staff.position));
  const row=await db.prepare(`SELECT r.request_id,r.expected_world,r.expected_scene,r.lesson
   FROM pop_pilot_campus_active c JOIN pop_pilot_campus_receipt r USING(pilot_id,epoch,slot_id)
   JOIN pop_pilot_campus_seat s ON s.pilot_id=c.pilot_id AND s.epoch=c.epoch AND s.slot_id=c.slot_id
    AND s.teacher_cid=c.teacher_cid AND s.student_cid=c.student_cid AND s.request_id=r.request_id
   WHERE c.pilot_id=? AND c.epoch=? AND c.slot_id=? AND c.revision=1 AND c.last_request=r.request_id
    AND r.expected_revision=0 AND c.teacher_cid=? AND c.teacher_generation=? AND c.teacher_id=?
    AND c.world_version=? AND c.scene_rev=? AND c.world_ms=? AND c.world_version=r.expected_world+1
    AND c.scene_rev=r.expected_scene+1 AND c.world_ms=r.expected_ms AND c.motion_ms=r.expected_motion
    AND s.seat=? AND s.staff=? AND s.start_ms=c.world_ms AND c.assignment_rev=? AND c.employer_rev=?
    AND json_extract(c.slot,'$.book.phase')='attending' AND c.role_key=?`)
   .bind(pilotId,epoch,slotId,d.cid,d.generation,d.id,d.worldVersion,d.sceneRevision,d.sampleWorldMs,
    site.student.id,site.staff.id,d.assignmentRevision,d.employerRevision,d.roleKey).first();
  if(!row)return null;
  const {event,performer:p,verified}=JSON.parse(row.lesson),{epochId,worldVersion,sceneRevision}=d;
  good(verified?.ok&&verified.service==='lesson'&&verified.payable===false&&verified.completedShift===false&&
   p.epochId===epoch&&p.worldVersion===row.expected_world&&p.sceneRevision===row.expected_scene&&
   p.receiptId==='teach:'+row.request_id&&p.reference==='class:'+slotId&&p.performedAt===d.sampleWorldMs&&
   event.end===d.sampleWorldMs+site.minutes*60000&&event.phase==='active'&&event.room===site.room);
  return {performer:{...p,worldVersion,sceneRevision},record:{epochId,worldVersion,sceneRevision,source:'service-owner',event}};
 }
 return Object.freeze({map,resolve,indoor,readLesson});
}
