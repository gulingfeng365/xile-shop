// Dedicated synthetic nonplayer doctor/patient service. Reuses actual game
// clinic act (stock, recovery, debit, unit cash), not a made-up "doctor" button.
// Real formal residents/accounts, health, inventories and money are untouched.
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {clinicEvent,readOccupationServiceEvent} from './world63-occupation-service-event.mjs';
import {create,act} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {identity,locate} from '../../site/city2d-routine.js';
import {address} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
export const clinicPilotBootstrap=Symbol('explicit-private-clinic-patient-and-unit-proof');
const mode='isolated-nonplayer-v1',key=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(x),local=x=>typeof x==='string'&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(x);
const N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const scopeOk=c=>key(c?.pilotId)&&key(c?.epoch)&&c.epoch.startsWith('synthetic.')&&c.mode===mode;
const no=code=>({ok:false,code,formal:false,clock:'private-discrete-test-clock'}),yes=x=>({ok:true,formal:false,clock:'private-discrete-test-clock',...x});
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
const headKeys=['epochId','worldVersion','sceneRevision','worldMs','motionMs'];
const same=(a,b,keys)=>!!(a&&b&&keys.every(k=>a[k]===b[k]));
const desk=[420,250],receivingPoint=[420,290],exit=[420,490],room=city=>'district-'+city+'-4:1';
const at=(p,r,xy)=>p?.room===r&&p.position?.[0]===xy[0]&&p.position?.[1]===xy[1];
const exactProof=(r,p,cid)=>r?.local_id===p.localId&&r.cid===cid&&r.generation===p.generation&&r.city===p.city&&r.home_plot===p.homePlotId&&r.proof_id===p.proofId&&r.proof_revision===p.proofRevision;
function context(db,scope){
 const base=[scope.pilotId,scope.epoch],one=(sql,...args)=>db.prepare(sql).bind(...args).first(),
 head=()=>one("SELECT epoch_id AS epochId,world_version AS worldVersion,scene_rev AS sceneRevision,world_ms AS worldMs,motion_ms AS motionMs FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1' AND "+guard,scope.epoch,...base),
 patient=()=>one('SELECT * FROM pop_pilot_clinic_patient WHERE pilot_id=? AND epoch=? AND '+guard,...base,...base),
 unit=()=>one('SELECT * FROM pop_pilot_clinic_unit WHERE pilot_id=? AND epoch=? AND '+guard,...base,...base),
 receipt=requestId=>one('SELECT * FROM pop_pilot_clinic_actions WHERE pilot_id=? AND epoch=? AND request_id=? AND '+guard,...base,requestId,...base);
 return {base,one,head,patient,unit,receipt};
}
export async function initializePrivateClinicPilot(db,scope,proof,authority){
 if(authority!==clinicPilotBootstrap||!scopeOk(scope)||proof?.formal!==false||proof.source!=='approved-synthetic-patient-and-clinic-unit'||!local(proof.patient?.localId)||!key(proof.patient.proofId)||!N(proof.patient.proofRevision,1)||!N(proof.patient.generation,1)||
  !N(proof.patient.city,0,62)||!N(proof.patient.health,1,100)||!N(proof.patient.energy,0,100)||!N(proof.patient.balance,0,1000)||
  !key(proof.unit?.employerId)||!proof.unit.employerId.startsWith('pilot:')||!key(proof.unit.proofId)||proof.unit.city!==proof.patient.city||!N(proof.unit.stock,1,100)||!N(proof.unit.cash,0,10000))return no('clinic-bootstrap-unapproved');
 try{
  const {patient:p,unit:u}=proof,c=context(db,scope),h=await c.head(),home=readLocalResidentEvidence({city:p.city,localId:p.localId});
  if(!h||!home.ok||home.mapIdentity.student!==false||home.home.plotId!==p.homePlotId)return no('patient-map-identity-unverified');
  const cid='npc-pilot-patient:'+scope.pilotId+':'+scope.epoch+':'+p.localId+':g'+p.generation,firm=u.city*12+4,map=pilotSceneMap(),adr=address(u.city,4);
  const site=map.at(adr.i*width,originY(adr.j));
  if(!site?.lots?.some(l=>l.plotId===adr.id&&l.use==='healthcare')||!site.stops[adr.id])return no('clinic-map-unavailable');
  const prior=await c.patient(),priorUnit=await c.unit();
  if(prior||priorUnit)return exactProof(prior,p,cid)&&priorUnit?.employer_id===u.employerId&&priorUnit.proof_id===u.proofId&&priorUnit.city===u.city?yes({replayed:true}):no('clinic-bootstrap-conflict');
  const person={...newBlankPlayer(),health:p.health,energy:p.energy},base=c.base;
  const insertUnit=db.prepare('INSERT INTO pop_pilot_clinic_unit SELECT ?,?,?,?,?,?,?,? WHERE '+guard+
   ' AND EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=?)').bind(...base,u.employerId,u.city,firm,u.proofId,u.stock,u.cash,...base,scope.epoch);
  const insertPatient=db.prepare('INSERT INTO pop_pilot_clinic_patient(pilot_id,epoch,local_id,cid,generation,city,home_plot,proof_id,proof_revision,balance,body) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(...base,p.localId,cid,p.generation,p.city,p.homePlotId,p.proofId,p.proofRevision,p.balance,JSON.stringify(person));
  // Both records are created in one transaction. A negative patient gate
  // must not create a partial unit; throw inside SQL if no approved row.
  const existing=await c.one('SELECT local_id FROM pop_pilot_identity_attested WHERE pilot_id=? AND epoch=? AND local_id=?',...base,p.localId);if(existing)return no('patient-is-worker');
  await db.batch([insertUnit,insertPatient]);
  return exactProof(await c.patient(),p,cid)&&(await c.unit())?.employer_id===u.employerId?yes({replayed:false}):no('clinic-bootstrap-unavailable');
 }catch{return no('clinic-bootstrap-unavailable')}
}
export function createPrivateClinicOwner(db,scope){
 if(!scopeOk(scope)||!db?.prepare)throw Error('private clinic scope required');
 const c=context(db,scope),map=pilotSceneMap(),economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId:scope.pilotId,epoch:scope.epoch,serverPrincipal:'private-clinic-service'});
 async function doctor(selection){
  if(!local(selection))return null;
  const h=await c.head();if(!h||!N(h.worldVersion,1)||!N(h.sceneRevision,1)||!N(h.worldMs)||!N(h.motionMs))return null;
  const i=await readPilotLocalIdentity(db,{...scope,localId:selection});if(!i?.ok||i.formal!==false||i.synthetic!==true)return null;
  const a=await economy.readAssignmentForSubject({localId:selection,cid:i.cid,generation:i.generation,identityRevision:i.revision});
  if(!a||a.formal!==false||a.active!==true||a.sector!==4||a.roleKey!=='base:0'||a.city!==i.city||a.site?.plotId!=='district-'+i.city+'-4'||a.site.floor!==1||a.desk?.room!==room(i.city)||a.desk.position[0]!==desk[0]||a.desk.position[1]!==desk[1]||!N(a.employerContractRevision,1))return null;
  const row=await c.one('SELECT * FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=? AND '+guard,...c.base,selection,...c.base);
  if(!row||row.cid!==i.cid||row.generation!==i.generation)return null;
  const v=JSON.parse(row.body);
  if(v.seq!==row.seq||v.phase!=='arrived'||!at(v,room(i.city),desk)||v.identityRevision!==i.revision||v.assignmentId!==a.assignmentId||v.assignmentRevision!==a.assignmentRevision||v.employerId!==a.employerId||v.employerRevision!==a.employerContractRevision||v.roleKey!==a.roleKey||v.crossedDoors!==2)return null;
  const sh=scheduleIntent(a.shifts,a.shiftGroup,h.worldMs,a.calendar);if(!sh?.scheduled)return null;
  const cc=await c.one("SELECT * FROM pop_pilot_duty_receipt WHERE epoch_id=? AND actor_index=? AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND employer_id=? AND employer_rev=? AND role_key=? AND shift_start=? AND kind='checkin' AND "+guard,scope.epoch,i.actorIndex,i.cid,i.generation,a.assignmentId,a.assignmentRevision,a.employerId,a.employerContractRevision,a.roleKey,sh.shiftStart,...c.base);
  if(!cc||cc.performed_at>h.worldMs)return null;
  const p=await c.patient(),u=await c.unit();if(!p||!u||p.city!==i.city||u.city!==i.city||p.local_id===selection||p.cid===i.cid||u.employer_id!==a.employerId||u.firm_index!==i.city*12+4)return null;
  const home=readLocalResidentEvidence({city:p.city,localId:p.local_id});
  if(!home.ok||home.mapIdentity.student||home.home.plotId!==p.home_plot)return null;
  const m=p.motion?JSON.parse(p.motion):null;if(m&&(m.seq!==p.seq||m.localId!==p.local_id||m.cid!==p.cid||m.generation!==p.generation))return null;
  return same(h,await c.head(),headKeys)?{h,i,a,row,v,sh,cc,p,u,home,m}:null;
 }
 function initial(k){
  const {p,home}=k,real=identity(p.local_id),rest=locate(map,real,home.routineProof.sampleWorldMs,[],{},false);
  if(!rest||rest.room!==home.home.room)return null;
  const adr=address(p.city,4),door=map.at(adr.i*width,originY(adr.j)).stops[adr.id]?.slice(0,2),point=[rest.x,rest.y];
  if(!door)return null;
  const segments=[pilotScenePath(map,home.home.room,p.city,point,exit),pilotScenePath(map,'street',p.city,home.home.door,door),pilotScenePath(map,room(p.city),p.city,exit,receivingPoint)];
  return segments.some(x=>!x)?null:{localId:p.local_id,cid:p.cid,generation:p.generation,city:p.city,room:home.home.room,position:point,segments,seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',crossedDoors:0,visitedRooms:[home.home.room]};
 }
 async function treat(k,requestId){
  if(k.m?.phase!=='arrived'||!at(k.m,room(k.i.city),receivingPoint)||k.m.crossedDoors!==2||k.p.balance<12||k.u.stock<1)return null;
  const prior=JSON.parse(k.p.body),state=create(k.h.worldMs),patientKey=k.p.cid,firm=state.firms[k.u.firm_index];
  if(firm?.sector!==4||firm.city!==k.i.city)return null;
  state.people[patientKey]=prior;firm.stock=k.u.stock;firm.cash=k.u.cash;
  const cmd={type:'clinic',firm:k.u.firm_index,request:requestId},delta=act(state,patientKey,cmd,null,{room:k.m.room,x:k.m.position[0],y:k.m.position[1]});
  if(delta!==-12||firm.stock!==k.u.stock-1||firm.cash!==k.u.cash+12)return null;
  const event=clinicEvent({command:JSON.stringify(cmd),request_id:requestId,world_ms:k.h.worldMs,version:k.h.worldVersion,delta,actor:patientKey},{id:k.a.employerId,city:k.i.city,sector:4,firmIndex:k.u.firm_index,confirmed:true,receiptId:requestId,room:k.v.room});
  if(!event)return null;
  const principal={id:k.i.id,cid:k.i.cid,generation:k.i.generation},duty={...k.h,...principal,ok:true,sector:4,roleKey:k.a.roleKey,room:k.v.room,city:k.i.city,x:k.v.position[0],y:k.v.position[1],sampleWorldMs:k.h.worldMs,employerId:k.a.employerId,assignmentRevision:k.a.assignmentRevision,employerRevision:k.a.employerContractRevision,shiftStart:k.sh.shiftStart,intent:'work',state:'working',confirmedOnDuty:true};
  const proof={...k.h,...principal,source:'service-owner',principalKind:'npc',kind:'clinic',participation:'clinician',receiptId:'clinician:'+requestId,employerId:k.a.employerId,roleKey:k.a.roleKey,assignmentRevision:k.a.assignmentRevision,employerRevision:k.a.employerContractRevision,shiftStart:k.sh.shiftStart,reference:event.reference,performedAt:k.h.worldMs};
  const verified=await readOccupationServiceEvent(duty,'clinic',{readHead:c.head,readPerformer:()=>proof,readEvent:()=>({...k.h,source:'service-owner',event})});
  return verified.ok?{body:JSON.stringify(state.people[patientKey]),balance:k.p.balance+delta,stock:firm.stock,cash:firm.cash,service:{verified,price:-delta}}:null;
 }
 function viewFields(k,patientMotion=k.m,body=k.p.body,balance=k.p.balance,stock=k.u.stock,cash=k.u.cash,service=null){
  const p=JSON.parse(body),m=patientMotion;
  return {doctor:{localId:k.i.id,room:k.v.room,x:k.v.position[0],y:k.v.position[1],confirmedOnDuty:true},patient:{localId:k.p.local_id,phase:m?.phase??'not-started',room:m?.room??null,x:m?.position[0]??null,y:m?.position[1]??null,walkedMetres:m?m.walked/24:0,health:p.health,energy:p.energy,balance},
   unit:{employerId:k.u.employer_id,stock,cash,currency:'联邦币',ledger:'isolated-clinic-only'},
   careReady:m?.phase==='arrived'&&at(m,room(k.i.city),receivingPoint)&&m.crossedDoors===2&&balance>=12&&stock>0&&(p.health<100||p.energy<=60||Object.keys(p.habits||{}).length>0),service:service?{label:service.verified.label,price:service.price,paidWage:false,completedShift:false}:null};
 }
 async function action(op,q={}){
  if(!key(q.requestId)||!local(q.selection)||Object.keys(q).some(k=>k!=='requestId'&&k!=='selection'))return no('invalid-request');
  try{
   const k=await doctor(q.selection);if(!k)return no('doctor-assignment-desk-or-patient-unavailable');
   const old=await c.receipt(q.requestId);
   if(old)return old.doctor_id===q.selection&&old.op===op&&old.doctor_cid===k.i.cid&&old.patient_cid===k.p.cid?yes({replayed:true,...viewFields(k,JSON.parse(old.patient_motion),old.after_body,old.after_balance,old.after_stock,old.after_cash,old.service&&JSON.parse(old.service))}):no('request-conflict');
   let m=k.m,out={body:k.p.body,balance:k.p.balance,stock:k.u.stock,cash:k.u.cash,service:null},step=0;
   if(op==='patient-start'){if(m)return no('patient-already-in-scene');m=initial(k);}
   if(op==='patient-step'){if(!m||m.phase==='arrived')return no('no-patient-journey');m=pilotSceneAdvance(map,m,[k.v],k.h);step=stepMs;}
   if(op==='care'){out=await treat(k,q.requestId);if(!out)return no('actual-clinic-care-not-available');}
   if(!m)return no('patient-route-unavailable');
   const vals=[...c.base,q.requestId,q.selection,op,k.h.worldVersion,k.h.sceneRevision,k.h.worldMs,k.h.motionMs,k.a.economyRevision,k.row.seq,k.i.cid,k.i.generation,k.i.revision,k.i.actorIndex,k.a.assignmentId,k.a.assignmentRevision,k.a.employerId,k.a.employerContractRevision,k.a.roleKey,k.sh.shiftStart,k.p.seq,k.p.cid,k.p.proof_revision,k.p.body,out.body,JSON.stringify(m),k.p.balance,out.balance,k.u.stock,out.stock,k.u.cash,out.cash,k.h.worldMs+step,k.h.motionMs+step,out.service?JSON.stringify(out.service):null];
   try{await c.one('INSERT INTO pop_pilot_clinic_actions VALUES('+vals.map(()=>'?').join(',')+') RETURNING request_id',...vals)}catch{return no('clinic-snapshot-or-receipt-conflict')}
   return yes({replayed:false,...viewFields(k,m,out.body,out.balance,out.stock,out.cash,out.service)});
  }catch{return no('clinic-owner-unavailable')}
 }
 async function view(selection){
  try{
   const k=await doctor(selection);if(!k)return no('doctor-or-patient-unavailable');
   // A durable service summary is not inferred from patient health or a button.
   // Match the exact clinician receipt, assignment, shift and current ledger.
   const r=await c.one(`SELECT a.service,a.after_body,a.after_balance,a.after_stock,a.after_cash FROM pop_pilot_clinic_actions a
    JOIN pop_pilot_duty_receipt d ON d.epoch_id=a.epoch AND d.request_id='clinic:'||a.request_id AND d.kind='service'
     AND d.actor_index=a.doctor_index AND d.cid=a.doctor_cid AND d.generation=a.doctor_gen AND d.assignment_id=a.assignment_id AND d.assignment_rev=a.assignment_rev
     AND d.employer_id=a.employer_id AND d.employer_rev=a.employer_rev AND d.role_key=a.role_key AND d.shift_start=a.shift_start
     AND d.reference_key='clinic:'||a.request_id AND d.proof_key='clinician:'||a.request_id AND d.performed_at=a.expected_ms
    WHERE a.pilot_id=? AND a.epoch=? AND a.doctor_id=? AND a.op='care' AND a.doctor_cid=? AND a.patient_cid=? AND a.assignment_id=? AND a.assignment_rev=? AND a.employer_rev=? AND a.shift_start=?
     AND a.after_body=? AND a.after_balance=? AND a.after_stock=? AND a.after_cash=? AND `+guard+' ORDER BY a.expected_ms DESC LIMIT 1',
     ...c.base,selection,k.i.cid,k.p.cid,k.a.assignmentId,k.a.assignmentRevision,k.a.employerContractRevision,k.sh.shiftStart,
     k.p.body,k.p.balance,k.u.stock,k.u.cash,...c.base);
   const service=r?JSON.parse(r.service):null;
   if(service&&(service.verified?.ok!==true||service.verified.service!=='clinic'||service.verified.completedShift!==false||service.verified.payable!==false||service.price!==12))return no('clinic-service-receipt-unverified');
   return same(k.h,await c.head(),headKeys)?yes(viewFields(k,k.m,k.p.body,k.p.balance,k.u.stock,k.u.cash,service)):no('snapshot-changed');
  }catch{return no('clinic-owner-unavailable')}
 }
 return Object.freeze({startPatient:q=>action('patient-start',q),advancePatient:q=>action('patient-step',q),performCare:q=>action('care',q),view});
}
