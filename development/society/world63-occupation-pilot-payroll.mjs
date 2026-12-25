// Internal glue for the explicitly approved, one-actor synthetic wages trial.
// No HTTP, no bootstrap, no timers, no writes to real bank/clock/pops.
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope,popPilotMode,occupationCurrency} from './world63-occupation-economy-contract.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {payrollStartFromD1Observation} from './world63-occupation-payroll-evidence.mjs';
import {createD1OccupationWorkOwner,workD1Scope} from './world63-occupation-work-d1.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';

export const payrollPilotScope='private-pop-pilot-payroll-v1';
const local=k=>typeof k==='string'&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(k);
const key=k=>typeof k==='string'&&/^[a-zA-Z0-9._:-]{1,100}$/.test(k);
const request=k=>typeof k==='string'&&/^[a-zA-Z0-9._-]{8,64}$/.test(k);
const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const ops=Object.freeze({'hold-shift':'reserve','advance-work':'work','settle-wage':'settle'});
const clockLabel='approved-isolated-test-clock';
const out={formal:false,clockMode:'synthetic-step',naturalElapsed:false,currency:occupationCurrency};
const no=code=>({ok:false,code,...out});
const yes=s=>({ok:true,...out,...s});
const meta="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
const sameClock=(a,b)=>a&&b&&['world_version','scene_rev','world_ms','motion_ms'].every(k=>a[k]===b[k]);
const shiftKey=(index,start)=>'trial-wage:'+index+':'+start;

