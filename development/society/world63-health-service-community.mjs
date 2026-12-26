// Community reception and hospital appointment, server-only. The original
// clinic owner remains the only writer of health, billing and medication.
import {communityClinic,verifyCommunityArrival} from './world63-health-service-community-route.mjs';
import {managedHealthTable} from './world63-health-service-plan.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {scheduleIntent,civicWorksite} from './world63-occupation-duty-scene.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';

export const communityScope=Object.freeze({pilotId:'trial-community-city5',epoch:'synthetic.pop.community.city5.v1',
 mode:'isolated-nonplayer-v1'});
const {pilotId,epoch}=communityScope;
const gate=`(SELECT count(*) FROM pop_pilot_meta)=1
 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-community-city5'
 AND epoch='synthetic.pop.community.city5.v1' AND mode='isolated-nonplayer-v1')
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view')
 AND lower(name) NOT GLOB 'sqlite_*' AND lower(name)!='_cf_metadata' AND NOT ${managedHealthTable}
 AND lower(name) NOT IN ('pop_pilot_meta','pop_pilot_duty_head','pop_pilot_duty_binding','pop_pilot_duty_receipt',
 'pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_identity_attested',
 'pop_pilot_identity_employable','pop_pilot_economy_head','pop_pilot_economy_receipts','pop_pilot_economy_assert',
 'pop_pilot_scene_state','pop_pilot_scene_receipts','pop_pilot_clinic_unit','pop_pilot_clinic_patient','pop_pilot_clinic_actions',
 'pop_pilot_work_held','pop_pilot_work_desk','pop_pilot_work_interval','pop_pilot_work_classroom','pop_pilot_work_position',
 'pop_pilot_work_external_span','pop_pilot_work_academic_event','pop_pilot_work_verified_event','pop_pilot_work_span',
 'pop_pilot_community_slot','pop_pilot_community_event','pop_pilot_community_open'))
 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN(
 'pop_pilot_community_verify','pop_pilot_community_release','pop_pilot_community_retain','pop_pilot_community_immutable',
 'pop_pilot_community_slot_retain','pop_pilot_community_slot_immutable',
 'pop_pilot_community_bill_retain','pop_pilot_community_bill_immutable'))=8`;
const steps=['queue','refer','return-home'];
const key=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,140}$/.test(x);
const requireFact=x=>{if(!x)throw Error('community evidence unavailable')};
const fail=reason=>({ok:false,formal:false,reason});
const ok=data=>({ok:true,formal:false,communityFee:0,communityWages:0,...data});
const at=(v,s)=>v?.room===s.room&&v.position?.[0]===s.position[0]&&v.position[1]===s.position[1];
const present=(v,p,s)=>v?.localId===p.localId&&v.cid===p.cid&&v.generation===p.generation&&at(v,s);
const stamp=h=>({epochId:epoch,worldVersion:h.world_version,sceneRevision:h.scene_rev,worldMs:h.world_ms,motionMs:h.motion_ms});
const current=(a,h)=>a?.epochId===epoch&&a.worldVersion===h.worldVersion&&a.sceneRevision===h.sceneRevision&&
 a.sampleWorldMs===h.worldMs;
function confirmWait(q,head,observed,site,guide,patient,offer){
 let cursor=q.world_ms,v=q.world_version,rev=q.scene_rev;
 const seen=new Set();
 requireFact(Array.isArray(observed)&&observed.length>=1&&observed.length<=64&&head.worldMs-cursor>=600000);
 for(const x of observed){
  requireFact(x?.source==='authoritative-scene'&&x.immutable===true&&x.epochId===epoch&&x.offer===offer&&
   x.queue===q.request_id&&key(x.id)&&!seen.has(x.id)&&x.startMs===cursor&&Number.isSafeInteger(x.endMs)&&
   x.endMs>cursor&&x.endMs-cursor<=60000&&x.endMs<=head.worldMs&&Number.isSafeInteger(x.worldVersion)&&
   x.worldVersion>v&&x.worldVersion<=head.worldVersion&&Number.isSafeInteger(x.sceneRevision)&&
   x.sceneRevision>rev&&x.sceneRevision<=head.sceneRevision&&present(x.guide,guide,site.reception)&&
   present(x.patient,patient,site.waiting));
  seen.add(x.id);cursor=x.endMs;v=x.worldVersion;rev=x.sceneRevision;
 }
 requireFact(cursor===head.worldMs);
 return [...seen];
}

