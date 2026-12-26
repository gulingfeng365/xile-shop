// Isolated synthetic operator. All movement, waiting, intake and pay use
// server-owned original services, not arguments or measurements from UI.
import {communityScope,communityMarker,createCommunityIntake} from './world63-health-service-community.mjs';
import {openCommunityWork} from './world63-health-service-community-work.mjs';
import {communityClinic,communityJourney} from './world63-health-service-community-route.mjs';
import {clinicMap} from './world63-health-community-map.mjs';
import * as workplaces from './world63-workplace-space.mjs';
import {createPilotSceneOwner,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {createPrivateClinicOwner} from './world63-occupation-clinic-pilot.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createPilotPayrollCoordinator} from './world63-occupation-pilot-payroll.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';

const {pilotId,epoch}=communityScope,principal='server:'+pilotId,catalog=roleCatalogForSector(4);
const same=(x,y)=>!!x&&!!y&&Object.keys(y).every(k=>x[k]===y[k]);
const requireFact=x=>{if(!x)throw Error('community operator state unavailable')};
const denied=()=>({ok:false,formal:false,synthetic:true,code:'community-operator-unavailable'});
const exactRequest=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{16,40}$/.test(x);
const operations=Object.freeze(['guide-start','guide-step','guide-wait','guide-checkin','guide-hold','staff-counter',
 'patient-community-start','patient-community-step','community-queue','community-wait','community-refer',
 'doctor-start','doctor-step','doctor-wait','doctor-checkin','community-depart','doctor-hold',
 'hospital-start','hospital-step','hospital-work','hospital-care','guide-wage','doctor-wage']);
export {operations as communityOperations};
const clockFields=h=>({epochId:h.epoch_id,worldVersion:h.world_version,sceneRevision:h.scene_rev,worldMs:h.world_ms,motionMs:h.motion_ms});
const pose=v=>({localId:v.localId,cid:v.cid,generation:v.generation,room:v.room,position:v.position});
let privateMap;
export function createCommunityOperator(db,{sceneFactory=createPilotSceneOwner,clinicFactory=createPrivateClinicOwner}={}){
 requireFact(db?.prepare&&db.batch);
 const map=privateMap??=clinicMap(workplaces);
 const prep=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
 const one=(sql,...args)=>prep(sql,...args).first(),all=async(sql,...args)=>(await prep(sql,...args).all()).results;
 const hrow=()=>one('SELECT * FROM pop_pilot_duty_head WHERE epoch_id=? AND '+communityMarker,epoch);
 async function readContext(){
  const h=await hrow();
  const s=await one('SELECT * FROM pop_pilot_community_slot WHERE pilot_id=? AND epoch=? AND '+communityMarker,pilotId,epoch);
  const o=await one('SELECT * FROM pop_pilot_community_operator WHERE pilot_id=? AND epoch=? AND '+communityMarker,pilotId,epoch);
  const p=await one('SELECT * FROM pop_pilot_clinic_patient WHERE pilot_id=? AND epoch=? AND cid=?',pilotId,epoch,s?.patient_cid??'');
  requireFact(h&&s&&o&&p&&s.city===5&&s.guide_id==='local-11369-12494-0'&&s.doctor_id==='local-11357-12498-0'&&s.plot_id==='road-1041035586'&&p.local_id==='local-11362-12498-0'&&p.city===5);
  const site=communityClinic(map,workplaces,s.city,s.plot_id);requireFact(site);
  const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:principal,additionalRoles:catalog,readAuthority:()=>null});
  const staff=async(localId,role,id)=>{
   const i=await readPilotLocalIdentity(db,{...communityScope,localId});
   requireFact(i?.ok&&i.formal===false&&i.synthetic&&i.principalKind==='npc'&&i.city===5&&i.districtId===s.district_id);
   const a=await economy.readAssignmentForSubject({localId,cid:i.cid,generation:i.generation,identityRevision:i.revision});
   requireFact(a?.active&&a.employerOpen&&a.formal===false&&a.roleKey===role&&a.employerId===id&&a.localId===localId&&a.cid===i.cid&&a.city===5&&a.sector===4);
   return {i,a};
  };
  const [guide,doctor]=await Promise.all([staff(s.guide_id,'extra:medical-receptionist',s.clinic_id),staff(s.doctor_id,'base:0',s.hospital_id)]);
  requireFact(guide.a.economyRevision===doctor.a.economyRevision&&guide.i.cid!==doctor.i.cid&&![guide.i.cid,doctor.i.cid].includes(p.cid));
  const count=await one('SELECT count(*) n FROM pop_pilot_scene_state WHERE local_id NOT IN (?,?)',s.guide_id,s.doctor_id);requireFact(count?.n===0);
  requireFact(same(h,await hrow()));
  return {h,head:clockFields(h),s,o,state:JSON.parse(o.body),p,site,guide,doctor,economy};
 }
 const person=c=>({localId:c.p.local_id,cid:c.p.cid,generation:c.p.generation,city:c.p.city,homePlotId:c.p.home_plot});
 const readPermit=async(h,target)=>{
  const c=await readContext();const staff=target.action==='advance-clinic'?c.doctor:c.guide,{a,i}=staff;
  const station=staff===c.guide?c.site.reception:workplaces.workplaceSpace(map,a.site.plotId,1)?.stations.find(x=>x.roles?.includes(a.roleKey)&&x.position?.[0]===a.desk.position[0]&&x.position?.[1]===a.desk.position[1]);
  requireFact(station&&same(h,{...c.head,economyRevision:a.economyRevision})&&same(target,{offer:c.s.permit,selection:a.localId,cid:a.cid,generation:a.generation,actorIndex:i.actorIndex,roleKey:a.roleKey,assignmentId:a.assignmentId,assignmentRevision:a.assignmentRevision,employerId:a.employerId,employerRevision:a.employerContractRevision,identityRevision:a.identityRevision,stationId:station.id,waitingId:c.site.waiting.id})&&a.wagePerShift===12&&c.s.forms===1&&c.s.places===1);
  // Scope permits only these two original approved synthetic assignments.
  // Both records and exact site reservation were checked; no third body is admitted.
  return {...h,...target,source:'authorized-community-employer',approved:true,synthetic:true,formal:false,occupancyChecked:true,availableForStaff:true,qualified:true,funded:true,receipt:'community-contract-'+i.actorIndex,expiresAt:h.worldMs+3600000};
 };
 const work=()=>openCommunityWork({db,map,workplaces,readPermit});
 const scene=(c,guide=false)=>sceneFactory(db,communityScope,{economyOptions:{additionalRoles:catalog},...(guide?{community:work().station}:{})});
 const payroll=c=>createPilotPayrollCoordinator(db,{...communityScope,localIds:[c.s.doctor_id],serverPrincipal:principal,clockMode:'approved-isolated-test-clock',
  authorize:async q=>{try{const now=await readContext();return q.pilotId===pilotId&&q.epoch===epoch&&q.selection===now.s.doctor_id&&q.actorIndex===now.doctor.i.actorIndex&&q.assignmentRevision===now.doctor.a.assignmentRevision&&q.economyRevision===now.doctor.a.economyRevision}catch{return false}}});
 const records=()=>all('SELECT * FROM pop_pilot_community_event WHERE pilot_id=? AND epoch=? ORDER BY stage',pilotId,epoch);
 async function readScene(h,target){
  try{
   const c=await readContext(),v=c.state.journey;
   requireFact(same(h,c.head)&&target.offer===c.s.permit&&target.patientCid===c.p.cid);
   const base={offer:c.s.permit,source:communityScope.mode,formal:false,approved:true,patientConsent:true,bookingApproved:true,
    patientCid:c.p.cid,guideAssignment:c.guide.a.assignmentId,doctorAssignment:c.doctor.a.assignmentId,stationId:c.site.reception.id,waitingId:c.site.waiting.id,
    epochId:epoch,sampleWorldMs:h.worldMs,worldVersion:h.worldVersion,sceneRevision:h.sceneRevision};
   if(target.op==='history')return base;
   requireFact(target.guideCid===c.guide.i.cid&&target.doctorCid===c.doctor.i.cid&&v?.phase==='arrived');
   const counter=await work().counter();requireFact(counter);
   const patient=pose(v),arrived=await one("SELECT world_version+1 worldVersion,scene_rev+1 sceneRevision,next_ms endMs FROM pop_pilot_community_operator_receipt WHERE action='patient-community-step' ORDER BY revision DESC LIMIT 1");
   requireFact(arrived&&arrived.endMs===c.state.start.worldMs+v.seq*stepMs);
   const trip={...patient,source:'authoritative-scene',immutable:true,epochId:epoch,beginMs:c.state.start.worldMs,motionMs:c.state.start.motionMs,endMs:arrived.endMs,steps:v.seq,target:'waiting',worldVersion:arrived.worldVersion,sceneRevision:arrived.sceneRevision};
   const rs=await records(),waitRows=rs[0]?await all("SELECT request_id id,world_ms startMs,next_ms endMs,world_version+1 worldVersion,scene_rev+1 sceneRevision FROM pop_pilot_community_operator_receipt WHERE action='community-wait' AND world_ms>=? ORDER BY world_ms",rs[0].world_ms):[];
   const transferRows=rs[1]?await all("SELECT request_id id,expected_ms startMs,next_ms endMs,expected_world+1 worldVersion,expected_scene+1 sceneRevision FROM pop_pilot_scene_receipts WHERE local_id=? AND expected_ms>=? AND next_ms>expected_ms AND next_ms<=? ORDER BY expected_ms",c.s.doctor_id,rs[1].world_ms,h.worldMs):[];
   const spans=(rows,event)=>rows.map(r=>({...r,source:'authoritative-scene',immutable:true,epochId:epoch,offer:c.s.permit,queue:event.request_id,guide:counter.guide,patient}));
   return {...base,...counter,patient:c.p.motion?null:patient,trip,intervals:rs[0]?spans(waitRows,rs[0]):[],transferWait:rs[1]?spans(transferRows,rs[1]):[]};
  }catch{return null}
 }
 const service=()=>createCommunityIntake({db,map,workplaces,readScene});
 const clinic=()=>clinicFactory(db,communityScope,service().transfer);
 async function choose(){
  const c=await readContext(),rs=await records(),guideScene=await one('SELECT body FROM pop_pilot_scene_state WHERE local_id=?',c.s.guide_id),doctorScene=await one('SELECT body FROM pop_pilot_scene_state WHERE local_id=?',c.s.doctor_id);
  const gs=guideScene&&JSON.parse(guideScene.body),ds=doctorScene&&JSON.parse(doctorScene.body);
  const guideChecked=await one("SELECT 1 present FROM pop_pilot_duty_receipt WHERE cid=? AND kind='checkin'",c.guide.i.cid);
  const doctorChecked=await one("SELECT 1 present FROM pop_pilot_duty_receipt WHERE cid=? AND kind='checkin'",c.doctor.i.cid);
  const guideHeld=await one('SELECT 1 present FROM pop_pilot_work_held WHERE cid=?',c.guide.i.cid);
  const doctorHeld=await one('SELECT 1 present FROM pop_pilot_work_held WHERE cid=?',c.doctor.i.cid);
  const counter=await one('SELECT request_id,shift_end,body FROM pop_pilot_community_counter WHERE pilot_id=?',pilotId);
  const unit=await one('SELECT stock,cash FROM pop_pilot_clinic_unit WHERE pilot_id=?',pilotId);
  const paid=await all("SELECT request_id,intent,result FROM pop_pilot_economy_receipts WHERE kind='settle'");
  const paidActor=i=>paid.some(r=>String(JSON.parse(r.intent).shiftId??'').startsWith('trial-wage:'+i.actorIndex+':')&&JSON.parse(r.result).paid===12);
  let action=null,msg='';
  const guidePay=paidActor(c.guide.i),doctorPay=paidActor(c.doctor.i);
  if(!counter){
   if(!gs)action='guide-start';
   else if(gs.phase!=='arrived')action='guide-step';
   else if(!guideChecked)action=c.h.world_ms<c.s.start_ms-1500000?'guide-wait':'guide-checkin';
   else if(!guideHeld)action='guide-hold';
   else action='staff-counter';
  }else if(!c.state.journey)action='patient-community-start';
  else if(c.state.journey.phase!=='arrived')action='patient-community-step';
  else if(!rs.length)action='community-queue';
  else if(rs.length===1)action=c.h.world_ms-rs[0].world_ms<600000?'community-wait':'community-refer';
  else if(rs.length===2){
   if(!ds)action='doctor-start';
   else if(ds.phase!=='arrived')action='doctor-step';
   else if(!doctorChecked)action=c.h.world_ms<c.s.start_ms?'doctor-wait':'doctor-checkin';
   else action='community-depart';
  }else if(!doctorHeld&&!doctorPay)action='doctor-hold';
  else{
   const patientMotion=c.p.motion&&JSON.parse(c.p.motion),bill=await one("SELECT request_id FROM pop_pilot_clinic_actions WHERE op='care'");
   if(!patientMotion)action='hospital-start';
   else if(patientMotion.phase!=='arrived')action='hospital-step';
   else if(!bill){
    const v=await clinic().view(c.s.doctor_id);
    requireFact(v.ok);action=v.careReady?'hospital-care':'hospital-work';
   }else if(c.h.world_ms<c.s.close_ms)action='hospital-work';
   else if(!guidePay)action='guide-wage';
   else if(!doctorPay)action='doctor-wage';
   else msg='隔离班次已完成，收费与两机构结薪已各自记账。';
  }
  const foot=v=>v?Math.round((v.walked??0)/24*100)/100:0;
  return {c,action,projection:{ok:true,formal:false,synthetic:true,clockMode:'synthetic-step',naturalElapsed:false,next:action??null,message:msg,
   worldMs:c.h.world_ms,guideWalk:foot(gs??(counter&&JSON.parse(counter.body))),patientCommunityWalk:foot(c.state.journey),doctorWalk:foot(ds),patientHospitalWalk:foot(c.p.motion&&JSON.parse(c.p.motion)),
   appointments:rs.length,waitingMinutes:rs[0]?Math.min(10,Math.floor(((rs[1]?.world_ms??c.h.world_ms)-rs[0].world_ms)/60000)):0,
   patientBalance:c.p.balance,clinicStock:unit?.stock??null,clinicCash:unit?.cash??null,guidePaid:guidePay?12:0,doctorPaid:doctorPay?12:0}};
 }
 async function view(){try{return (await choose()).projection}catch{return denied()}}
 async function ownStep(c,action,id){
  const b=c.state,old=await one('SELECT action FROM pop_pilot_community_operator_receipt WHERE request_id=?',id);
  if(old)return old.action===action;
  const counter=await work().counter();requireFact(counter);
  let next=b,dt=0,motion=0;
  if(action==='patient-community-start'){
   const journey=communityJourney({map,workplaces,plotId:c.s.plot_id,person:person(c),target:'waiting',others:[c.site.reception]});
   requireFact(journey&&!b.journey);
   next={journey,start:{worldMs:c.h.world_ms,motionMs:c.h.motion_ms}};
  }else if(action==='patient-community-step'){
   requireFact(b.journey&&b.journey.phase!=='arrived'&&b.journey.seq<120);
   next={...b,journey:pilotSceneAdvance(map,b.journey,[c.site.reception],c.head)};dt=motion=stepMs;
  }else if(action==='community-wait'){
   requireFact(b.journey?.phase==='arrived');dt=60000;
  }else return false;
  const args=[id,pilotId,epoch,c.o.revision,action,c.h.world_version,c.h.scene_rev,c.h.world_ms,c.h.motion_ms,c.h.world_ms+dt,c.h.motion_ms+motion,JSON.stringify(next)];
  try{return (await one('INSERT INTO pop_pilot_community_operator_receipt VALUES('+args.map(()=>'?').join(',')+') RETURNING request_id',...args))?.request_id===id}
  catch{return (await one('SELECT action FROM pop_pilot_community_operator_receipt WHERE request_id=?',id))?.action===action}
 }
 async function act({action,requestId,selection=null}={}){
  if(!operations.includes(action)||!exactRequest(requestId)||selection!==null)return denied();
  try{
   const {c,action:expected}=await choose();
   // Stale/replayed UI actions do not implicitly advance a different phase.
   if(action!==expected)return {ok:false,formal:false,synthetic:true,code:'stale-action',...(await view()),ok:false};
   const cmd={selection:c.s.doctor_id,requestId},guideCmd={selection:c.s.guide_id,requestId};
   let out;
   if(action.startsWith('guide-')&&['guide-start','guide-step','guide-wait','guide-checkin'].includes(action)){
    const name={'guide-start':'startCommute','guide-step':'advanceCommute','guide-wait':'waitForShift','guide-checkin':'checkIn'}[action];
    out=await scene(c,true)[name](guideCmd);
   }else if(action==='guide-hold'||action==='staff-counter'||action==='hospital-work'||action==='guide-wage'){
    out=await work().act({action:{'guide-hold':'hold-shift','staff-counter':'staff-counter','hospital-work':'advance-clinic','guide-wage':'settle-wage'}[action],requestId});
   }else if(['patient-community-start','patient-community-step','community-wait'].includes(action)){
    out={ok:await ownStep(c,action,requestId)};
   }else if(['community-queue','community-refer','community-depart'].includes(action)){
    out=await service().act({op:action.slice(10),requestId});
   }else if(['doctor-start','doctor-step','doctor-wait','doctor-checkin'].includes(action)){
    out=await scene(c)[{'doctor-start':'startCommute','doctor-step':'advanceCommute','doctor-wait':'waitForShift','doctor-checkin':'checkIn'}[action]](cmd);
   }else if(action==='doctor-hold'||action==='doctor-wage'){
    out=await payroll(c).operate({...cmd,action:action==='doctor-hold'?'hold-shift':'settle-wage'});
   }else if(['hospital-start','hospital-step','hospital-care'].includes(action)){
    out=await clinic()[{'hospital-start':'startPatient','hospital-step':'advancePatient','hospital-care':'performCare'}[action]](cmd);
   }
   if(!out?.ok)return {ok:false,formal:false,synthetic:true,code:out?.code??out?.reason??'action-unavailable'};
   return view();
  }catch{return denied()}
 }
 return Object.freeze({view,act});
}