export function createPilotPayrollCoordinator(db,{mode,pilotId,epoch,localIds,serverPrincipal,clockMode,authorize}={}){
 if(!db?.prepare||!db?.batch||!key(pilotId)||!key(epoch)||!epoch.startsWith('synthetic.')||mode!==popPilotMode||
    !key(serverPrincipal)||clockMode!==clockLabel||typeof authorize!=='function'||!Array.isArray(localIds)||
    !localIds.length||localIds.length>2||!localIds.every(local)||new Set(localIds).size!==localIds.length)
  throw new TypeError('independent approved payroll context required');
 const enrolled=new Set(localIds),base=[pilotId,epoch],get=(sql,...args)=>db.prepare(sql).bind(...args).first();
 const all=(sql,...args)=>db.prepare(sql).bind(...args).all();
 const head=()=>get("SELECT world_version,scene_rev,world_ms,motion_ms FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1' AND "+meta,epoch,...base);
 const economy=(readAuthority=()=>null,requiredClock=null)=>createD1OccupationEconomy(db,{
  requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal,readAuthority,
  readClock:async()=>{const h=await head();
   return h&&(!requiredClock||sameClock(requiredClock,h))?{scope:occupationEconomyScope,epoch,worldMs:h.world_ms,paused:false}:null}
 });
 const neutral=economy();
 const evidence=createD1OccupationWorkOwner(db,{requestedScope:workD1Scope,pilotId,epoch,serverPrincipal,clockMode,readStepPermit:()=>null});
 const allowed=async(baseIntent,proof)=>await authorize(Object.freeze({...baseIntent,proof:Object.freeze({...proof})}))===true;
 async function subject(selection){
  if(!enrolled.has(selection))return null;
  const h=await head();
  if(!h||!int(h.world_ms)||!int(h.world_version,1)||!int(h.scene_rev,1)||!int(h.motion_ms))return null;
  const id=await readPilotLocalIdentity(db,{pilotId,epoch,localId:selection});
  if(!id?.ok||id.synthetic!==true||id.formal!==false||!int(id.actorIndex,1))return null;
  const a=await neutral.readAssignmentForSubject({localId:selection,cid:id.cid,generation:id.generation,identityRevision:id.revision});
  return a?.formal===false&&a.active&&a.employerOpen&&a.desk?.source==='mapped-default-service-point'&&
   int(a.employerContractRevision,1)&&sameClock(h,await head())?{a,id,h}:null;
 }
 async function recognisedStart(x){
  const {a,id,h}=x,window=scheduleIntent(a.shifts,a.shiftGroup,h.world_ms,a.calendar),slot=a.shifts[a.shiftGroup];
  if(!window?.scheduled||window.shiftStart!==h.world_ms||!int(slot?.durationMinutes,1))return null;
  // A real historical check-in at the authoritative mapped ground post.
  // Both canonical check-in and an actual preceding arrival are mandatory.
  const d=await get("SELECT d.* FROM pop_pilot_duty_receipt d JOIN pop_pilot_scene_state s ON s.pilot_id=? AND s.epoch=d.epoch_id AND s.local_id=? AND s.actor_index=d.actor_index AND s.cid=d.cid AND s.generation=d.generation "
   +"JOIN pop_pilot_scene_receipts p ON p.pilot_id=s.pilot_id AND p.epoch=s.epoch AND p.local_id=s.local_id AND p.actor_index=s.actor_index AND p.cid=s.cid AND p.generation=s.generation AND p.identity_rev=? AND p.op='advance-commute' AND p.request_id=json_extract(s.body,'$.lastReceipt') AND p.next_ms<=d.performed_at AND json_remove(p.body,'$.seq')=json_remove(s.body,'$.seq') "
   +"WHERE d.epoch_id=? AND d.actor_index=? AND d.cid=? AND d.generation=? AND d.assignment_id=? AND d.assignment_rev=? AND d.employer_id=? AND d.employer_rev=? AND d.role_key=? AND d.kind='checkin' AND d.shift_start=? AND d.performed_at=? "
   +"AND json_extract(s.body,'$.phase')='arrived' AND json_extract(s.body,'$.room')=? AND json_extract(s.body,'$.position[0]')=? AND json_extract(s.body,'$.position[1]')=? AND json_extract(s.body,'$.crossedDoors')>=2 AND "+meta,
   pilotId,a.localId,id.revision,epoch,id.actorIndex,id.cid,id.generation,a.assignmentId,a.assignmentRevision,a.employerId,a.employerContractRevision,a.roleKey,
   window.shiftStart,h.world_ms,a.desk.room,a.desk.position[0],a.desk.position[1],...base);
  if(!d||!sameClock(h,await head()))return null;
  const shift={shiftId:shiftKey(id.actorIndex,window.shiftStart),startMs:window.shiftStart,endMs:window.shiftStart+slot.durationMinutes*60000};
  const record=payrollStartFromD1Observation(a,{epoch,scope:'private-pop-duty-d1-v1',formal:false,kind:'checkin',
   cid:d.cid,generation:d.generation,assignmentId:d.assignment_id,assignmentRevision:d.assignment_rev,employerId:d.employer_id,
   employerRevision:d.employer_rev,roleKey:d.role_key,shiftStart:d.shift_start,performedAt:d.performed_at,checkedInAt:d.performed_at,
   proofKey:d.proof_key,confirmedOnDuty:false,confirmedOnDutyAtCheckIn:true,scheduledOnly:false,completedShift:false,payable:false},shift);
  return record?{shift,record}:null;
 }
 async function held(a){
  const current=await all("SELECT local_id,shift_id,shift_start,shift_end FROM pop_pilot_work_held WHERE pilot_id=? AND epoch=? LIMIT 2",...base);
  const h=current?.results?.[0];return current?.results?.length===1&&h.local_id===a.localId?h:null;
 }
 const safeResult=(result,kind)=>{
  if(!result?.ok)return no(result?.reason??'payroll-not-confirmed');
  if(kind==='reserve')return yes({stage:'test-wage-reserved',wageReserved:result.held,paid:0,replayed:result.replayed??false});
  if(kind==='settle')return yes({stage:'test-wage-paid',paid:result.paid,replayed:result.replayed??false});
  return yes({stage:result.entireDurationRecorded?'test-shift-covered':'working-test-step',workedMs:result.totalVerifiedMs,
   remainingMs:result.remainingMs,steppedMs:result.steppedMs,paid:0,replayed:result.replayed??false});
 };
 async function operate(q){
  if(!q||Object.keys(q).sort().join(',')!=='action,requestId,selection'||!Object.hasOwn(ops,q.action)||
    !enrolled.has(q.selection)||!request(q.requestId))return no('invalid-pilot-payroll-command');
  try{
   const x=await subject(q.selection);
   if(!x)return no('approved-current-assignment-required');
   const {a,id,h}=x,kind=ops[q.action];
   const ownerKey=[id.actorIndex,id.generation,a.assignmentRevision].map(i=>i.toString(36)).join('-');
   const req='pw:'+kind[0]+':'+ownerKey+':'+q.requestId,authorityId='allow:'+req;
   if(!key(req)||!key(authorityId))return no('invalid-pilot-payroll-command');
   const baseIntent={scope:payrollPilotScope,pilotId,epoch,action:q.action,selection:q.selection,requestId:q.requestId,
    actorIndex:id.actorIndex,assignmentRevision:a.assignmentRevision,economyRevision:a.economyRevision,clockMode};
   if(kind!=='work'){
    const old=await neutral.readActionReceipt(req);
    if(old){
     if(old.kind!==kind||!String(old.intent.shiftId).startsWith('trial-wage:'+id.actorIndex+':')||
      kind==='reserve'&&old.intent.assignmentId!==a.assignmentId)return no('payroll-request-conflict');
     // An explicitly allowed read-only replay, not a new wage grant.
     return await allowed(baseIntent,{replay:true})?safeResult({...old.result,replayed:true},kind):no('payroll-action-not-authorized');
    }
   }
   if(kind==='work'){
    const previous=await get("SELECT shift_id FROM pop_pilot_work_interval WHERE pilot_id=? AND epoch=? AND request_id=? AND principal=? AND local_id=? "
     +"AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND "+meta,...base,req,serverPrincipal,a.localId,a.cid,a.generation,a.assignmentId,a.assignmentRevision,...base);
    const current=previous??await held(a);
    if(!current||!current.shift_id.startsWith('trial-wage:'+id.actorIndex+':'))return no('one-approved-held-shift-required');
    if(previous&&!await allowed(baseIntent,{replay:true}))return no('payroll-action-not-authorized');
    const work=createD1OccupationWorkOwner(db,{requestedScope:workD1Scope,pilotId,epoch,serverPrincipal,clockMode,
     readStepPermit:async(name,intent)=>name===authorityId&&intent.requestId===req&&intent.localId===a.localId&&
      intent.economyRevision===a.economyRevision&&intent.identityRevision===id.revision&&
      await allowed(baseIntent,{fromWorldMs:intent.fromWorldMs,toWorldMs:intent.toWorldMs,
       worldVersion:intent.worldVersion,sceneRevision:intent.sceneRevision})?
      {scope:workD1Scope,id:name,approved:true,clockMode,intent}:null});
    return safeResult(await work.advanceWork({principal:serverPrincipal,localId:a.localId,shiftId:current.shift_id,requestId:req,authorityId}),kind);
   }
   let target,extra;
   if(kind==='reserve'){
    const proof=await recognisedStart(x);
    if(!proof)return no('actual-exact-shift-start-required');
    target={principal:serverPrincipal,assignmentId:a.assignmentId,...proof.shift,expectedEmployerRevision:a.employerRevision};
    extra={attendance:proof.record};
   }else{
    const current=await held(a);
    if(!current||!current.shift_id.startsWith('trial-wage:'+id.actorIndex+':'))return no('one-approved-held-shift-required');
    const sealed=await evidence.readCompletedWork({principal:serverPrincipal,localId:a.localId,shiftId:current.shift_id});
    if(!sealed.ok)return no(sealed.reason);
    target={principal:serverPrincipal,shiftId:current.shift_id,expectedEmployerRevision:a.employerRevision};
    extra={attendanceRecord:sealed.attendanceRecord,serviceRecord:sealed.serviceRecord};
   }
   if(!await allowed(baseIntent,{worldVersion:h.world_version,sceneRevision:h.scene_rev,...(kind==='reserve'?
     {wageReserved:a.wagePerShift,shiftStartMs:target.startMs,shiftEndMs:target.endMs}:{payThisShiftOnly:true})}))
    return no('payroll-action-not-authorized');
   const writer=economy((k,op)=>k===authorityId&&op===kind?
    {scope:occupationEconomyScope,epoch,id:k,kind,approved:true,intent:target,...extra}:null,h);
   const args={...target,authorityId,requestId:req};
   return safeResult(await writer[kind==='reserve'?'reserveShift':'settleShift'](args),kind);
  }catch{return no('pilot-payroll-unavailable')}
 }
 // Inspection is internal and only for already admitted QA. No raw identity,
 // receipt, wallet, cron or formal clock in the response.
 async function view(selection){
  try{
   const x=await subject(selection);
   if(!x)return no('approved-current-assignment-required');
   const {a,h}=x,current=await held(a);
   if(current){
    if(h.world_ms<current.shift_end){
     const position=await get("SELECT post_kind FROM pop_pilot_work_position WHERE pilot_id=? AND epoch=? AND local_id=? AND shift_id=?",...base,a.localId,current.shift_id);
     return yes({stage:position?'funded-test-shift':'funded-not-at-confirmed-worksite',
      remainingMs:current.shift_end-h.world_ms,capabilities:position?['advance-work']:[]});
    }
    const s=await evidence.readCompletedWork({principal:serverPrincipal,localId:a.localId,shiftId:current.shift_id});
    return s.ok?yes({stage:'eligible-for-isolated-wage',workedMs:s.completedWorldMs,verifiedIntervals:s.intervals,capabilities:['settle-wage']}):
     yes({stage:'required-evidence-incomplete',reason:s.reason,capabilities:[]});
   }
   if(await recognisedStart(x))return yes({stage:'verified-exact-checkin',capabilities:['hold-shift']});
   const settled=await get("SELECT json_extract(s.value,'$.wage') AS paid FROM pop_pilot_economy_head h JOIN json_each(h.body,'$.shifts') s "
    +"WHERE h.pilot_id=? AND h.epoch=? AND json_extract(s.value,'$.status')='paid' AND json_extract(s.value,'$.assignmentId')=? "
    +"AND json_extract(s.value,'$.cid')=? AND json_extract(s.value,'$.generation')=? AND json_extract(s.value,'$.employerContractRevision')=? "
    +"AND "+meta+" ORDER BY json_extract(s.value,'$.endMs') DESC LIMIT 1",...base,a.assignmentId,a.cid,a.generation,a.employerContractRevision,...base);
   return settled&&int(settled.paid,1)?yes({stage:'test-wage-paid',paid:settled.paid,capabilities:[]}):
    yes({stage:'no-held-test-shift',capabilities:[]});
  }catch{return no('pilot-payroll-unavailable')}
 }
 return Object.freeze({operate,view});
}
