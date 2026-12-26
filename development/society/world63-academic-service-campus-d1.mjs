// Dedicated synthetic school slot only. No migration or browser endpoint.
// The caller holds the already authorized per-session movement/duty readers.
// Neither a raw D1 handle nor an attendance attestation is accepted over HTTP.
import {managedAcademicTable} from './world63-academic-service-plan.mjs';

const gate=`(SELECT count(*) FROM pop_pilot_meta)=1
 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1')
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view')
 AND lower(name) NOT GLOB 'sqlite_*' AND lower(name)!='_cf_metadata' AND NOT ${managedAcademicTable}
 AND lower(name) NOT IN ('pop_pilot_meta','pop_pilot_identity_proofs','pop_pilot_identity_records',
 'pop_pilot_identity_receipts','pop_pilot_identity_attested','pop_pilot_identity_employable','pop_pilot_economy_head',
 'pop_pilot_economy_receipts','pop_pilot_economy_assert','pop_pilot_duty_head','pop_pilot_duty_binding',
 'pop_pilot_duty_receipt','pop_pilot_scene_state','pop_pilot_scene_receipts','pop_pilot_academic_student',
 'pop_pilot_academic_actions','pop_pilot_academic_lessons','pop_pilot_work_held','pop_pilot_work_desk',
 'pop_pilot_work_interval','pop_pilot_work_position','pop_pilot_work_verified_event','pop_pilot_work_span',
 'pop_pilot_work_classroom','pop_pilot_work_external_span','pop_pilot_work_academic_event',
 'pop_pilot_campus_slot','pop_pilot_campus_receipt','pop_pilot_campus_active','pop_pilot_campus_seat','pop_pilot_campus_live_learner'))
 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN(
  'pop_pilot_campus_seat_lock','pop_pilot_campus_save','pop_pilot_campus_validate',
  'pop_pilot_campus_receipt_retain','pop_pilot_campus_receipt_immutable',
  'pop_pilot_campus_booking_retain','pop_pilot_campus_booking_immutable'))=7`;
export {gate as campusMarker};
const key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,160}$/.test(x);
const check=ok=>{if(!ok)throw Error('unavailable school slot')};
const stable=['revision','world_version','scene_rev','world_ms','motion_ms','economy_rev','identity_rev',
 'teacher_generation','student_revision','student_generation','assignment_rev','employer_rev','last_request'];

