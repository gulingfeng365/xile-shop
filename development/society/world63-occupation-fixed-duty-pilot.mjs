// Node-only closed rehearsal. Existing civic slots (5 per model firm) are NOT
// additional local-* vacancies. Never imports a production db, spawns a resident,
// grants a job/balance or posts a real shift. The two organizations that own
// identity and existing appointments are read independently on every view.
import {DatabaseSync} from 'node:sqlite';
import {readDutySceneMember,civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {occupationRole} from './world63-occupation-roster.mjs';
const AUTH='synthetic-fixed-duty-only',CIV='synthetic-occupation-npc-pilot-v1';
const exact=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]),N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,S=x=>typeof x==='string'&&x.length>0&&x.length<160;
const no=code=>({ok:false,code,formal:false}),stamp=['epochId','worldVersion'],subject=['id','cid','generation'];
export function openFixedDutyPilot(options={}){
 const {authorization,epochId,civil,map,readAppointment,readUnit,readClock,readPresence,readCheckIn}=options;
 if(authorization!==AUTH||!S(epochId)||!epochId.startsWith('synthetic.')||civil?.scope!==CIV||!map?.at||
 [readAppointment,readUnit,readClock,readPresence,readCheckIn].some(fn=>typeof fn!=='function')||
 Object.keys(options).some(k=>!['authorization','epochId','civil','map','readAppointment','readUnit','readClock','readPresence','readCheckIn'].includes(k)))throw Error('explicit isolated fixed duty sources required');
 const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE binding(i INTEGER PRIMARY KEY,cid TEXT NOT NULL UNIQUE,gen INTEGER NOT NULL,identity_rev INTEGER NOT NULL,appointment TEXT NOT NULL UNIQUE,appoint_rev INTEGER NOT NULL,unit TEXT NOT NULL,unit_rev INTEGER NOT NULL,shift_group INTEGER NOT NULL); CREATE TABLE attendance(i INTEGER NOT NULL,appointment TEXT NOT NULL,rev INTEGER NOT NULL,shift INTEGER NOT NULL,checked INTEGER NOT NULL,proof TEXT NOT NULL UNIQUE,PRIMARY KEY(i,appointment,rev,shift))');
 const row=i=>db.prepare('SELECT * FROM binding WHERE i=?').get(i);
 function now(){
  // Readers can advance a shared clock object in place. Compare independent frames.
  const clock=readClock(),h=clock&&Object.freeze({...clock}),v=civil.head();
  return h?.scope===AUTH&&h.paused===false&&exact(v,h,stamp)&&h.epochId===epochId&&N(h.worldVersion,1)&&N(h.worldMs)&&N(h.sceneRevision,1)?h:null;
 }
 function stable(a,b){return exact(a,b,[...stamp,'worldMs','sceneRevision']);}
 function resolve(i,h){
  if(!h||!N(i)||i>=3780)return null;
  const p=civil.read(i),firm=Math.floor(i/5),roleKey='base:'+i%5,w=p?.workplace;
  if(p?.scope!==CIV||p.synthetic!==true||p.formal!==false||p.epochId!==epochId||p.civilVerified!==true||p.assignmentVerified!==false||p.id!=='civic-'+i||p.index!==i||!S(p.cid)||!N(p.generation,1)||!N(p.revision,1)||!S(p.homeDistrictId)||!w||w.city!==Math.floor(i/60)||w.sector!==firm%12||w.firmId!==firm)return null;
  const a=readAppointment(i,h),e=readUnit(w.firmId,h);
  if(!a||a.scope!==AUTH||a.source!=='existing-fixed-appointment'||a.approved!==true||a.workingEligible!==true||a.qualificationVerified!==true||a.released===true||!exact(a,h,stamp)||!exact(a,p,subject)||a.identityRevision!==p.revision||!S(a.appointmentId)||!N(a.revision,1)||a.firmId!==firm||a.roleKey!==roleKey||a.slot!==i%5||!N(a.shiftGroup)||!e||e.scope!==AUTH||e.source!=='existing-fixed-unit'||e.reservedSeats!==5||e.open!==true||!exact(e,h,stamp)||!N(e.revision,1)||e.revision!==a.employerRevision||!S(e.id)||e.id!==a.employerId||e.city!==w.city||e.sector!==w.sector||e.firmId!==firm||e.districtId!==w.districtId||!e.roles?.includes(roleKey)||!occupationRole(e,roleKey)||!scheduleIntent(e.shifts,a.shiftGroup,h.worldMs,a.calendar))return null;
  const site=civicWorksite(map,e.site);if(!site||site.city!==e.city||site.sector!==e.sector)return null;
  return {p,a,e,site};
 }
 const validRow=(b,k)=>b&&b.cid===k.p.cid&&b.gen===k.p.generation&&b.identity_rev===k.p.revision&&b.appointment===k.a.appointmentId&&b.appoint_rev===k.a.revision&&b.unit===k.e.id&&b.unit_rev===k.e.revision&&b.shift_group===k.a.shiftGroup;
 function tx(work){db.exec('BEGIN IMMEDIATE');try{const x=work();db.exec(x.ok?'COMMIT':'ROLLBACK');return x}catch{db.exec('ROLLBACK');return no('pilot-conflict')}}
 const persist=i=>tx(()=>{
  const h=now(),k=resolve(i,h);if(!k)return no('no-existing-confirmed-appointment');const b=row(i);
  if(!stable(h,now()))return no('snapshot-changed');
  if(b)return validRow(b,k)?{ok:true,replayed:true,newJobs:0,formal:false}:no('assignment-changed');
  db.prepare('INSERT INTO binding VALUES(?,?,?,?,?,?,?,?,?)').run(i,k.p.cid,k.p.generation,k.p.revision,k.a.appointmentId,k.a.revision,k.e.id,k.e.revision,k.a.shiftGroup);
  return {ok:true,replayed:false,newJobs:0,formal:false};
 });
 function projected(i,k,h,receipt){
  const {p,a,e}=k,subject={id:p.id,cid:p.cid,generation:p.generation},base={epochId,worldVersion:h.worldVersion};
  const position=readPresence(i,h);
  if(position?.scope!==AUTH||position?.sceneRevision!==h.sceneRevision)return no('missing-physical-scene');
  return readDutySceneMember(map,{index:i,epochId,expectedVersion:h.worldVersion,worldMs:h.worldMs},{
   readIdentity:()=>({...p,...base,ok:true,blocked:[]}),readAssignment:()=>({...a,...base,confirmed:true,active:true,city:e.city,sector:e.sector}),
   readEmployer:()=>e,readPresence:()=>position,readAttendance:()=>receipt?{...base,...subject,source:'employer-attendance',active:true,employerId:e.id,assignmentRevision:a.revision,employerRevision:e.revision,shiftStart:receipt.shift,checkedInAt:receipt.checked}:null
  });
 }
 function view(i){
  const h=now(),k=resolve(i,h);if(!k||!validRow(row(i),k))return no('not-currently-bound');
  const shift=scheduleIntent(k.e.shifts,k.a.shiftGroup,h.worldMs,k.a.calendar),rec=shift?.scheduled?db.prepare('SELECT shift,checked FROM attendance WHERE i=? AND appointment=? AND rev=? AND shift=?').get(i,k.a.appointmentId,k.a.revision,shift.shiftStart):null;
  const v=projected(i,k,h,rec);return stable(h,now())?{...v,formal:false,synthetic:true,payable:false}:no('snapshot-changed');
 }
 function checkIn(i){return tx(()=>{
  const h=now(),k=resolve(i,h);if(!k||!validRow(row(i),k))return no('not-currently-bound');
  const v=projected(i,k,h,null),r=readCheckIn(i,h);
  if(v.state!=='arrived-not-checked-in'||r?.source!=='synthetic-local-desk'||r.scope!==AUTH||!S(r.proofId)||!exact(r,h,stamp)||r.sceneRevision!==h.sceneRevision||!exact(r,k.p,subject)||r.appointmentId!==k.a.appointmentId||r.appointmentRevision!==k.a.revision||r.employerId!==k.e.id||r.employerRevision!==k.e.revision||r.room!==v.room||r.room!==k.site.room||r.city!==v.city||r.position?.[0]!==v.x||r.position?.[1]!==v.y||r.shiftStart!==v.shiftStart||r.checkedAt!==h.worldMs||k.e.desk?.room!==v.room||k.e.desk?.source!=='mapped-default-service-point'||k.e.desk?.position?.[0]!==420||k.e.desk?.position?.[1]!==250||Math.hypot(v.x-420,v.y-250)>28||blocker(v.room,v.x,v.y,map,true))return no('physical-checkin-unverified');
  if(!stable(h,now()))return no('snapshot-changed');
  const old=db.prepare('SELECT * FROM attendance WHERE i=? AND appointment=? AND rev=? AND shift=?').get(i,k.a.appointmentId,k.a.revision,v.shiftStart);
  if(old&&old.proof!==r.proofId)return no('shift-already-checked-in');
  if(!old)db.prepare('INSERT INTO attendance VALUES(?,?,?,?,?,?)').run(i,k.a.appointmentId,k.a.revision,v.shiftStart,h.worldMs,r.proofId);
  return {ok:true,replayed:!!old,formal:false,newJobs:0,paid:0,dispatchEligible:false};
 })}
 return Object.freeze({persist,view,checkIn,counts:()=>({bound:db.prepare('SELECT count(*) n FROM binding').get().n,checkIns:db.prepare('SELECT count(*) n FROM attendance').get().n,createdJobs:0,moneyMoved:0}),close:()=>db.close()});
}