export function createCommunityIntake({db,map,workplaces,readScene}={}){
 requireFact(db?.prepare&&db.batch&&typeof readScene==='function'&&typeof workplaces?.workplaceSpace==='function');
 const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,
  serverPrincipal:'server:'+pilotId,additionalRoles:roleCatalogForSector(4),readAuthority:()=>null});
 const one=(sql,...a)=>a.length?db.prepare(sql).bind(...a).first():db.prepare(sql).first();
 const state=()=>one('SELECT * FROM pop_pilot_community_open WHERE '+gate);
 const log=id=>one('SELECT * FROM pop_pilot_community_event WHERE request_id=? AND '+gate,id);
 async function staff(k,doctor){
  const localId=doctor?k.doctor_id:k.guide_id,person=await readPilotLocalIdentity(db,{pilotId,epoch,localId});
  requireFact(person?.ok&&person.formal===false&&person.synthetic===true&&person.principalKind==='npc'&&
   person.city===k.city&&person.cid===(doctor?k.doctor_cid:k.guide_cid));
  const a=await economy.readAssignmentForSubject(person);
  requireFact(a?.active===true&&a.formal===false&&a.epoch===epoch&&a.employerOpen===true&&a.sector===4&&
   a.districtId===k.district_id&&a.city===k.city&&a.economyRevision===k.economy_rev&&
   a.roleKey===(doctor?'base:0':'extra:medical-receptionist')&&a.employerId===(doctor?k.hospital_id:k.clinic_id)&&
   a.site?.city===k.city&&a.site.sector===4&&a.site.floor===1&&a.wagePerShift>0);
  const shift=scheduleIntent(a.shifts,a.shiftGroup,doctor?k.start_ms:k.world_ms,a.calendar);
  requireFact(shift?.scheduled&&Number.isSafeInteger(shift.shiftStart));
  if(doctor)requireFact(civicWorksite(map,a.site)&&shift.shiftStart<=k.start_ms&&
   shift.shiftStart+a.shifts[a.shiftGroup].durationMinutes*60000>=k.close_ms);
  else requireFact(a.site.plotId===k.plot_id);
  return {localId,cid:a.cid,generation:a.generation,city:a.city,homePlotId:person.homePlotId,
   shiftStart:shift.shiftStart,assignment:a.assignmentId,revision:a.assignmentRevision,employerRevision:a.employerContractRevision};
 }
 async function act(input){
  if(!key(input?.requestId)||!steps.includes(input.op)||Object.keys(input).sort().join(',')!=='op,requestId')
   return fail('invalid-intake');
  try{
   const {requestId,op}=input;
   const k=await state();requireFact(k);
   const head=stamp(k),site=communityClinic(map,workplaces,k.city,k.plot_id);
   const patient={localId:k.patient_id,cid:k.patient_cid,generation:k.generation,city:k.city,homePlotId:k.home_plot};
   const guide=await staff(k,false),doctor=await staff(k,true);
   const proof=await readScene(Object.freeze({...head}),Object.freeze({offer:k.permit,op,patientCid:k.patient_cid,
    guideCid:k.guide_cid,doctorCid:k.doctor_cid}));
   requireFact(site&&current(proof,head)&&proof.approved===true&&proof.formal===false&&proof.source===communityScope.mode&&
    proof.patientConsent===true&&proof.bookingApproved===true&&proof.offer===k.permit&&proof.guideAssignment===guide.assignment&&
    proof.doctorAssignment===doctor.assignment&&proof.patientCid===k.patient_cid&&proof.stationId===site.reception.id&&
    proof.waitingId===site.waiting.id&&present(proof.guide,guide,site.reception));
   const replay=prior=>prior?.op===op&&prior.offer===k.permit&&prior.patient_cid===k.patient_cid?
    ok({replayed:true}):fail('request-conflict');
   const previous=await log(requestId);
   if(previous)return replay(previous);
   if(steps[k.stage]!==op)return fail('stale-intake');
   if(k.world_ms>=k.start_ms||!k.forms||!k.places||k.stock<1||k.balance<12)return fail('resources-unavailable');
   const prior=k.stage?await one('SELECT * FROM pop_pilot_community_event WHERE stage=?',k.stage-1):null;
   const data=prior&&JSON.parse(prior.record);
   if(prior)requireFact(data.guideAssignment===guide.assignment&&data.shiftStart===guide.shiftStart&&
    data.doctorAssignment===doctor.assignment&&prior.economy_rev===k.economy_rev);
   const record={guideAssignment:guide.assignment,doctorAssignment:doctor.assignment,shiftStart:guide.shiftStart,
    employeeStation:site.reception.id,patientStation:site.waiting.id,fee:0};
   const journey={map,workplaces,plotId:k.plot_id};
   if(op==='queue'){
    const employee=verifyCommunityArrival({...journey,person:guide,target:'reception',others:[]},proof.guideTrip,head);
    const arrival=verifyCommunityArrival({...journey,person:patient,target:'waiting',others:[site.reception]},proof.trip,head);
    requireFact(employee&&arrival&&employee.endMs<=proof.trip.beginMs&&arrival.endMs===k.world_ms&&
     present(proof.patient,patient,site.waiting));
    Object.assign(record,{employee,arrival,formUsed:1});
   }else if(op==='refer'){
    requireFact(present(proof.patient,patient,site.waiting));
    record.attendance=confirmWait(prior,head,proof.intervals,site,guide,patient,k.permit);
    Object.assign(record,{queuedAt:prior.world_ms,arrival:data.arrival,appointmentStart:k.start_ms,placeUsed:1});
   }else{
    const arrival=verifyCommunityArrival({...journey,person:patient,target:'return',from:data.arrival,
     others:[site.reception]},proof.trip,head);
    requireFact(arrival&&proof.trip.beginMs===prior.world_ms&&arrival.endMs===k.world_ms&&present(proof.patient,patient,arrival));
    record.arrival=arrival;
   }
   const args=[pilotId,epoch,requestId,k.stage,op,k.world_version,k.scene_rev,k.world_ms,k.motion_ms,k.economy_rev,
    k.guide_cid,k.doctor_cid,k.patient_cid,k.permit,JSON.stringify(record)];
   try{
    const saved=await one('INSERT INTO pop_pilot_community_event SELECT '+args.map(()=>'?').join(',')+
     ' WHERE '+gate+' RETURNING request_id',...args);
    if(saved?.request_id===requestId)return ok({replayed:false});
   }catch{/* Resolve competing receipts by the immutable request key. */}
   return replay(await log(requestId));
  }catch{return fail('intake-unavailable')}
 }
 // Recheck authorization before returning a minimal, non-clinical summary.
 async function history(){
  try{
   const status=()=>one(`SELECT s.permit,s.patient_cid,s.forms,s.places,h.*,(SELECT count(*) FROM pop_pilot_community_event) events,
    (SELECT world_ms FROM pop_pilot_community_event WHERE stage=0) queued,
    (SELECT world_ms FROM pop_pilot_community_event WHERE stage=1) referred,
    (SELECT a.before_balance-a.after_balance FROM pop_pilot_clinic_actions a JOIN pop_pilot_duty_receipt d
     ON d.request_id='clinic:'||a.request_id AND d.epoch_id=a.epoch AND d.kind='service'
      AND d.proof_key='clinician:'||a.request_id AND d.cid=a.doctor_cid
     WHERE a.op='care' AND a.patient_cid=s.patient_cid AND a.employer_id=s.hospital_id
      AND json_extract(a.service,'$.verified.ok')=1) charge
    FROM pop_pilot_community_slot s JOIN pop_pilot_duty_head h ON h.epoch_id=s.epoch WHERE `+gate);
   const k=await status();
   requireFact(k);
   const h=stamp(k),p=await readScene(Object.freeze({...h}),{op:'history',offer:k.permit,patientCid:k.patient_cid});
   requireFact(current(p,h)&&p.source===communityScope.mode&&p.offer===k.permit&&p.patientCid===k.patient_cid&&
    p.formal===false&&p.approved===true&&p.patientConsent===true);
   const after=await status();
   requireFact(after&&Object.keys(k).every(name=>after[name]===k[name]));
   return ok({steps:k.events,waitingMinutes:k.referred?(k.referred-k.queued)/60000:null,
    remainingForms:k.forms-Number(k.events>=1),availableAppointments:k.places-Number(k.events>=2),
    referred:k.events>=2,returned:k.events===3,originalService:k.charge!=null,hospitalCharge:k.charge??0});
  }catch{return fail('history-unavailable')}
 }
 return Object.freeze({act,history});
}
