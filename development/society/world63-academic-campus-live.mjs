// Server-owned six-school independent rehearsal. No formal identity, finance or clock writes.
import * as workplaces from './world63-workplace-space.mjs';
import {campusVenue} from './world63-academic-service-campus-places.mjs';
import {attachCampusDuty} from './world63-academic-service-campus-duty.mjs';
import {createCampusStation} from './world63-academic-service-campus-station.mjs';
import {openCampusPayroll} from './world63-academic-service-campus-payroll.mjs';
import {academicCatalog} from './world63-academic-service-plan.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {campusMap,preparePreschoolMap,courseFor,route,students,slotStart,morning,city} from './world63-academic-campus-live-map.mjs';

const ok=v=>{if(v?.ok!==true)throw Error(v?.code??v?.reason??'unavailable');return v};
const check=(v,msg='campus rehearsal unavailable')=>{if(!v)throw Error(msg)};
const key=x=>typeof x==='string'&&/^[a-zA-Z0-9_.-]{8,48}$/.test(x);
const no=reason=>({ok:false,formal:false,reason});
export const liveSchoolScopes=Object.freeze(students.map(row=>{const pilotId='trial-campus-duty-'+row[0]+'-'+(row[1]??'K');return Object.freeze({pilotId,epoch:'synthetic.'+pilotId+'.v1',mode:'isolated-nonplayer-v1'})}));
const maps=new Map();
function plan(scope){
 const i=liveSchoolScopes.findIndex(x=>x.pilotId===scope?.pilotId&&x.epoch===scope.epoch&&x.mode===scope.mode);
 check(i>=0);
 if(!maps.has(i)){const row=students[i],course=courseFor(row),map=campusMap();if(row[0]==='kindergarten')preparePreschoolMap(map);maps.set(i,{row,course,map,site:campusVenue(map,workplaces,course)})}
 return maps.get(i);
}
const pose=v=>({room:v.room,x:v.position[0],y:v.position[1]});
const stamp=h=>({epochId:h.epochId,worldVersion:h.worldVersion,sceneRevision:h.sceneRevision,sampleWorldMs:h.worldMs});
export function createCampusLive(db,scope,sceneOwner=createPilotSceneOwner){
 const {row,course,map,site}=plan(scope),[kind,index,age,teacherId,studentId]=row,slotId='class-'+scope.pilotId;
 const {pilotId,epoch}=scope,base=[pilotId,epoch];
 check(db?.prepare&&db.batch&&site);
 const one=(q,...a)=>(a.length?db.prepare(q).bind(...a):db.prepare(q)).first();
 const run=(q,...a)=>db.prepare(q).bind(...a).run();
 const economyOptions={additionalRoles:academicCatalog,requestedScope:occupationEconomyScope,pilotId,epoch};
 const economy=createD1OccupationEconomy(db,{...economyOptions,serverPrincipal:'server:'+pilotId,readAuthority:()=>null});
 async function context(){
  check((await one("SELECT count(*) n FROM pop_pilot_meta")).n===1);
  check((await one("SELECT count(*) n FROM sqlite_master WHERE type='table' AND lower(name) IN ('users','sessions','society_entities','bank_accounts','society_world')")).n===0);
  check((await one("SELECT count(*) n FROM sqlite_master WHERE type='trigger' AND name IN('pop_pilot_campus_live_verify','pop_pilot_campus_live_apply','pop_pilot_campus_live_immutable','pop_pilot_campus_live_retain')")).n===4);
  const r=await one('SELECT * FROM pop_pilot_campus_active WHERE pilot_id=? AND epoch=? AND slot_id=?',...base,slotId);
  check(r&&r.teacher_id===teacherId&&r.student_id===studentId);
  const slot=JSON.parse(r.slot),b=slot.book;
  check(slot.id===slotId&&slot.startMs===slotStart&&slot.staff===site.staff.id&&slot.seat===site.student.id&&slot.room===site.room&&slot.approved&&slot.open&&slot.approvedCapacity===1);
  const subject=ok(await readPilotLocalIdentity(db,{...scope,localId:teacherId}));
  check(subject.synthetic&&subject.formal===false&&subject.cid===r.teacher_cid&&subject.generation===r.teacher_generation);
  const a=await economy.readAssignmentForSubject({localId:teacherId,cid:subject.cid,generation:subject.generation,identityRevision:subject.identityRevision});
  check(a?.active&&a.formal===false&&a.employerOpen&&a.roleKey===site.roleKey&&a.employerId===slot.employerId&&a.wagePerShift>0);
  const h={epochId:epoch,worldVersion:r.world_version,sceneRevision:r.scene_rev,worldMs:r.world_ms,motionMs:r.motion_ms};
  const student={id:studentId,cid:r.student_cid,generation:r.student_generation,enrollmentProof:r.enrollment_proof};
  const teacher={id:teacherId,cid:a.cid,generation:a.generation};
  return {r,slot,b,subject,a,h,student,teacher};
 }
 const permit=async(h,t)=>{
  const {a,subject,slot}=await context();
  check(t.slotId===slot.id&&t.actorIndex===subject.actorIndex&&h.epochId===epoch);
  return {...h,source:'authorized-campus-owner',approved:true,formal:false,slotId,shiftStart:morning+3600000,
   employerId:a.employerId,employerRevision:a.employerContractRevision,assignmentId:a.assignmentId,
   assignmentRevision:a.assignmentRevision,actorIndex:subject.actorIndex,roleKey:a.roleKey,cid:a.cid,generation:a.generation,
   stationId:site.staff.id,seatId:site.student.id,occupancyChecked:true,availableForAssignedTeacher:true,sampleWorldMs:h.worldMs};
 };
 const station=createCampusStation({db,scope,map,workplaces,course,slotId,readPermit:permit});
 const scene=sceneOwner(db,scope,{economyOptions,campus:station});
 const duty=scene.campusDuty(teacherId);
 const pay=openCampusPayroll({db,scope,map,workplaces,slotId,readPermit:async(h,t)=>{
  const {a,r}=await context();check(t.slotId===slotId&&t.assignmentId===a.assignmentId&&t.cid===a.cid&&t.generation===a.generation&&t.identityRevision===r.identity_rev&&t.assignmentRevision===a.assignmentRevision);
  return {...h,...t,source:'authorized-campus-payroll',approved:true,formal:false,synthetic:true,stationConfirmed:true,
   funded:true,qualified:true,expiresAt:h.worldMs+3600000,receipt:'approved-'+slotId};
 }});
 async function savedRoute(){const row=await one('SELECT * FROM pop_pilot_campus_live_learner WHERE pilot_id=? AND epoch=? AND slot_id=?',...base,slotId);return row?{...row,route:JSON.parse(row.route)}:null}
 const api=attachCampusDuty({db,scope,slotId,map,workplaces,dutyOwner:duty,readSession:async(h,target)=>{
  const {a,b,r,subject,student,teacher}=await context(),stored=await savedRoute(),v=stored?.route?.v;
  check(target.slotId===slotId&&target.staff===site.staff.id&&target.seat===site.student.id&&stored?.student_cid===student.cid&&v?.phase==='arrived'&&stored.route.arrivedAt<=h.worldMs&&v.room===site.room&&JSON.stringify(v.position)===JSON.stringify(site.student.position));
  const d=ok(await duty.view(subject.actorIndex));
  const proofs=(await duty.observations(subject.actorIndex,48)).filter(x=>x.kind==='checkin'&&x.shiftStart===d.shiftStart);
  check(proofs.length===1);
  const l={...stamp(h),...student,...pose(v),ok:true,city,age,revision:h.sceneRevision,slot:slotId,active:true,admitted:true,
   source:'authoritative-scene',arrivalReceipt:stored.request_id,guardian:age>=18?null:{...student,approved:true,epochId:epoch,receipt:'consent:'+studentId,slot:slotId,expiresAt:slotStart+14400000}};
  const authority={...stamp(h),approved:true,formal:false,scope:scope.mode,slot:slotId,revision:r.identity_rev,roleKey:a.roleKey,
   assignmentRevision:a.assignmentRevision,employerRevision:a.employerContractRevision,employerId:a.employerId,staffCid:a.cid,generation:a.generation,
   assignmentId:a.assignmentId,stationId:site.staff.id,seat:site.student.id,shiftId:'campus:'+d.shiftStart,checkInProofKey:proofs[0].proofKey,
   qualified:true,registered:a.active,funded:a.wagePerShift>0};
  const records=b.phase==='attending'&&h.worldMs>=b.startMs+site.minutes*60000?await pay.teachingIntervals():null;
  const attendance=(records??[]).map(span=>({...span,source:'employer-attendance',epochId:epoch,slot:slotId,lesson:b.lesson,
   confirmed:true,immutable:true,learner:{...student,...pose(v)},instructor:{...teacher,room:site.room,x:site.staff.position[0],y:site.staff.position[1]},
   shiftStart:d.shiftStart,employerId:a.employerId,assignmentRevision:a.assignmentRevision,employerRevision:a.employerContractRevision,roleKey:a.roleKey}));
  return {authority,learner:l,attendance};
 }});
 const ledger=()=>one(`SELECT json_extract(body,'$.employers[0].balance') school,json_extract(body,'$.employers[0].wagesPaid') paid,
  json_extract(body,'$.wallets[0].balance') wallet,json_array_length(body,'$.shifts') shifts,json_extract(body,'$.shifts[0].status') status,
  (SELECT count(*) FROM pop_pilot_work_interval) intervals,(SELECT coalesce(sum(end_ms-start_ms),0) FROM pop_pilot_work_interval) measured,
  (SELECT count(*) FROM pop_pilot_economy_receipts WHERE kind='settle') settlements FROM pop_pilot_economy_head`);
 async function view(){
  try{
   const {b,h,slot}=await context(),live=(await scene.view(teacherId))?.scene,learner=await savedRoute(),cash=await ledger();
   const stored=await one('SELECT body FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=?',...base,teacherId);
   const v=live??(b.phase==='complete'&&stored?JSON.parse(stored.body):null);
   let next=null,question=null,revision=slot.revision,detail={};
   if(b.phase==='complete'&&cash.status==='paid')next=null;else if(b.phase==='complete'&&cash.status==='held'&&cash.intervals===24)next='settle-wage';else if(!v)next='teacher-start';else if(v.phase!=='arrived')next='teacher-step';else if(!v.confirmedOnDuty)next=h.worldMs<morning+3600000?'teacher-wait':'teacher-checkin';
   else if(!learner)next='learner-route';else if(!cash.shifts)next='hold-shift';
   else if(cash.status==='paid')next=null;
   else if(h.worldMs<slotStart)next='advance-work';
   else if(b.phase==='open')next='begin';
   else if(b.phase==='attending'){
    const taught=await one("SELECT count(*) n FROM pop_pilot_duty_receipt WHERE epoch_id=? AND kind='service'",epoch);
    next=taught.n===0?'lesson':h.worldMs<b.startMs+site.minutes*60000?'advance-work':'attend';
   }else if(b.phase==='complete'){
    next=cash.intervals===24?'settle-wage':'advance-work';
   }else{
    detail=ok(await api.view());next=detail.retryAt?'advance-work':detail.next;question=detail.question;
   }
   return {ok:true,formal:false,scope:scope.mode,title:site.title,room:site.room,minutes:site.minutes,worldMs:h.worldMs,
    next,question,revision,phase:b.phase,teacherMetres:Math.round((v?.walked??0)/24*100)/100,doors:v?.crossedDoors??0,
    learnerMetres:Math.round((learner?.route?.v?.walked??0)/24*100)/100,learnerFrames:learner?.route?.frames?.length??0,learnerArrived:!!learner&&learner.route.arrivedAt<=h.worldMs,
    graded:b.score??null,graduated:b.graduated===true,eligibility:b.eligibility??null,...cash};
  }catch(e){return no(e.message)}
 }
 async function act(input){
  try{
   check(input&&key(input.requestId)&&typeof input.action==='string'&&Object.keys(input).sort().join(',')===(input.action==='answer'?'action,requestId,selection':'action,requestId'));
   let v=ok(await view());check(v.next===input.action,'stale action');
   const q={requestId:input.requestId,selection:teacherId},command={requestId:input.requestId,action:input.action};
   if(input.action==='teacher-start')ok(await scene.startCommute(q));
   else if(input.action==='teacher-step')ok(await scene.advanceCommute(q));
   else if(input.action==='teacher-wait')ok(await scene.waitForShift(q));
   else if(input.action==='teacher-checkin')ok(await scene.checkIn(q));
   else if(input.action==='learner-route'){
    const {r,h,student}=await context(),s=ok(await scene.view(teacherId)).scene;check(s.confirmedOnDuty===true&&h.worldMs===morning+3600000);
    const person=JSON.parse(r.person),result=route(map,workplaces,course,site,studentId,'student',[{...s,position:s.position??[s.x,s.y]}],person);
    check(result.v.phase==='arrived'&&result.arrivedAt<=slotStart&&result.frames.length>0);
    const proof={v:result.v,arrivedAt:result.arrivedAt,frames:result.frames};
    await run('INSERT INTO pop_pilot_campus_live_learner VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',...base,slotId,input.requestId,student.cid,h.worldVersion,h.sceneRevision,h.worldMs,h.motionMs,JSON.stringify(proof),r.person,JSON.stringify(person));
   }else if(['hold-shift','advance-work','settle-wage'].includes(input.action))ok(await pay.act(command));
   else if(input.action==='lesson'){const {subject}=await context();ok(await duty.lesson(subject.actorIndex,input.requestId))}
   else{
    command.revision=v.revision;
    if(input.action==='answer'){check(/^answer-[0-2]$/.test(input.selection));command.answer=Number(input.selection.at(-1))}
    ok(await api.act(command));
   }
   return view();
  }catch(e){return no(e.message)}
 }
 return Object.freeze({view,act});
}

