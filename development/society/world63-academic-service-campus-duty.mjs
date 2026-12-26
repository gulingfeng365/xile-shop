// Server-side handoff for a non-district campus. This reader cannot check
// anyone in, reserve salary, or convert a timetable into evidence of work.
// The shared owner must publish every change under the same CAS head.
import {campusVenue} from './world63-academic-service-campus-places.mjs';
import {openCampusD1Store} from './world63-academic-service-campus-d1.mjs';
import {createCampusService} from './world63-academic-service-campus.mjs';
import {academicCatalog} from './world63-academic-service-plan.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {payrollStartFromD1Observation} from './world63-occupation-payroll-evidence.mjs';

const checked=ok=>{if(!ok)throw Error('campus duty unavailable')};
const current=(v,h)=>v?.epochId===h.epochId&&v.worldVersion===h.worldVersion&&
 v.sceneRevision===h.sceneRevision&&v.sampleWorldMs===h.worldMs;
const same=(v,person)=>v?.id===person.localId&&v.cid===person.cid&&v.generation===person.generation;

// dutyOwner is the already-bound server owner exposing view / observations.
// readSession must independently authorize this learner, underage consent,
// assigned instructor and station, and return sealed attendance intervals.
// The selection, slot and assignment come from the current private D1 row.
export function attachCampusDuty({db,scope,slotId,map,workplaces,dutyOwner,readSession}={}){
 checked(typeof dutyOwner?.view==='function'&&typeof dutyOwner?.observations==='function'&&
  typeof readSession==='function'&&typeof workplaces?.workplaceSpace==='function'&&map?.at);
 const {pilotId,epoch}=scope;
 const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,
  serverPrincipal:'server:'+pilotId,additionalRoles:academicCatalog,readAuthority:()=>null});
 async function readScene(h,id,{slot,teacher,student,identityRevision,economyRevision}){
  const venue=campusVenue(map,workplaces,slot.course);
  checked(venue&&venue.kind!=='university'&&id===slotId&&id===slot.id&&h.epochId===epoch&&
   slot.staff===venue.staff.id&&slot.seat===venue.student.id&&slot.room===venue.room);
  const person=await readPilotLocalIdentity(db,{pilotId,epoch,localId:teacher.localId});
  checked(person?.ok&&person.synthetic===true&&person.formal===false&&person.principalKind==='npc'&&
   same(person,teacher)&&person.identityRevision===identityRevision&&person.city===venue.city);
  const a=await economy.readAssignmentForSubject({...teacher,identityRevision});
  checked(a?.epoch===epoch&&a.identityRevision===identityRevision&&a.economyRevision===economyRevision&&
   a.employerId===slot.employerId&&a.districtId===person.districtId&&a.sector===5&&a.city===venue.city&&
   a.roleKey===venue.roleKey&&a.site?.city===venue.city&&a.site.sector===5&&
   a.site.plotId===venue.plotId&&a.site.floor===venue.floor&&a.wagePerShift>0);
  const shift=scheduleIntent(a.shifts,a.shiftGroup,h.worldMs,a.calendar);
  checked(shift?.scheduled===true);
  const shiftEnd=shift.shiftStart+a.shifts[a.shiftGroup].durationMinutes*60000;
  const d=await dutyOwner.view(person.actorIndex);
  checked(d?.ok===true&&current(d,h)&&same(d,teacher)&&d.formal===false&&d.payable===false&&d.paid===0&&
   d.confirmedOnDuty===true&&d.state==='working'&&d.intent==='work'&&d.employerId===a.employerId&&
   d.assignmentRevision===a.assignmentRevision&&d.employerRevision===a.employerContractRevision&&
   d.roleKey===a.roleKey&&d.shiftStart===shift.shiftStart&&d.city===a.city&&d.sector===5&&
   d.room===venue.room&&d.x===venue.staff.position[0]&&d.y===venue.staff.position[1]);
  const rows=await dutyOwner.observations(person.actorIndex,48);
  checked(Array.isArray(rows)&&rows.length<=48);
  const receipts=rows.filter(r=>r?.kind==='checkin'&&r.shiftStart===d.shiftStart);
  checked(receipts.length===1&&receipts[0].actorIndex===person.actorIndex);
  const {authority:p,learner,attendance}=await readSession(h,Object.freeze({slotId,staff:venue.staff.id,
   seat:venue.student.id,teacher:Object.freeze({...teacher}),student:Object.freeze({...student})}));
  checked(current(p,h)&&p.assignmentId===a.assignmentId&&p.stationId===venue.staff.id&&
   p.checkInProofKey===receipts[0].proofKey&&p.seat===venue.student.id&&same(learner,student));
  const start=payrollStartFromD1Observation(a,receipts[0],{shiftId:p.shiftId,startMs:shift.shiftStart,endMs:shiftEnd});
  checked(start&&start.checkedInAt<=slot.startMs&&start.checkedInAt<=h.worldMs);
  // A later reviewer can rejoin the actual check-in, original service and
  // learner arrival without access to route state, answers or the session.
  // Keep these references only in the immutable opening. No schema change.
  const origin={source:'campus-duty-v1',assignmentId:a.assignmentId,actorIndex:person.actorIndex,
   checkIn:receipts[0].proofKey,studentArrival:learner.arrivalReceipt,underage:learner.age<18,
   staff:{station:venue.staff.id,x:d.x,y:d.y},seat:{station:venue.student.id,x:learner.x,y:learner.y}};
  return {duty:{...d,shiftEnd},authority:{...p,origin},learner,attendance};
 }
 const store=openCampusD1Store(db,scope,slotId,readScene);
 return Object.freeze({...createCampusService({map,workplaces,...store}),transcript:store.transcript});
}
