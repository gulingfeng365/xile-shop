// The sole work-time writer for the authorized, dedicated, stationary NPC
// scenario. An operator may explicitly step this synthetic clock. No client
// timestamps, no wall time, no interpolation between positions or sessions.
import {payrollEvidenceScope,confirmIsolatedFullShift} from './world63-occupation-payroll-evidence.mjs';
import {popPilotMode} from './world63-occupation-economy-contract.mjs';

export const workD1Scope='world63-pop-private-stationary-work-v1';
export const maxSyntheticWorkStepMs=600000;
const key=k=>typeof k==='string'&&/^[a-zA-Z0-9._:-]{1,100}$/.test(k);
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const no=reason=>({ok:false,reason,formal:false});
const mode='approved-isolated-test-clock';
const gate=`EXISTS (SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1')
 AND (SELECT count(*) FROM pop_pilot_meta)=1
 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name)
 IN('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))`;
const matching=(d,p)=>['pilotId','epoch','localId','shiftId','worldVersion','sceneRevision','motionMs',
 'economyRevision','identityRevision','sceneSeq','fromWorldMs','toWorldMs','requestId','principal'].every(k=>d[k]===p[k]);

export function createD1OccupationWorkOwner(db,{requestedScope,pilotId,epoch,serverPrincipal,clockMode,readStepPermit}={}){
 if(typeof db?.prepare!=='function'||requestedScope!==workD1Scope||!key(pilotId)||!key(epoch)||
   !epoch.startsWith('synthetic.')||!key(serverPrincipal)||clockMode!==mode||typeof readStepPermit!=='function')
  throw new TypeError('approved dedicated stationary work and test clock required');
 const query=(sql,...args)=>db.prepare(sql).bind(...args);
 const get=(sql,...args)=>query(sql,...args).first();
 const old=req=>get(`SELECT * FROM pop_pilot_work_interval WHERE pilot_id=? AND epoch=? AND request_id=? AND ${gate}`,
  pilotId,epoch,req,pilotId,epoch);
 const response=(r,replayed=false)=>({ok:true,formal:false,clockMode:'synthetic-step',naturalElapsed:false,
  shiftId:r.shift_id,steppedMs:r.end_ms-r.start_ms,totalVerifiedMs:r.end_ms-r.shift_start,
  remainingMs:r.shift_end-r.end_ms,worldVersion:r.expected_world+1,sceneRevision:r.expected_scene+1,
  entireDurationRecorded:r.end_ms===r.shift_end,payable:false,replayed});
 const replay=(r,q)=>r.principal===serverPrincipal&&r.permit_id===q.authorityId&&r.local_id===q.localId&&r.shift_id===q.shiftId
  ?response(r,true):no('work-request-conflict');
 async function advanceWork(q){
  if(q?.principal!==serverPrincipal||!key(q?.localId)||!key(q?.shiftId)||!key(q?.requestId)||!key(q?.authorityId))
   return no('invalid-server-work-command');
  try{
   const saved=await old(q.requestId);
   if(saved)return replay(saved,q);
   const d=await get(`SELECT * FROM pop_pilot_work_desk WHERE pilot_id=? AND epoch=? AND local_id=? AND shift_id=?`,
    pilotId,epoch,q.localId,q.shiftId);
   if(!d)return no('protected-desk-or-hold-unavailable');
   if(!int(d.world_ms,d.shift_start,d.shift_end-1))return no('shift-outside-window');
   const next=d.world_ms+Math.min(maxSyntheticWorkStepMs,d.shift_end-d.world_ms);
   const intent={pilotId,epoch,localId:d.local_id,shiftId:d.shift_id,worldVersion:d.world_version,
    sceneRevision:d.scene_rev,motionMs:d.motion_ms,economyRevision:d.economy_rev,identityRevision:d.identity_rev,
    sceneSeq:d.scene_seq,fromWorldMs:d.world_ms,toWorldMs:next,requestId:q.requestId,principal:serverPrincipal};
   // Restricted authority receives the server-computed step. A browser may
   // choose to request a step, but never its clock, location, actor proof or amount.
   const permit=await readStepPermit(q.authorityId,{...intent});
   if(permit?.scope!==workD1Scope||permit.id!==q.authorityId||permit.approved!==true||
     permit.clockMode!==mode||!permit.intent||!matching(intent,permit.intent))return no('work-step-not-authorized');
   const m=[pilotId,epoch,q.requestId,q.authorityId,serverPrincipal,d.local_id,d.actor_index,d.cid,d.generation,
    d.identity_rev,d.assignment_id,d.assignment_rev,d.employer_id,d.contract_rev,d.role_key,d.shift_id,d.shift_start,d.shift_end,
    d.scene_seq,d.arrival_receipt,d.checkin_receipt,d.economy_rev,d.world_version,d.scene_rev,d.motion_ms,d.world_ms,next];
   const written=await get(`INSERT INTO pop_pilot_work_interval VALUES(${m.map(()=>'?').join(',')}) RETURNING *`,...m);
   return written?response(written):no('work-step-not-confirmed');
  }catch(error){
   try{const committed=await old(q.requestId);if(committed)return replay(committed,q)}catch{/* unavailable */}
   const reason=String(error?.message??'')+' '+String(error?.cause?.message??'');
   return no(reason.includes('pilot_work_gap')?'uncovered-shift-time':
    reason.includes('pilot_work_authority_changed')?'stale-stationary-source':'work-step-unavailable');
  }
 }
 async function readCompletedWork({principal,localId,shiftId}={}){
  if(principal!==serverPrincipal||!key(localId)||!key(shiftId))return no('invalid-server-work-command');
  try{
   // One D1 snapshot over the held contract, all durable measured intervals
   // and the matching actual domain event preserved by the duty repository.
   const r=await get(`SELECT w.*,dh.world_ms AS now,
    (SELECT json_group_array(json_object('id',i.request_id,'start',i.start_ms,'end',i.end_ms,
      'world',i.expected_world+1,'clock',i.expected_scene+1)) FROM (
     SELECT * FROM pop_pilot_work_interval WHERE pilot_id=w.pilot_id AND epoch=w.epoch AND shift_id=w.shift_id
      AND local_id=w.local_id AND actor_index=w.actor_index AND cid=w.cid AND generation=w.generation
      AND identity_rev=w.identity_rev AND assignment_id=w.assignment_id AND assignment_rev=w.assignment_rev
      AND employer_id=w.employer_id AND contract_rev=w.contract_rev AND role_key=w.role_key
      AND shift_start=w.shift_start AND shift_end=w.shift_end ORDER BY start_ms LIMIT 1441
    ) i) AS spans,
    (SELECT json_object('proof',d.proof_key,'at',d.performed_at) FROM pop_pilot_duty_receipt d
      WHERE d.epoch_id=w.epoch AND d.actor_index=w.actor_index AND d.cid=w.cid AND d.generation=w.generation
      AND d.assignment_id=w.assignment_id AND d.assignment_rev=w.assignment_rev AND d.role_key=w.role_key
      AND d.employer_id=w.employer_id AND d.employer_rev=w.contract_rev AND d.shift_start=w.shift_start
      AND d.kind='service' AND d.performed_at>=w.shift_start AND d.performed_at<w.shift_end
      AND substr(d.reference_key,1,length(w.required_service)+1)=w.required_service||':'
      ORDER BY d.performed_at LIMIT 1) AS event
    FROM pop_pilot_work_held w JOIN pop_pilot_duty_head dh ON dh.epoch_id=w.epoch AND dh.scope='private-pop-duty-d1-v1'
    WHERE w.pilot_id=? AND w.epoch=? AND w.local_id=? AND w.shift_id=?`,pilotId,epoch,localId,shiftId);
   if(!r)return no('payroll-hold-unavailable');
   const rows=JSON.parse(r.spans),event=r.event?JSON.parse(r.event):null;
   const h={epoch,shiftId,assignmentId:r.assignment_id,cid:r.cid,generation:r.generation,employerId:r.employer_id,
    employerContractRevision:r.contract_rev,roleKey:r.role_key,startMs:r.shift_start,endMs:r.shift_end};
   const intervals=rows.map(p=>({...h,receiptId:p.id,start:p.start,end:p.end,observedAt:p.end,
    worldVersion:p.world,clockRevision:p.clock,paused:false,fullCoverage:true,status:'confirmed-work'}));
   const attendanceRecord={...h,scope:payrollEvidenceScope,source:'isolated-attendance-owner',kind:'sealed-work-intervals',
    formal:false,immutable:true,receiptId:'work-seal:'+shiftId,sealedAt:r.shift_end,intervals};
   const serviceRecord=event?{...h,scope:payrollEvidenceScope,source:'isolated-service-owner',formal:false,receiptId:event.proof,
    verifiedEvent:{ok:true,service:r.required_service,performedAt:event.at,completedShift:false,payable:false}}:null;
   const verified=confirmIsolatedFullShift({...h,requiredService:r.required_service},{record:attendanceRecord,service:serviceRecord,now:r.now});
   if(!verified.ok)return no(verified.reason);
   return {ok:true,formal:false,clockMode:'synthetic-step',naturalElapsed:false,intervals:rows.length,
    completedWorldMs:h.endMs-h.startMs,attendanceRecord,serviceRecord};
  }catch{return no('work-evidence-unavailable')}
 }
 return {advanceWork,readCompletedWork};
}
