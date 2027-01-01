// Private rehearsal, two original employers. The doctor keeps the single
// moving scene in the existing clinic owner. The receptionist occupies the
// original counter after the same sealed handoff used by hospital support.
import {communityScope,communityMarker,receptionGuard} from './world63-health-service-community.mjs';
import {communityClinic} from './world63-health-service-community-route.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createPilotPayrollCoordinator} from './world63-occupation-pilot-payroll.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {createD1OccupationWorkOwner,workD1Scope} from './world63-occupation-work-d1.mjs';

const {pilotId,epoch}=communityScope,principal='server:'+pilotId;
const clockMode='approved-isolated-test-clock',role='extra:medical-receptionist';
const key=x=>typeof x==='string'&&/^[a-zA-Z0-9._:-]{1,124}$/.test(x);
const same=(a,b)=>Object.keys(b).every(k=>a?.[k]===b[k]);
const point=(v,p)=>Array.isArray(v)&&v.length===2&&v.every((x,i)=>x===p[i]);
const gate='('+communityMarker+') AND ('+receptionGuard+')';
const check=v=>{if(!v)throw Error('community work unavailable')};
const no=()=>({ok:false,formal:false,paid:0,code:'community-work-unavailable'});
const yes=fields=>({ok:true,formal:false,synthetic:true,paid:0,...fields});
const frozen=Object.freeze;
const economyOptions={requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:principal};
const workOptions={requestedScope:workD1Scope,pilotId,epoch,serverPrincipal:principal,clockMode};