export function openCampusD1Store(db,scope,slotId,readScene){
 const {epoch,pilotId,mode}=scope??{};
 check(key(pilotId)&&pilotId.startsWith('trial-campus-')&&epoch==='synthetic.'+pilotId+'.v1'&&
  mode==='isolated-nonplayer-v1'&&key(slotId)&&typeof readScene==='function'&&db?.prepare&&db.batch);
 const one=(q,...args)=>db.prepare(q).bind(...args).first(),base=[pilotId,epoch];
 const current=()=>one(`SELECT a.*,r.lesson opening FROM pop_pilot_campus_active a
  LEFT JOIN pop_pilot_campus_receipt r ON r.pilot_id=a.pilot_id AND r.epoch=a.epoch AND r.slot_id=a.slot_id
   AND r.request_id=json_extract(a.slot,'$.book.openingId') AND r.expected_revision=0
  WHERE a.pilot_id=? AND a.epoch=? AND a.slot_id=? AND `+gate,...base,slotId,...base);
 async function read(){
  const row=await current();check(row);
  const head={epochId:epoch,worldVersion:row.world_version,sceneRevision:row.scene_rev,worldMs:row.world_ms,motionMs:row.motion_ms,paused:false};
  // Only the server can select the identity and campus. A duty bridge may
  // use this private context to open the existing employer and scene readers.
  const context={slot:JSON.parse(row.slot),identityRevision:row.identity_rev,economyRevision:row.economy_rev,
   teacher:{localId:row.teacher_id,cid:row.teacher_cid,generation:row.teacher_generation},
   student:{localId:row.student_id,cid:row.student_cid,generation:row.student_generation}};
  const {learner:l,duty:d,authority,attendance}=await readScene(Object.freeze({...head}),slotId,context);
  check(l?.id===row.student_id&&l.cid===row.student_cid&&l.generation===row.student_generation&&
   l.enrollmentProof===row.enrollment_proof&&d?.id===row.teacher_id&&d.cid===row.teacher_cid&&
   d.generation===row.teacher_generation&&d.roleKey===row.role_key&&d.assignmentRevision===row.assignment_rev&&
   d.employerRevision===row.employer_rev&&authority?.revision===row.identity_rev);
  const checkRow=await current();
  check(checkRow&&stable.every(key=>row[key]===checkRow[key]));
  return {head,slot:JSON.parse(row.slot),person:JSON.parse(row.person),economyRevision:row.economy_rev,
   opening:row.opening?JSON.parse(row.opening):null,learner:l,duty:d,authority,attendance,formal:false};
 }
 async function receipt(id){
  const r=await one('SELECT intent FROM pop_pilot_campus_receipt WHERE pilot_id=? AND epoch=? AND request_id=? AND '+gate,
   ...base,id,...base);
  return r?JSON.parse(r.intent):null;
 }
 async function commit({expected:h,patch,receipt:r}){
  if(h.epochId!==epoch||r.epochId!==epoch||r.slot!==slotId||h.slot!==r.revision||
   h.staff!==patch.slot.staff||h.seat!==patch.slot.seat||h.role!==patch.slot.authorizedRole)return false;
  const args=[...base,r.requestId,slotId,h.worldVersion,h.sceneRevision,h.worldMs,h.motionMs,
   h.economyRevision,h.slot,r.learner,patch.slot.book.instructor.cid,JSON.stringify(r),
   patch.teaching?JSON.stringify(patch.teaching):null,JSON.stringify(patch.slot),JSON.stringify(patch.person)];
  try{
   const result=await one('INSERT INTO pop_pilot_campus_receipt SELECT '+args.map(()=>'?').join(',')+
    ' WHERE '+gate+' RETURNING request_id',...args,...base);
   return result?.request_id===r.requestId;
  }catch{
   // A different request may have won this seat, or the same request
   // committed while the response was lost. Resolve using the durable ID.
   return false;
  }
 }
 // A completed course remains readable after the room closes or the
 // instructor changes jobs. Require a new server-side authorization for
 // this learner. Do not reconstruct old grades from current skill levels.
 async function transcript(readLearner){
  if(typeof readLearner!=='function')return null;
  try{
   const proof=await readLearner(slotId);
   if(proof?.approved!==true||proof.formal!==false||proof.epochId!==epoch||
    proof.slot!==slotId||!key(proof.id)||!key(proof.cid)||!key(proof.enrollmentProof)||
    !Number.isInteger(proof.generation)||proof.generation<1||!Number.isSafeInteger(proof.worldVersion))return null;
   const row=await one(`SELECT c.slot,c.person FROM pop_pilot_campus_slot c
    JOIN pop_pilot_duty_head h ON h.epoch_id=c.epoch AND h.scope='private-pop-duty-d1-v1' AND h.world_version=?
    JOIN pop_pilot_academic_student s ON s.pilot_id=c.pilot_id AND s.epoch=c.epoch AND s.cid=c.student_cid
    JOIN pop_pilot_campus_receipt r ON r.pilot_id=c.pilot_id AND r.epoch=c.epoch AND r.slot_id=c.slot_id
     AND r.request_id=c.last_request AND r.student_cid=s.cid AND r.expected_revision=c.revision-1
     AND r.after_slot=c.slot AND r.after_person=c.person
    JOIN pop_pilot_campus_seat b ON b.pilot_id=c.pilot_id AND b.epoch=c.epoch AND b.slot_id=c.slot_id
     AND b.student_cid=s.cid AND b.request_id=json_extract(c.slot,'$.book.openingId')
    WHERE c.pilot_id=? AND c.epoch=? AND c.slot_id=? AND s.local_id=? AND s.cid=? AND s.generation=?
     AND s.proof_id=? AND json_extract(c.slot,'$.book.phase')='complete' AND `+gate,
     proof.worldVersion,...base,slotId,proof.id,proof.cid,proof.generation,proof.enrollmentProof,...base);
   if(!row)return null;
   const {book:b}=JSON.parse(row.slot),diplomas=JSON.parse(row.person).students?.self?.diplomas??[];
   const diploma=diplomas.find(d=>d.school===b.schoolIndex);
   if(b.graduated&&(!diploma||diploma.score!==b.eligibility?.score))return null;
   return {formal:false,kind:b.kind,schoolIndex:b.schoolIndex,major:b.major,
    minutes:(b.attendance.end-b.attendance.start)/60000,homework:b.score,practice:b.practicalScore??null,
    graduated:b.graduated===true,grade:b.graduated?diploma.score:null,specialtyCredit:b.eligibility?.specialtyCredit??0,
    grantsJob:false,grantsLicense:false,paid:0};
  }catch{return null}
 }
 return Object.freeze({read,receipt,commit,transcript});
}
