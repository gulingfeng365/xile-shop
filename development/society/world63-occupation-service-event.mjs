// Read-only service attribution. The server owns both the game event and its
// performer link; an NPC near a running clinic/class/bus/case is not the actor.
// No state modification and NEVER a payroll, promotion, dispatch or rights API.
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,S=x=>typeof x==='string'&&x.trim().length>0;
const xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const fail=code=>({ok:false,code,completedShift:false,payable:false});
const stamp=(v,q)=>v&&v.epochId===q.epochId&&v.worldVersion===q.worldVersion;
const key=(v,d)=>v&&v.id===d.id&&v.cid===d.cid&&v.generation===d.generation;
const domain=Object.freeze({clinic:4,lesson:5,'police-case':1,'bus-run':8});
const labels=Object.freeze({clinic:'接诊',lesson:'授课','police-case':'处理警情','bus-run':'值乘'});
// Data-minimized adapters for snapshots that actually exist in these systems.
// A snapshot describes a service, NOT proof of a specific NPC's participation.
// Do not pass client-submitted or raw player/account objects to a public UI.
export function clinicEvent(receipt,unit){
 let cmd;try{if(typeof receipt?.command!=='string'||receipt.command.length>4096)return null;cmd=JSON.parse(receipt.command)}catch{return null}
 if(cmd?.type!=='clinic'||!S(receipt.request_id)||cmd.request!==receipt.request_id||!N(cmd.firm)||cmd.firm!==unit?.firmIndex||!N(receipt.world_ms)||!N(receipt.version,1)||!S(unit?.id)||unit.sector!==4||unit.confirmed!==true||unit.receiptId!==receipt.request_id)return null;
 return {kind:'clinic',reference:receipt.request_id,employerId:unit.id,room:unit.room,city:unit.city,at:receipt.world_ms,phase:'completed'};
}
export function lessonEvent(course,unit,now){
 if(!S(unit?.id)||unit.sector!==5||!N(unit.city)||!N(course?.start)||!N(course.end,course.start+1)||!N(now,course.start)||!['floor','kicked','thrown','window','returned'].includes(course.phase))return null;
 return {kind:'lesson',reference:'lesson:'+unit.city+':'+course.start,employerId:unit.id,city:unit.city,room:'district-'+unit.city+'-5:2',at:course.start,end:course.end,phase:now<course.end?'active':'ended'};
}
export function policeCaseEvent(call,unit,now){
 // The official records actorScope for a player responder; read the fields
 // here, but never return the account ID/caller/location/narrative to the UI.
 const p=call?.dispatch;
 if(!S(unit?.id)||unit.sector!==1||!N(unit.city)||!N(call?.number,1)||!N(call.at)||!N(now,call.at)||!N(p?.dispatchAt,call.at)||!N(p.departedAt,p.dispatchAt)||!N(p.arrivedAt,p.departedAt)||p.arrivedAt>now||p.interruptedAt!=null||call.location?.room!=='street'||!xy([call.location.x,call.location.y])||!S(p.actor)||!Array.isArray(p.actorScope)||p.actorScope.length!==2||!N(p.actorScope[0],1)||!S(p.actorScope[1]))return null;
 if(p.resolvedAt!=null&&(!N(p.resolvedAt,p.arrivedAt)||p.resolvedAt>now))return null;
 if(p.resolvedAt==null&&(!N(p.until,p.arrivedAt+1)||now>=p.until))return null;
 return {kind:'police-case',reference:'case:'+unit.city+':'+call.number+':'+call.at,employerId:unit.id,city:unit.city,at:p.resolvedAt??p.arrivedAt,phase:p.resolvedAt==null?'active':'completed',reachedAt:p.arrivedAt,position:[call.location.x,call.location.y],responder:{id:p.actor,cid:p.actorScope[1],generation:p.actorScope[0],kind:p.principalKind==='npc'?'npc':'player'},field:true};
}
export function busRunEvent(bus,unit,clock){
 if(!S(unit?.id)||unit.sector!==8||!N(unit.city)||bus?.bus!==true||!S(bus.route)||!S(bus.vehicleId)||!S(unit.runId)||!Number.isSafeInteger(bus.cycle)||unit.cycle!==bus.cycle||!N(clock?.motionMs)||bus.observedMs!==clock.motionMs||!N(clock.worldMs)||!xy([bus.x,bus.y])||unit.route!==bus.route||unit.vehicleId!==bus.vehicleId)return null;
 return {kind:'bus-run',reference:unit.runId,employerId:unit.id,city:unit.city,at:clock.worldMs,phase:'active',vehicle:bus.vehicleId,route:bus.route,position:[bus.x,bus.y],field:true};
}
// Reads may be backed by a single transaction/service snapshot. If separate,
// hold the same world+scene version before and after. Event id and person are
// resolved inside the authoritative domain, not chosen by a public client.
export async function readOccupationServiceEvent(duty,kind,readers){
 if(duty?.ok!==true||!Object.hasOwn(domain,kind)||domain[kind]!==duty.sector||!S(duty.id)||!S(duty.cid)||!N(duty.generation,1)||!S(duty.employerId)||!S(duty.roleKey)||!N(duty.assignmentRevision,1)||!N(duty.employerRevision,1)||!N(duty.shiftStart)||!N(duty.sampleWorldMs,duty.shiftStart)||duty.intent!=='work'||!N(duty.sceneRevision,1)||!S(duty.epochId)||!N(duty.worldVersion,1))return fail('not-currently-assigned');
 if(!readers||['readHead','readPerformer','readEvent'].some(k=>typeof readers[k]!=='function'))return fail('service-source-unavailable');
 const headOk=h=>stamp(h,duty)&&h.worldMs===duty.sampleWorldMs&&h.sceneRevision===duty.sceneRevision;
 try{
  if(!headOk(await readers.readHead(duty)))return fail('snapshot-changed');
  const proof=await readers.readPerformer(kind,duty);
  if(!stamp(proof,duty)||proof.source!=='service-owner'||proof.principalKind!=='npc'||!key(proof,duty)||proof.employerId!==duty.employerId||proof.roleKey!==duty.roleKey||proof.assignmentRevision!==duty.assignmentRevision||proof.employerRevision!==duty.employerRevision||proof.shiftStart!==duty.shiftStart||proof.kind!==kind||!S(proof.reference)||!S(proof.receiptId)||!N(proof.performedAt,duty.shiftStart)||proof.performedAt>duty.sampleWorldMs)return fail('performer-not-proven');
  const record=await readers.readEvent(kind,proof.reference,duty);
  if(!headOk(await readers.readHead(duty)))return fail('snapshot-changed');
  const e=record?.event;
  if(!stamp(record,duty)||record.source!=='service-owner'||!e||e.kind!==kind||e.reference!==proof.reference||e.employerId!==duty.employerId||e.city!==duty.city||!N(e.at)||e.at>duty.sampleWorldMs)return fail('service-record-unverified');
  if(kind==='clinic'&&(proof.participation!=='clinician'||e.phase!=='completed'||e.at!==proof.performedAt))return fail('clinic-provider-unverified');
  if(kind==='lesson'&&(proof.participation!=='instructor'||!N(e.end,e.at+1)||proof.performedAt<e.at||proof.performedAt>=e.end||e.phase!=='active'))return fail('teaching-unverified');
  if((kind==='clinic'||kind==='lesson')&&(e.field===true||!S(e.room)||duty.confirmedOnDuty!==true||duty.room!==e.room))return fail('workplace-not-verified');
  if(kind==='police-case'&&(e.field!==true||!xy([duty.x,duty.y])||!N(e.reachedAt)||e.responder?.kind!=='npc'||!key(e.responder,duty)||proof.participation!=='responder'||proof.reachedAt!==e.reachedAt||!xy(e.position)||Math.hypot(e.position[0]-duty.x,e.position[1]-duty.y)>195||proof.verifiedAtScene!==true||proof.performedAt!==e.at||proof.sceneRevision!==duty.sceneRevision||duty.room!=='street'))return fail('field-response-unverified');
  if(kind==='bus-run'&&(e.field!==true||!xy([duty.x,duty.y])||!S(e.vehicle)||!S(e.route)||proof.participation!=='driver'||proof.verifiedDriverSeat!==true||!S(proof.seatOccupancyId)||proof.vehicle!==e.vehicle||proof.route!==e.route||proof.sceneRevision!==duty.sceneRevision||proof.room!==duty.room||!xy(e.position)||Math.hypot(e.position[0]-duty.x,e.position[1]-duty.y)>1||e.at!==duty.sampleWorldMs))return fail('driver-or-physical-run-unverified');
  // Do not export private event keys, police callers, patients, course
  // attendees, finances or labels authored by other players.
  return {ok:true,service:kind,label:labels[kind],phase:e.phase,performedAt:proof.performedAt,completedShift:false,payable:false,dispatchEligible:false};
 }catch{return fail('service-source-unavailable')}
}