export function openCommunityWork({db,map,workplaces,readPermit}={}){
 check(db?.prepare&&db.batch&&map?.at&&typeof workplaces?.workplaceRoute==='function'&&typeof readPermit==='function');
 const one=(q,...args)=>(args.length?db.prepare(q).bind(...args):db.prepare(q)).first();
 const economy=createD1OccupationEconomy(db,{...economyOptions,readAuthority:()=>null});
 async function load(){
  const r=await one(`SELECT s.*,h.epoch_id epochId,h.world_version worldVersion,h.scene_rev sceneRevision,
   h.world_ms worldMs,h.motion_ms motionMs,e.revision economyRevision,c.request_id counter,c.shift_start guideStart,
   c.shift_end guideEnd,c.shift_id guideShift
   FROM pop_pilot_community_slot s JOIN pop_pilot_duty_head h ON h.epoch_id=s.epoch AND h.scope='private-pop-duty-d1-v1'
   JOIN pop_pilot_economy_head e ON e.pilot_id=s.pilot_id AND e.epoch=s.epoch
   LEFT JOIN pop_pilot_community_counter c ON c.pilot_id=s.pilot_id AND c.epoch=s.epoch
   WHERE s.pilot_id=? AND s.epoch=? AND `+gate,pilotId,epoch);
  check(r);
  const site=communityClinic(map,workplaces,r.city,r.plot_id);
  check(site&&r.city===5);
  const {epochId,worldVersion,sceneRevision,worldMs,motionMs,economyRevision}=r;
  return {row:r,site,head:frozen({epochId,worldVersion,sceneRevision,worldMs,motionMs,economyRevision})};
 }
 async function context(action,requestId=null,current=null){
  const {row:r,head:h,site}=await load(),doctor=action==='advance-clinic';
  const localId=doctor?r.doctor_id:r.guide_id;
  const person=current?.id??await readPilotLocalIdentity(db,{...communityScope,localId});
  check(person?.ok&&person.synthetic===true&&person.formal===false&&person.principalKind==='npc'&&
   person.localId===localId&&person.city===r.city&&person.districtId===r.district_id);
  const a=current?.a??await economy.readAssignmentForSubject({localId,cid:person.cid,generation:person.generation,
   identityRevision:person.identityRevision});
  check(a?.formal===false&&a.epoch===epoch&&a.active&&a.employerOpen&&a.wagePerShift>0&&
   a.economyRevision===h.economyRevision&&a.cid===person.cid&&a.localId===localId&&a.generation===person.generation&&
   a.identityRevision===person.identityRevision&&a.city===r.city&&a.site.city===r.city&&a.sector===4&&a.site.floor===1&&
   a.employerId===(doctor?r.hospital_id:r.clinic_id)&&a.roleKey===(doctor?'base:0':role)&&
   a.site.plotId===(doctor?'district-5-4':site.plotId)&&a.desk.room===a.site.plotId+':1'&&
   point(a.desk.position,doctor?[420,250]:site.reception.position));
  const shift=scheduleIntent(a.shifts,a.shiftGroup,h.worldMs,{...a.calendar,commuteMinutes:30});
  if(current)check(same(h,current.h)&&!r.counter&&['go-to-work','work'].includes(shift?.intent));
  const shiftStart=doctor?r.start_ms:r.guideStart??shift?.shiftStart;
  check(Number.isSafeInteger(shiftStart)&&shiftStart>0);
  const desk=doctor?workplaces.workplaceSpace(map,a.site.plotId,1)?.stations.find(s=>s.room===a.desk.room&&
   s.roles?.includes(a.roleKey)&&point(s.position,a.desk.position)):site.reception;
  check(desk&&desk.capacity===1);
  const target=frozen({action,requestId,offer:r.permit,selection:localId,cid:a.cid,generation:a.generation,
   actorIndex:person.actorIndex,roleKey:a.roleKey,assignmentId:a.assignmentId,assignmentRevision:a.assignmentRevision,
   employerId:a.employerId,employerRevision:a.employerContractRevision,identityRevision:a.identityRevision,
   shiftStart,stationId:desk.id,waitingId:site.waiting.id});
  const permit=await readPermit(h,target);
  check(permit?.source==='authorized-community-employer'&&permit.approved===true&&permit.synthetic===true&&
   permit.formal===false&&permit.occupancyChecked===true&&permit.availableForStaff===true&&
   permit.qualified===true&&permit.funded===true&&same(permit,h)&&same(permit,target)&&
   key(permit.receipt)&&Number.isSafeInteger(permit.expiresAt)&&permit.expiresAt>h.worldMs);
  return {r,h,a,site,target,receipt:permit.receipt,expires:permit.expiresAt};
 }
 async function still(c){
  const x=await context(c.target.action,c.target.requestId);
  return same(x.h,c.h)&&same(x.target,c.target)&&x.receipt===c.receipt&&x.expires===c.expires;
 }
 const station=frozen({map,
  async resolve(h,id,a){
   const {site:s}=await context('commute',null,{h,id,a});
   return {city:s.city,sector:4,plotId:s.plotId,floor:1,room:s.room,place:s.name,roleKey:role,
    stationId:s.reception.id,position:[...s.reception.position],entrance:[...s.entrance.position]};
  },
  indoor(p){
   const s=communityClinic(map,workplaces,5,p.plotId);
   check(s&&s.reception.id===p.stationId&&point(p.entrance,s.entrance.position)&&point(p.position,s.reception.position));
   const path=workplaces.workplaceRoute(map,{plotId:p.plotId,floor:1,others:[],from:{room:s.room,position:s.landing},target:p.stationId});
   check(path);return [path];
  }
 });

 async function counter(){
  try{
   const c=await context('counter'),{h,r,target:t}=c;
   check(r.counter&&h.worldMs>=r.guideStart&&h.worldMs<r.guideEnd);
   const p=await one(`SELECT c.body,c.request_id,a.expected_ms beginMs,a.expected_motion motionMs,
    b.next_ms endMs,b.expected_seq+1 steps,b.expected_world+1 worldVersion,b.expected_scene+1 sceneRevision
    FROM pop_pilot_community_counter c
    JOIN pop_pilot_scene_receipts b ON b.pilot_id=c.pilot_id AND b.epoch=c.epoch AND b.request_id=c.arrival
     AND b.local_id=c.local_id AND b.cid=c.cid AND b.generation=c.generation AND b.op='advance-commute'
     AND json_remove(b.body,'$.seq')=json_remove(c.body,'$.seq')
    JOIN pop_pilot_scene_receipts a ON a.pilot_id=c.pilot_id AND a.epoch=c.epoch AND a.local_id=c.local_id
     AND a.cid=c.cid AND a.generation=c.generation AND a.op='start-commute'
    JOIN pop_pilot_work_held w ON w.pilot_id=c.pilot_id AND w.epoch=c.epoch AND w.shift_id=c.shift_id
     AND w.assignment_id=c.assignment_id AND w.cid=c.cid AND w.generation=c.generation
    JOIN pop_pilot_duty_receipt k ON k.epoch_id=c.epoch AND k.request_id=c.checkin AND k.kind='checkin'
     AND k.actor_index=w.actor_index AND k.cid=w.cid AND k.generation=w.generation AND k.role_key=w.role_key
     AND k.assignment_id=w.assignment_id AND k.assignment_rev=w.assignment_rev AND k.employer_id=w.employer_id
     AND k.employer_rev=w.contract_rev AND k.shift_start=w.shift_start AND k.performed_at=w.shift_start
    WHERE c.request_id=? AND c.cid=? AND c.assignment_id=? AND c.station=? AND `+gate,
    r.counter,t.cid,t.assignmentId,t.stationId);
   const v=JSON.parse(p.body);
   check(v.localId===t.selection&&v.cid===t.cid&&v.generation===t.generation&&v.room===c.site.room&&
    point(v.position,c.site.reception.position)&&v.assignmentId===t.assignmentId&&v.roleKey===role&&await still(c));
   const guide=frozen({localId:v.localId,cid:v.cid,generation:v.generation,room:v.room,position:frozen([...v.position])});
   return frozen({counter:p.request_id,guide,guideTrip:frozen({...guide,source:'authoritative-scene',immutable:true,
    epochId:epoch,beginMs:p.beginMs,motionMs:p.motionMs,endMs:p.endMs,steps:p.steps,target:'reception',
    worldVersion:p.worldVersion,sceneRevision:p.sceneRevision})});
  }catch{return null}
 }
 async function reserve(c){
  const {target:t,h,r}=c;
  check(r.forms===1&&r.places===1);
  const payroll=createPilotPayrollCoordinator(db,{...communityScope,localIds:[t.selection],serverPrincipal:principal,
   clockMode,authorize:async q=>q.pilotId===pilotId&&q.epoch===epoch&&q.action==='hold-shift'&&
    q.requestId===t.requestId&&q.selection===t.selection&&q.actorIndex===t.actorIndex&&
    q.assignmentRevision===t.assignmentRevision&&q.economyRevision===h.economyRevision&&
    (q.proof.replay===true||!r.counter&&q.proof.worldVersion===h.worldVersion&&q.proof.sceneRevision===h.sceneRevision&&
     q.proof.shiftStartMs===h.worldMs&&q.proof.shiftStartMs===t.shiftStart&&q.proof.shiftEndMs>r.start_ms)&&await still(c)});
  return await payroll.operate({selection:t.selection,action:t.action,requestId:t.requestId});
 }
 async function staff(c){
  const {target:t,h,r}=c;
  if(r.counter){check(t.requestId===r.counter&&await still(c));return yes({replayed:true})}
  check(t.shiftStart===h.worldMs&&await still(c));
  const p=await one(`INSERT INTO pop_pilot_community_counter
   SELECT w.pilot_id,w.epoch,?,?,w.world_version,w.scene_rev,w.motion_ms,w.economy_rev,
    w.local_id,w.cid,w.generation,w.assignment_id,w.shift_id,w.shift_start,w.shift_end,
    ?,w.arrival_receipt,w.checkin_receipt,v.body
   FROM pop_pilot_work_desk w JOIN pop_pilot_scene_state v ON v.pilot_id=w.pilot_id AND v.epoch=w.epoch
    AND v.cid=w.cid AND v.generation=w.generation AND v.seq=w.scene_seq
   WHERE w.pilot_id=? AND w.epoch=? AND w.cid=? AND w.assignment_id=? AND w.world_version=? AND w.scene_rev=?
    AND w.world_ms=? AND w.motion_ms=? AND w.economy_rev=? AND `+gate+' RETURNING request_id',
   t.requestId,t.offer,t.stationId,pilotId,epoch,t.cid,t.assignmentId,h.worldVersion,h.sceneRevision,h.worldMs,h.motionMs,h.economyRevision);
  check(p?.request_id===t.requestId);return yes({replayed:false});
 }
 // The coordinator's convenience work button requires exactly one funded
 // hold. Use the same underlying work owner with the doctor's exact shift
 // while the receptionist's second, independent hold is active.
 async function clinicStep(c){
  const {target:t,h,r}=c;
  check(r.counter);
  const shiftId='trial-wage:'+t.actorIndex+':'+t.shiftStart;
  const requestId='hospital-work:'+t.requestId,authorityId='permit:'+requestId;
  const owner=createD1OccupationWorkOwner(db,{...workOptions,readStepPermit:async(key,intent)=>
   key===authorityId&&intent.localId===t.selection&&intent.shiftId===shiftId&&intent.requestId===requestId&&
    intent.identityRevision===t.identityRevision&&intent.economyRevision===h.economyRevision&&
    intent.worldVersion===h.worldVersion&&intent.sceneRevision===h.sceneRevision&&intent.motionMs===h.motionMs&&
    intent.fromWorldMs===h.worldMs&&intent.toWorldMs<=c.expires&&await still(c)?
    {scope:workD1Scope,id:key,approved:true,clockMode,intent}:null});
  const step=await owner.advanceWork({principal,localId:t.selection,shiftId,requestId,authorityId});
  check(step.ok);return yes({replayed:step.replayed,steppedMs:step.steppedMs});
 }
 async function settle(c){
  const {target:t,h,r,a}=c;
  check(r.counter&&h.worldMs>=r.guideEnd);
  const shiftId=r.guideShift,requestId='intake-wage:'+t.requestId,authorityId='permit:'+requestId;
  const old=await economy.readActionReceipt(requestId);
  if(old){
   check(old.kind==='settle'&&old.intent?.shiftId===shiftId&&old.result?.paid===a.wagePerShift&&await still(c));
   return yes({replayed:true,paid:old.result.paid});
  }
  const work=createD1OccupationWorkOwner(db,{...workOptions,readStepPermit:()=>null});
  const seal=await work.readCompletedWork({principal,localId:t.selection,shiftId});
  check(seal.ok&&seal.serviceRecord?.receiptId?.startsWith('guide:')&&await still(c));
  const target={principal,shiftId,expectedEmployerRevision:a.employerRevision};
  const writer=createD1OccupationEconomy(db,{...economyOptions,
   readClock:async()=>await still(c)?{scope:occupationEconomyScope,epoch,worldMs:h.worldMs,paused:false}:null,
   readAuthority:(key,kind)=>key===authorityId&&kind==='settle'?
    {scope:occupationEconomyScope,id:key,kind,epoch,approved:true,intent:target,
     attendanceRecord:seal.attendanceRecord,serviceRecord:seal.serviceRecord}:null});
  const paid=await writer.settleShift({...target,authorityId,requestId});
  check(paid.ok&&paid.paid===a.wagePerShift);
  return yes({paid:paid.paid,replayed:paid.replayed===true,intervals:seal.intervals,workedMs:seal.completedWorldMs});
 }
 // An authorized staff statement is separate from patient-facing history.
 // Resolve the actual wage from the payroll owner and bind it to the
 // precise settlement, check-in and support receipt. No medical fields.
 async function statement(){
  try{
   const c=await context('statement'),{target:t,r}=c;
   check(r.counter&&c.h.worldMs>=r.guideEnd);
   const viewer=createPilotPayrollCoordinator(db,{...communityScope,localIds:[t.selection],serverPrincipal:principal,
    clockMode,authorize:()=>false});
   const pay=await viewer.view(t.selection);
   check(pay.ok&&pay.stage==='test-wage-paid'&&pay.paid>0);
   const record=await one(`SELECT a.next_ms arrived,k.performed_at checked,f.world_ms served,
    p.arrival,p.checkin,d.request_id service,y.request_id settlement
    FROM pop_pilot_community_counter p
    JOIN pop_pilot_scene_receipts a ON a.pilot_id=p.pilot_id AND a.epoch=p.epoch AND a.request_id=p.arrival
     AND a.local_id=p.local_id AND a.cid=p.cid AND a.generation=p.generation AND a.op='advance-commute'
    JOIN pop_pilot_duty_receipt k ON k.epoch_id=p.epoch AND k.request_id=p.checkin AND k.cid=p.cid
     AND k.generation=p.generation AND k.assignment_id=p.assignment_id AND k.kind='checkin'
     AND k.performed_at=p.shift_start AND k.role_key='extra:medical-receptionist'
    JOIN pop_pilot_community_event f ON f.pilot_id=p.pilot_id AND f.epoch=p.epoch AND f.guide_cid=p.cid
     AND f.stage=1 AND f.offer=p.permit AND json_extract(f.record,'$.counter')=p.request_id
    JOIN pop_pilot_duty_receipt d ON d.epoch_id=p.epoch AND d.cid=p.cid AND d.generation=p.generation
     AND d.assignment_id=p.assignment_id AND d.actor_index=k.actor_index AND d.shift_start=p.shift_start
     AND d.kind='service' AND d.role_key=k.role_key AND d.reference_key='clinic:team:refer'
     AND d.proof_key='guide:'||f.request_id AND d.performed_at=f.world_ms AND d.request_id='intake:'||f.request_id
    JOIN pop_pilot_economy_receipts y ON y.pilot_id=p.pilot_id AND y.epoch=p.epoch AND y.kind='settle'
     AND y.principal=? AND json_extract(y.intent,'$.shiftId')=p.shift_id
     AND json_extract(y.result,'$.shiftId')=p.shift_id AND json_extract(y.result,'$.status')='paid'
     AND json_extract(y.result,'$.paid')=?
    WHERE p.request_id=? AND p.local_id=? AND p.cid=? AND p.generation=? AND p.assignment_id=? AND `+gate,
    principal,pay.paid,r.counter,t.selection,t.cid,t.generation,t.assignmentId);
   check(record&&record.arrived<=record.checked&&record.checked<record.served&&record.served<r.guideEnd&&await still(c));
   return frozen(yes({station:t.stationId,roleKey:t.roleKey,shiftStart:r.guideStart,shiftEnd:r.guideEnd,
    ...record,paid:pay.paid,currency:pay.currency}));
  }catch{return null}
 }
 async function act(q){
  try{
   check(q&&Object.keys(q).sort().join(',')==='action,requestId'&&typeof q.requestId==='string'&&
    /^[A-Za-z0-9_.-]{8,54}$/.test(q.requestId)&&['hold-shift','staff-counter','advance-clinic','settle-wage'].includes(q.action));
   const c=await context(q.action,q.requestId);
   return await ({'hold-shift':reserve,'staff-counter':staff,'advance-clinic':clinicStep,'settle-wage':settle})[q.action](c);
  }catch{return no()}
 }
 return frozen({act,counter,statement,station});
}
