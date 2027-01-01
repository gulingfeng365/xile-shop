// The attending clinician, patient, fee, medicine stock, visit effect and
// wages belong to the existing POP owners. This module coordinates the
// named team, desk handoff, material checks and outpatient queue only.
import {healthScope as scope,healthSite,healthRoom,healthEmployer as employerId,healthDistrict,
 healthDoctor as doctor,healthPatient,healthTeam as team,healthPolicies,healthMarker} from './world63-health-service-plan.mjs';
import {createPilotOccupationCoordinator} from './world63-occupation-coordinator.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {createPilotSceneOwner,pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {civicWorksite} from './world63-occupation-duty-scene.mjs';
import {createPrivateClinicOwner} from './world63-occupation-clinic-pilot.mjs';
import {createPilotPayrollCoordinator} from './world63-occupation-pilot-payroll.mjs';
import {createD1OccupationWorkOwner,workD1Scope} from './world63-occupation-work-d1.mjs';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {blocker} from '../../site/city2d-geometry.js';

const {pilotId,epoch}=scope,principal='server:'+pilotId,catalog=roleCatalogForSector(4);
const roles=healthPolicies(),policy={approvalId:pilotId,principal,workingAge:18,retirementAge:65,syntheticOnly:true,
 employers:[{id:employerId,city:healthSite.city,districtId:healthDistrict,sector:4,capacity:team.length,
  open:true,syntheticOnly:true,roleCatalog:catalog,roles:roles.map(r=>({roleKey:r.key,policy:r.policy}))}]};
const fail=reason=>({ok:false,reason,formal:false,capabilities:[]});
const yes=fields=>({ok:true,formal:false,synthetic:true,clock:'private-discrete-test-clock',...fields});
const deskOps=Object.freeze({'start-commute':'startCommute','advance-commute':'advanceCommute',
 'wait-for-shift':'waitForShift','check-in':'checkIn'});
const clinicOps=Object.freeze({'patient-start':'startPatient','patient-step':'advancePatient','care':'performCare'});
const payrollOps=['hold-shift','advance-work','settle-wage'];
const opening=[
 ['transfer-route','base:3','检查转运通道',[[420,290]]],
 ['family-space','extra:pediatrician','核对儿童与陪同人员的接待空间',[[210,294],[246,294]]],
 ['dental-space','extra:dentist','检查口腔门诊接待空间',[[644,276]]]
];
const stages=[
 ['queue','extra:medical-receptionist','登记候诊号'],['nursing','base:1','核对护理物资'],
 ['review','extra:family-doctor','复核全科预约'],['laboratory','extra:lab-technician','登记送检单'],
 ['pharmacy','base:2','核对药房库存'],['care','base:0','门诊服务 · 12 联邦币'],
 ['rehab','extra:physiotherapist','安排康复预约'],['audit','base:4','核验收费和耗材回执']
];
const titles={
 'seek-work':'申请岗位','start-commute':'从住处出发','advance-commute':'步行至医院','wait-for-shift':'等待本班开始',
 'check-in':'在服务台签到','take-post':'前往工位','hold-shift':'预留本班工资','advance-work':'履行本班勤务',
 'patient-start':'患者从住处出发','patient-step':'患者步行到院','settle-wage':'结算本班工资',
 ...Object.fromEntries([...opening,...stages].map(([op,,title])=>[op,title]))
};
export const healthOperations=Object.freeze(Object.keys(titles));
const request=k=>typeof k==='string'&&/^[a-zA-Z0-9_-]{16,56}$/.test(k);
const point=(v,xy)=>v?.phase==='arrived'&&v.room===healthRoom&&v.crossedDoors===2&&v.position?.[0]===xy[0]&&v.position[1]===xy[1];
const byKey=key=>team.find(p=>p.roleKey===key);
const role=person=>roles.find(r=>r.key===person.roleKey);

// A clearance probe, not an NPC, admission or patient record. Sweep the
// existing path and collision code from the real 1F entry with every occupied
// post present. The second accompanying visitor must fit simultaneously.
function clearRoutes(map,occupied,targets){
 const results=[],others=occupied.map(position=>({position,room:healthRoom}));
 for(const to of targets){
  const from=[420,490],path=pilotScenePath(map,healthRoom,healthSite.city,from,to);
  if(!path)return null;
  let v={room:healthRoom,position:from,city:healthSite.city,phase:'work-interior',
   seq:0,cursor:0,walked:0,waitMs:0,segments:[path],segment:0};
  for(let i=0;i<2&&v.phase!=='arrived';i++)v=pilotSceneAdvance(map,v,others,{});
  if(v.phase!=='arrived'||v.waitMs||v.position.some((n,i)=>n!==to[i]))return null;
  others.push({position:to,room:healthRoom});results.push({from,to,metres:path.distance/24});
 }
 return results;
}

function staffing(db){
 const permits=new Map(),economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,
  serverPrincipal:principal,additionalRoles:catalog,readAuthority:id=>permits.get(id)});
 const career=createPilotOccupationCoordinator({openEconomy:()=>economy,readPilotIdentity:readPilotLocalIdentity,
  readApprovedConfig:()=>structuredClone(policy),
  authorizeTransition:async(_db,_scope,{person,config,decision,command})=>{
   const member=team.find(q=>q.localId===person.localId);
   if(!member||config.approvalId!==pilotId||!decision.ok||person.homePlotId!==member.homePlotId||
      command.target.employerId!==employerId||command.target.roleKey!==member.roleKey||
      command.named?.localId!==person.localId||command.expectedGroupRevision!==member.slot)return false;
   const {authorityId,requestId,...intent}=command;
   permits.set(authorityId,{id:authorityId,scope:occupationEconomyScope,epoch,kind:'transition',approved:true,intent,
    eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
   return true;
  }});
 return {economy,career,scene:createPilotSceneOwner(db,scope,{economyOptions:{additionalRoles:catalog}})};
}

// Internal module. Only the protected adapter calls this on a pre-approved
// separate DB. No browser-provided dates, CID, amount, materials or position.
export function createHealthService(db){
 const stmt=(sql,...values)=>values.length?db.prepare(sql).bind(...values):db.prepare(sql);
 const one=(sql,...values)=>stmt(sql,...values).first(),all=async(sql,...values)=>(await stmt(sql,...values).all()).results;
 const {economy,career,scene}=staffing(db),clinic=createPrivateClinicOwner(db,scope),map=pilotSceneMap();
 const clockMode='approved-isolated-test-clock';
 const payroll=p=>createPilotPayrollCoordinator(db,{...scope,localIds:[p.localId],serverPrincipal:principal,clockMode,
  authorize:({pilotId:id,selection,action})=>id===pilotId&&selection===p.localId&&team.includes(p)&&action==='hold-shift'});
 const gate=()=>one(`SELECT v.revision,v.queued_ms,v.care_request,v.closed_ms,v.forms,v.nursing_kits,v.lab_packs,
  h.world_version,h.scene_rev,h.world_ms,h.motion_ms,u.stock,u.cash,p.balance,p.motion,p.body,
  e.revision AS economy_rev,json_array_length(e.body,'$.assignments') AS hires,
  json_extract(e.body,'$.shifts') AS shifts,json_extract(e.body,'$.employers[0].balance') AS budget
  FROM pop_pilot_health_visit v JOIN pop_pilot_duty_head h ON h.epoch_id=v.epoch AND h.scope='private-pop-duty-d1-v1'
  JOIN pop_pilot_clinic_unit u ON u.pilot_id=v.pilot_id AND u.epoch=v.epoch AND u.employer_id=v.employer_id
  JOIN pop_pilot_clinic_patient p ON p.pilot_id=v.pilot_id AND p.epoch=v.epoch AND p.cid=v.patient_cid
  JOIN pop_pilot_economy_head e ON e.pilot_id=v.pilot_id AND e.epoch=v.epoch
  WHERE v.pilot_id=? AND v.epoch=? AND p.local_id=? AND `+healthMarker,pilotId,epoch,healthPatient);
 const activePosts=()=>all(`SELECT p.local_id,p.role_key,p.x,p.y,p.body,p.steps,p.checkin,p.request_id,a.shift_start
  FROM pop_pilot_health_post p LEFT JOIN pop_pilot_health_active a ON a.cid=p.cid AND a.checkin=p.checkin
   AND a.role_key=p.role_key AND a.local_id=p.local_id AND a.generation=p.generation
  WHERE p.pilot_id=? AND p.epoch=? ORDER BY p.expected_world LIMIT 11`,pilotId,epoch);
 // The existing coordinator accepts exactly one outstanding hold when
 // advancing work or paying. An entire team has several. Select the exact
 // held contract, then use its same work owner and same settlement owner.
 async function work(p,k,op,id){
  const hold=await one(`SELECT w.*,json_extract(e.body,'$.employers[0].revision') AS employer_rev
   FROM pop_pilot_work_held w JOIN pop_pilot_economy_head e USING(pilot_id,epoch)
   WHERE w.local_id=? AND w.role_key=? AND w.pilot_id=? AND w.epoch=? AND w.economy_rev=?`,
   p.localId,p.roleKey,pilotId,epoch,k.economy_rev);
  if(!hold||hold.employer_id!==employerId||hold.required_service!=='clinic'||
     hold.shift_id!=='trial-wage:'+hold.actor_index+':'+hold.shift_start)return fail('contract-required');
  const requestId='health-'+op+':'+p.slot+':'+id,authorityId='permit:'+requestId;
  const base={principal,localId:p.localId,shiftId:hold.shift_id};
  const measured=createD1OccupationWorkOwner(db,{requestedScope:workD1Scope,pilotId,epoch,serverPrincipal:principal,clockMode,
   readStepPermit:(key,intent)=>key===authorityId&&op==='advance-work'&&p.localId===doctor&&
    intent.localId===doctor&&intent.shiftId===hold.shift_id&&intent.worldVersion===k.world_version&&
    intent.sceneRevision===k.scene_rev&&intent.economyRevision===k.economy_rev&&intent.identityRevision===hold.identity_rev&&
    intent.fromWorldMs===k.world_ms&&intent.requestId===requestId?
    {id:key,scope:workD1Scope,approved:true,intent,clockMode}:null});
  if(op==='advance-work')return measured.advanceWork({...base,requestId,authorityId});
  if(!k.closed_ms||k.world_ms<hold.shift_end||op!=='settle-wage')return fail('incomplete-shift');
  const sealed=await measured.readCompletedWork(base);if(!sealed.ok)return sealed;
  const evidence=p.localId===doctor?'clinician:'+k.care_request:
   (await one(`SELECT 'health-post:'||request_id AS proof FROM pop_pilot_health_task WHERE cid=? AND role_key=?
    UNION ALL SELECT 'health-post:'||request_id FROM pop_pilot_health_opening WHERE cid=? AND role_key=?`,
    hold.cid,p.roleKey,hold.cid,p.roleKey))?.proof;
  if(!evidence||sealed.serviceRecord?.receiptId!==evidence)return fail('service-evidence-unavailable');
  const target={principal,shiftId:hold.shift_id,expectedEmployerRevision:hold.employer_rev};
  const writer=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:principal,
   additionalRoles:catalog,readClock:async()=>{
    const current=await gate();
    return current?.world_version===k.world_version&&current.scene_rev===k.scene_rev&&current.economy_rev===k.economy_rev?
     {scope:occupationEconomyScope,epoch,worldMs:k.world_ms,paused:false}:null;
   },readAuthority:(key,kind)=>key===authorityId&&kind==='settle'?
    {scope:occupationEconomyScope,id:key,kind,epoch,approved:true,intent:target,attendanceRecord:sealed.attendanceRecord,
     serviceRecord:sealed.serviceRecord}:null});
  return writer.settleShift({...target,requestId,authorityId});
 }
 async function handoff(p,id,k){
  const a=await one('SELECT * FROM pop_pilot_health_active WHERE local_id=? AND role_key=?',p.localId,p.roleKey);
  const row=await one('SELECT body FROM pop_pilot_scene_state WHERE local_id=? AND pilot_id=? AND epoch=?',p.localId,pilotId,epoch);
  const before=row&&JSON.parse(row.body);
  if(!a||a.world_version!==k.world_version||!point(before,[420,250])||before.roleKey!==p.roleKey||
    before.localId!==p.localId||p.localId===doctor||before.cid!==a.cid)return fail('attendance-missing');
  const path=pilotScenePath(map,healthRoom,healthSite.city,before.position,p.xy);
  const others=(await activePosts()).map(r=>JSON.parse(r.body));
  if(!path||path.distance<=0||others.length!==p.slot)return fail('station-or-route-unavailable');
  let steps=0,v={...before,segments:[path],segment:0,phase:'work-interior',cursor:0};
  // The two furthest bays need two 8s movement ticks. Transfer the
  // position only after a complete route and verified unoccupied landing.
  while(steps<2&&v.phase!=='arrived'){
   v=pilotSceneAdvance(map,v,others,{worldMs:k.world_ms+steps*stepMs,motionMs:k.motion_ms+steps*stepMs});
   steps++;
  }
  if(!point(v,p.xy)||v.walked<=before.walked||v.waitMs!==before.waitMs)return fail('station-blocked');
  v.lastReceipt=id;
  const values=[pilotId,epoch,p.localId,a.actor_index,a.cid,a.generation,p.roleKey,a.checkin,id,
   k.world_version,k.scene_rev,k.world_ms,k.motion_ms,k.economy_rev,row.body,JSON.stringify(v),steps,...p.xy];
  const saved=await one('INSERT INTO pop_pilot_health_post VALUES('+values.map(()=>'?').join(',')+') RETURNING request_id',...values);
  return saved?yes({posted:true}):fail('handoff-conflict');
 }
 async function task(op,p,id,k){
  const saved=await one(`INSERT INTO pop_pilot_health_task
   SELECT ?,?,a.pilot_id,a.epoch,a.patient_cid,a.role_key,a.local_id,a.cid,a.checkin,
    a.world_version,a.scene_rev,a.world_ms,a.economy_rev,a.revision,p.request_id
   FROM pop_pilot_health_active a JOIN pop_pilot_health_post p ON p.cid=a.cid AND p.checkin=a.checkin
   WHERE a.local_id=? AND a.role_key=? AND p.x=? AND p.y=? AND a.pilot_id=? AND a.epoch=?
    AND a.world_version=? AND a.scene_rev=? AND a.world_ms=? AND a.economy_rev=? AND a.revision=?
    AND `+healthMarker+' RETURNING request_id',id,op,p.localId,p.roleKey,...p.xy,pilotId,epoch,
   k.world_version,k.scene_rev,k.world_ms,k.economy_rev,k.revision);
  return saved?yes({recorded:true}):fail('task-or-staff-unavailable');
 }
 async function prepare(op,p,id,k){
  const routes=clearRoutes(map,team.map(r=>r.xy),opening.find(r=>r[0]===op)[3]);
  if(!routes)return fail('clear-route-required');
  const saved=await one(`INSERT INTO pop_pilot_health_opening
   SELECT ?,?,a.pilot_id,a.epoch,a.role_key,a.local_id,a.cid,a.checkin,
    a.world_version,a.scene_rev,a.world_ms,a.economy_rev,p.request_id,?
   FROM pop_pilot_health_active a JOIN pop_pilot_health_post p ON p.cid=a.cid AND p.checkin=a.checkin
   WHERE a.local_id=? AND a.role_key=? AND p.x=? AND p.y=? AND a.pilot_id=? AND a.epoch=?
    AND a.world_version=? AND a.scene_rev=? AND a.world_ms=? AND a.economy_rev=? AND a.revision=0
    AND `+healthMarker+' RETURNING request_id',id,op,JSON.stringify(routes),p.localId,p.roleKey,...p.xy,
    pilotId,epoch,k.world_version,k.scene_rev,k.world_ms,k.economy_rev);
  return saved?yes({recorded:true}):fail('opening-or-staff-unavailable');
 }
 async function describe(k){
  const posts=await activePosts(),trial=await economy.readTrial();
  if(!trial.ok||trial.assigned!==k.hires||trial.assigned>team.length||posts.length>team.length-1||
     civicWorksite(map,healthSite)?.room!==healthRoom)return fail('invalid-hospital');
  const stationed=[];
  for(const [slot,r] of posts.entries()){
   const p=team[slot],v=JSON.parse(r.body);
   if(p.localId!==r.local_id||p.roleKey!==r.role_key||!point(v,p.xy)||v.lastReceipt!==r.request_id||
    v.localId!==p.localId||v.roleKey!==p.roleKey||r.x!==p.xy[0]||r.y!==p.xy[1]||
    blocker(healthRoom,...p.xy,map,true))return fail('station-evidence-changed');
   stationed.push({role:role(p).title,position:p.xy,walkedMetres:v.walked/24,doors:v.crossedDoors,
    onDuty:r.shift_start!=null});
  }
  const motion=k.motion&&JSON.parse(k.motion),body=JSON.parse(k.body);
  const checks=posts.length===10?await all(`SELECT o.op,o.routes,o.expected_ms FROM pop_pilot_health_opening o
    JOIN pop_pilot_duty_receipt d ON d.request_id='health:'||o.request_id AND d.epoch_id=o.epoch
    AND d.kind='service' AND d.proof_key='health-post:'||o.request_id AND d.reference_key='clinic:team:'||o.op
    AND d.cid=o.cid AND d.role_key=o.role_key AND d.performed_at=o.expected_ms ORDER BY o.expected_world LIMIT 3`):[];
  if(checks.some((r,i)=>r.op!==opening[i][0])||motion&&checks.length!==opening.length)return fail('incomplete-opening-evidence');
  const records=k.revision===0?[]:await all(`SELECT t.op,t.expected_ms FROM pop_pilot_health_task t
    JOIN pop_pilot_duty_receipt d ON d.request_id='health:'||t.request_id AND d.epoch_id=t.epoch
    AND d.kind='service' AND d.proof_key='health-post:'||t.request_id AND d.reference_key='clinic:team:'||t.op
    AND d.cid=t.cid AND d.role_key=t.role_key AND d.performed_at=t.expected_ms ORDER BY t.expected_rev LIMIT 8`);
  const care=k.care_request&&await one(`SELECT x.expected_ms FROM pop_pilot_clinic_actions x
    JOIN pop_pilot_duty_receipt d ON d.epoch_id=x.epoch AND d.request_id='clinic:'||x.request_id
     AND d.cid=x.doctor_cid AND d.kind='service' AND d.reference_key='clinic:'||x.request_id
     AND d.proof_key='clinician:'||x.request_id AND d.performed_at=x.expected_ms
    WHERE x.op='care' AND x.request_id=? AND x.after_balance=? AND x.after_stock=? AND x.after_cash=? AND x.after_body=?`,
    k.care_request,k.balance,k.stock,k.cash,k.body);
  if(care)records.splice(5,0,{op:'care',expected_ms:care.expected_ms});
  if(records.length!==k.revision||records.some((r,i)=>r.op!==stages[i]?.[0]))return fail('incomplete-visit-evidence');
  const shifts=JSON.parse(k.shifts),paid=shifts.filter(s=>s.status==='paid').length;
  if(shifts.length>team.length||shifts.length!==trial.shiftsHeld+paid||
    shifts.some((s,i)=>s.roleKey!==team[i].roleKey||s.wage!==role(team[i]).wage||s.employerId!==employerId||
     s.epoch!==epoch||s.endMs-s.startMs!==14400000||s.status!==(i<paid?'paid':'held')||
     (s.startMs+28800000)%86400000!==team[i].startMinute*60000)||
    trial.wagesPaid!==shifts.slice(0,paid).reduce((n,s)=>n+s.wage,0))return fail('inconsistent-shifts');
  const payrollSummary=shifts.map((s,i)=>({role:role(team[i]).title,status:s.status,amount:s.wage,start:s.startMs,end:s.endMs}));
  const state={site:healthRoom,worldMs:k.world_ms,staffing:{offers:team.length,assigned:trial.assigned,stationed},
   payroll:payrollSummary,settled:paid,budget:k.budget,
   patient:{phase:motion?.phase??'home',room:motion?.room??null,position:motion?.position??null,walkedMetres:(motion?.walked??0)/24,
    doors:motion?.crossedDoors??0,health:body.health,energy:body.energy,balance:k.balance,queuedAt:k.queued_ms,
    waiting:k.revision===1,closedAt:k.closed_ms},
   resources:{forms:k.forms,nursingKits:k.nursing_kits,labPacks:k.lab_packs,stock:k.stock},
   currency:trial.currency,clinicCash:k.cash,charged:care?12:0,paidWages:trial.wagesPaid,
   readiness:checks.map((r,i)=>({operation:r.op,label:titles[r.op],role:role(byKey(opening[i][1])).title,
    routes:JSON.parse(r.routes),at:r.expected_ms})),
   records:records.map((r,i)=>({operation:r.op,label:titles[r.op],role:role(byKey(stages[i][1])).title,at:r.expected_ms}))};
  const step=(action,p,details={})=>yes({...state,capabilities:[action],next:{action,selection:p.localId,
    role:role(p).title,label:titles[action],...details}});
  const stop=reason=>yes({...state,capabilities:[],next:null,blocked:reason});
  if(k.hires<team.length){
   const p=team[k.hires],offer=await career.careerOptions(db,scope,p.localId);
   return offer.ok&&offer.state==='eligible-offer'&&offer.offer?.role===role(p).title?
    step('seek-work',p,{wageOffer:offer.offer.wagePerShift}):stop('no-approved-funded-offer');
  }
  const p=team[posts.length],q=await scene.view(p.localId);
  if(!q.ok)return stop('appointment-or-scene-unavailable');
  const v=q.scene;
  if(!v)return clearRoutes(map,stationed.map(s=>s.position),[[420,250]])?
   step('start-commute',p):stop('clear-route-required');
  state.worker={role:role(p).title,room:v.room,position:[v.x,v.y],walkedMetres:v.walkedMetres,
   doors:v.crossedDoors,confirmedOnDuty:v.confirmedOnDuty};
  if(v.phase!=='arrived')return step('advance-commute',p);
  if(v.waitingForShift)return step('wait-for-shift',p);
  if(k.closed_ms){
   if(shifts.length!==team.length||p.localId!==doctor)return stop('payroll-evidence-unavailable');
   if(paid===team.length)return yes({...state,capabilities:[],next:null,completed:true});
   const remainingMs=shifts.at(-1).endMs-k.world_ms;
   return remainingMs>0?step('advance-work',p,{remainingMs}):step('settle-wage',team[paid]);
  }
  if(!v.scheduledNow)return stop('missed-staff-shift');
  if(v.scheduledNow&&!v.confirmedOnDuty)return step('check-in',p);
  if(shifts.length===p.slot)return step('hold-shift',p);
  if(shifts.length!==p.slot+1)return stop('payroll-evidence-unavailable');
  if(p.localId!==doctor)return v.confirmedOnDuty?step('take-post',p):stop('missed-staff-shift');
  if(!v.confirmedOnDuty||stationed.some(r=>!r.onDuty))return stop('staff-unavailable');
  if(checks.length<opening.length){
   const [op,key]=opening[checks.length];return step(op,byKey(key));
  }
  if(!motion)return step('patient-start',p);
  if(motion.phase!=='arrived')return step('patient-step',p);
  if(!point(motion,[420,290]))return stop('patient-not-at-clinic');
  if(k.revision===1&&k.world_ms<k.queued_ms+600000)return step('advance-work',p,{label:'接诊台值守 · 患者候诊 10 分钟'});
  if((k.revision===0&&!k.forms)||(k.revision===1&&!k.nursing_kits)||(k.revision===3&&!k.lab_packs))return stop('supplies-unavailable');
  if(k.revision<=5&&(k.stock<1||k.balance<12))return stop(k.stock<1?'stock-unavailable':'patient-funds-insufficient');
  const [op,key]=stages[k.revision];
  return step(op,byKey(key));
 }
 async function view(){
  try{
   const k=await gate();if(!k)return fail('health-scope-unavailable');
   const result=await describe(k),after=await gate();
   return after?.world_version===k.world_version&&after?.scene_rev===k.scene_rev&&after?.economy_rev===k.economy_rev?
    result:fail('snapshot-changed');
  }catch{return fail('health-owner-unavailable')}
 }
 // The same browser key can never become a second task, staff step or
 // charge. Payroll uses the existing owner-key namespace, not a second log.
 async function previous(id){
  // Native D1 allows at most five terms per compound SELECT.
  return one(`WITH service(op,local_id) AS (
   SELECT op,local_id FROM pop_pilot_health_task WHERE request_id=?
   UNION ALL SELECT op,local_id FROM pop_pilot_health_opening WHERE request_id=?
   UNION ALL SELECT 'take-post',local_id FROM pop_pilot_health_post WHERE request_id=?
   UNION ALL SELECT op,local_id FROM pop_pilot_scene_receipts WHERE request_id=?
   UNION ALL SELECT op,doctor_id FROM pop_pilot_clinic_actions WHERE request_id=?
   ),career(op,local_id) AS (
   SELECT 'check-in',b.actor_id FROM pop_pilot_duty_receipt d JOIN pop_pilot_duty_binding b
    ON d.epoch_id=b.epoch_id AND d.actor_index=b.actor_index WHERE d.request_id=? AND d.kind='checkin'
   UNION ALL SELECT 'seek-work',json_extract(intent,'$.named.localId') FROM pop_pilot_economy_receipts
    WHERE principal=? AND kind='transition' AND request_id=?
   UNION ALL SELECT 'advance-work',local_id FROM pop_pilot_work_interval
    WHERE principal=? AND substr(request_id,-length(?)-1)=':'||?
   UNION ALL SELECT CASE r.kind WHEN 'reserve' THEN 'hold-shift' ELSE 'settle-wage' END,b.actor_id
    FROM pop_pilot_economy_receipts r JOIN pop_pilot_duty_binding b
     ON json_extract(r.intent,'$.shiftId') LIKE 'trial-wage:'||b.actor_index||':%'
    WHERE r.principal=? AND r.kind IN ('reserve','settle') AND substr(r.request_id,-length(?)-1)=':'||?
   ) SELECT * FROM service UNION ALL SELECT * FROM career LIMIT 1`,id,id,id,id,id,id,principal,id,principal,id,id,principal,id,id);
 }
 async function act(input){
  if(!input||Object.keys(input).sort().join(',')!=='action,requestId,selection'||!request(input.requestId)||
     !healthOperations.includes(input.action))return fail('invalid-command');
  const {action:op,selection,requestId:id}=input,p=team.find(q=>q.localId===selection);
  if(!p)return fail('actor-not-authorized');
  const replay=old=>old.op===op&&old.local_id===selection?yes({replayed:true}):fail('request-conflict');
  try{
   const k=await gate();if(!k)return fail('health-scope-unavailable');
   const old=await previous(id);if(old)return replay(old);
   const current=await describe(k);
   if(!current.ok||current.next?.action!==op||current.next.selection!==selection)return fail(current.blocked??'action-not-ready');
   const req={requestId:id,selection};
   let r;
   if(op==='seek-work')r=await career.seekWork(db,scope,req);
   else if(Object.hasOwn(deskOps,op))r=await scene[deskOps[op]](req);
   else if(Object.hasOwn(clinicOps,op))r=await clinic[clinicOps[op]](req);
   else if(op==='take-post')r=await handoff(p,id,k);
   else if(opening.some(r=>r[0]===op))r=await prepare(op,p,id,k);
   else if(op==='hold-shift')r=await payroll(p).operate(input);
   else if(payrollOps.includes(op))r=await work(p,k,op,id);
   else r=await task(op,p,id,k);
   if(r?.ok)return yes({replayed:r.replay===true||r.replayed===true});
   const win=await previous(id);return win?replay(win):fail(r?.code??r?.reason??'health-action-unavailable');
  }catch{
   try{if(await gate()){const winner=await previous(id);if(winner)return replay(winner)}}catch{}
   return fail('health-receipt-conflict');
  }
 }
 return Object.freeze({view,act});
}
