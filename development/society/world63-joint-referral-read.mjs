// #587 isolated read-only handoff to a future medical owner. The original
// duty/scene/stock receipts remain the sole source. A synthetic response
// never creates a formal patient, referral, clinic appointment, or bill.
import {shiftScope,matchShiftScope,shiftRealm} from './world63-public-safety-shift-authority.mjs';
export const jointReferralReadAuthority=Symbol('authenticated isolated joint-duty referral reader');
const nat=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const same=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const roles=Object.freeze([{kind:'fire',row:5,actor:4702,prior:4901,role:'extra:firefighter',number:3},
 {kind:'flood',row:6,actor:4703,prior:4702,role:'extra:rescue-worker',number:4}]);
const windowMs=14400000;
const fail=reason=>({ok:false,reason,formal:false,formalMutationEligible:false,writes:0});
const base=(d,status)=>({kind:d.kind,number:d.number,status,medicalOwner:'unverified',patientBinding:'not-established',
 formal:false,formalMutationEligible:false,medicalCareProvided:false,feeCharged:false});
const key=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const safeTime=(x,from,to)=>nat(x,from,to);
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
export function createJointReferralRead({authority,db,scope}={}){
 if(authority!==jointReferralReadAuthority||!matchShiftScope(scope)||typeof db?.prepare!=='function')return null;
 const epoch=shiftScope.epoch;
 const q=(sql,...v)=>db.prepare(sql).bind(...v);
 const one=(sql,...v)=>q(sql,...v).first();
 const all=async(sql,...v)=>(await q(sql,...v).all()).results;
 async function head(){
  return one(`SELECT h.world_version,h.scene_rev,h.world_ms,h.motion_ms,s.revision,s.body
   FROM pop_pilot_duty_head h JOIN pop_pilot_safety_shifts s ON s.epoch=h.epoch_id
   JOIN pop_pilot_safety_shift_command c ON c.epoch=s.epoch
   WHERE h.epoch_id=? AND h.scope='private-pop-duty-d1-v1'
   AND c.version='isolated-command-v1' AND (${shiftRealm})
   AND EXISTS(SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='pop_pilot_safety_shift_joint_gate')`,epoch);
 }
 async function receipt(d,reference){
  // Bind immutable original response receipt, matching attendance/role and
  // actual original command action, never create a new receipt or infer one
  // from an event-only presentation. An old ended claim remains evidence.
  return one(`SELECT r.*,k.opens,k.ends,k.attendance,l.request_id AS action_id,l.seq,l.at_ms,l.room,l.doors,
   c.performed_at AS checked_in,c.shift_start AS attendance_shift
   FROM pop_pilot_duty_receipt r
   JOIN pop_pilot_duty_binding b USING(epoch_id,actor_index,cid,generation,assignment_id,assignment_rev,employer_id,employer_rev,role_key)
   JOIN pop_pilot_safety_shift_command_claims k ON k.epoch=r.epoch_id AND k.actor_index=r.actor_index AND k.cid=r.cid
   JOIN pop_pilot_duty_receipt c ON c.epoch_id=k.epoch AND c.request_id=k.attendance AND c.kind='checkin'
     AND c.actor_index=r.actor_index AND c.cid=r.cid AND c.generation=r.generation AND c.assignment_id=r.assignment_id
     AND c.assignment_rev=r.assignment_rev AND c.employer_id=r.employer_id AND c.employer_rev=r.employer_rev
     AND c.role_key=r.role_key AND c.shift_start=r.shift_start
   JOIN pop_pilot_safety_shift_command_log l ON l.epoch=r.epoch_id AND l.actor_index=r.actor_index AND l.service_ref=r.reference_key
   JOIN pop_pilot_safety_shift_actions a ON a.epoch=l.epoch AND a.request_id=l.request_id AND a.op=l.op AND a.actor_index=l.actor_index
   WHERE r.epoch_id=? AND r.actor_index=? AND r.kind='service' AND r.reference_key=? AND r.role_key=?
   AND r.employer_id='pilot:trial-shifts-city1:fire' AND r.request_id='task:'||l.request_id
   AND r.proof_key='activity:'||l.request_id AND l.op='command-crew-sign-return'
   AND a.attendance_id=k.attendance AND a.service_ref=r.reference_key AND a.seq=l.seq AND a.world_ms=l.at_ms
   AND a.room=l.room AND a.x=l.x AND a.y=l.y AND a.doors=l.doors AND a.walked=l.walked
   AND b.origin='authorized-local-placement' AND b.shift_group=?`,epoch,d.actor,reference,d.role,d.row-4);
 }
 async function steps(d,handoff){
  return all(`SELECT l.*,a.attendance_id,a.world_ms AS action_at,a.room AS action_room,
    a.x AS action_x,a.y AS action_y,a.walked AS action_walked,a.doors AS action_doors
   FROM pop_pilot_safety_shift_command_log l
   JOIN pop_pilot_safety_shift_actions a ON a.epoch=l.epoch AND a.request_id=l.request_id AND a.op=l.op AND a.actor_index=l.actor_index
   JOIN pop_pilot_duty_receipt ar ON ar.epoch_id=a.epoch AND ar.actor_index=a.actor_index AND ar.request_id=a.attendance_id AND ar.kind='checkin'
   WHERE l.epoch=? AND l.seq=a.seq AND l.at_ms=a.world_ms AND l.room=a.room AND l.x=a.x AND l.y=a.y
   AND l.walked=a.walked AND l.doors=a.doors AND ar.performed_at<=a.world_ms
   AND (l.op<>'command-back' OR l.phase='arrived')
   AND ((l.actor_index=? AND l.op='command-fire-offer' AND l.request_id=?)
     OR (l.actor_index=? AND l.op='command-back' AND l.phase='arrived' AND l.at_ms=?
       AND EXISTS(SELECT 1 FROM pop_pilot_safety_shift_command_claims pk WHERE pk.epoch=l.epoch
         AND pk.actor_index=l.actor_index AND pk.attendance=a.attendance_id AND pk.ends=l.at_ms))
     OR (l.actor_index=? AND l.op IN ('command-fire-accept','command-crew-dispatch','command-crew-issue',
          'command-crew-arrive','command-crew-assist','command-crew-complete','command-crew-sign-return','command-back')))
   ORDER BY l.seq LIMIT 16`,epoch,d.prior,handoff.offerId,d.prior,handoff.homeAt,d.actor);
 }
 async function verify(h,c,d){
  const j=c.joint,r=c.rows?.[d.row],e=r?.event,s=r?.service;
  if(![j.supplied?.[d.kind],j.stock?.[d.kind],j.used?.[d.kind]].every(v=>v===0||v===1))
   return base(d,'resource-evidence-unknown');
  if(!e||!s)return base(d,j.supplied[d.kind]===0&&j.stock[d.kind]===0&&j.used[d.kind]===0?'awaiting-resource':'not-yet-verified');
  const ref=s.reference,tag=key(ref)&&ref.match(/^response:1:(3|4):(\d+)$/);
  if(!tag||Number(tag[1])!==d.number||e.kind!==d.kind||e.number!==d.number||
    s.service!=='fire-rescue'||s.phase!=='completed'||s.payable!==false||s.careRequested!==true||
    s.careProvided!==false||s.missionClosed!==false||
    e.care?.kind!=='care-request'||e.care.state!=='pending'||e.care.visibleInjury!==false||e.care.healthChanged!==false||
    j.supplied[d.kind]!==1||j.stock[d.kind]!==0||j.used[d.kind]!==1)return base(d,'source-evidence-unverified');
  const times=[Number(tag[2]),e.dispatchedAt,e.issuedAt,e.arrivedAt,e.consumedAt,e.completedAt,e.returnedAt];
  if(times.some((v,i)=>!safeTime(v,i?times[i-1]:0,h.world_ms))||e.completedAt!==s.performedAt||
     e.consumedAt+120000>e.completedAt||e.room!=='post-1-2:1'||e.crossedDoors!==2||
     !Number.isFinite(e.metres)||e.metres<=0)return base(d,'source-evidence-unverified');
  const transfer=j.handoffs?.find(x=>x.from===d.row-1&&x.to===d.row);
  if(!transfer||!key(transfer.offerId)||!key(transfer.acceptId)||transfer.offerId===transfer.acceptId||
     !safeTime(transfer.offeredAt,0,e.dispatchedAt)||!safeTime(transfer.acceptedAt,transfer.offeredAt,e.dispatchedAt)||
     !safeTime(transfer.homeAt,transfer.acceptedAt,e.dispatchedAt))return base(d,'handoff-unverified');
  const p=await receipt(d,ref);
  if(!p||p.at_ms!==e.returnedAt||p.performed_at!==e.completedAt||p.room!==e.room||p.doors!==2||
     !safeTime(p.checked_in,p.shift_start,e.dispatchedAt)||p.opens!==p.checked_in||
     p.attendance_shift!==p.shift_start||e.returnedAt>=p.shift_start+windowMs||
     (p.ends!==null&&!safeTime(p.ends,e.returnedAt,h.world_ms)))return base(d,'receipt-unverified');
  const logs=await steps(d,transfer);
  if(!Array.isArray(logs)||logs.length>=16)return base(d,'receipt-unverified');
  const seq=[['command-fire-offer',transfer.offeredAt,d.prior],['command-fire-accept',transfer.acceptedAt,d.actor],
   ['command-crew-dispatch',e.dispatchedAt,d.actor],['command-crew-issue',e.issuedAt,d.actor],
   ['command-crew-arrive',e.arrivedAt,d.actor],['command-crew-assist',e.consumedAt+120000,d.actor],
   ['command-crew-complete',e.completedAt,d.actor],['command-crew-sign-return',e.returnedAt,d.actor]];
  let last=-1;const verified=[];
  for(const [op,time,actor] of seq){
   const list=logs.filter(l=>l.op===op&&l.actor_index===actor&&l.at_ms===time);
   const v=list[0];if(list.length!==1||v.seq<=last||actor===d.actor&&v.attendance_id!==p.attendance||
     time!==v.action_at||v.room!==v.action_room||v.x!==v.action_x||v.y!==v.action_y||
     v.walked!==v.action_walked||v.doors!==v.action_doors)return base(d,'receipt-unverified');
   verified.push(v);last=v.seq;
  }
  const [offer,accept,, ,arrive,assist,complete,returned]=verified;
  if(offer.request_id!==transfer.offerId||accept.request_id!==transfer.acceptId||accept.seq!==offer.seq+1||
     returned.request_id!==p.action_id||returned.service_ref!==ref||
     !logs.some(l=>l.actor_index===d.prior&&l.op==='command-back'&&l.at_ms===transfer.homeAt&&l.phase==='arrived'&&l.doors===2&&l.seq>accept.seq&&l.seq<verified[2].seq)||
     arrive.room!=='street'||arrive.doors!==1||arrive.walked<=0||
     !same(arrive,assist,['room','x','y'])||!same(arrive,complete,['room','x','y']))return base(d,'receipt-unverified');
  if(p.ends!==null&&!logs.some(l=>l.op==='command-back'&&l.phase==='arrived'&&l.doors===2&&l.at_ms===p.ends&&l.seq>last))
   return base(d,'receipt-unverified');
  return {...base(d,'awaiting-authorized-medical-owner'),responseCompletedAt:e.completedAt,returnedAt:e.returnedAt,
    historicalDuty:p.ends!==null,verifiedSourceReceipt:true};
 }
 return async function read(){
  try{
   const h=await head();if(!h||!nat(h.world_version,1)||!nat(h.scene_rev,1)||!nat(h.world_ms)||!nat(h.revision))return fail('isolated-owner-unavailable');
   const c=parse(h.body)?.combined;
   if(!c?.joint||!Array.isArray(c.rows)||c.rows.length>7||!Array.isArray(c.joint.handoffs)||c.joint.handoffs.length>2)return fail('joint-profile-unavailable');
   const referrals=[];for(const d of roles)referrals.push(await verify(h,c,d));
   const after=await head();if(!same(h,after,['world_version','scene_rev','world_ms','motion_ms','revision','body']))return fail('source-snapshot-changed');
   return {ok:true,scope:'isolated-joint-referral-read-v1',formal:false,formalMutationEligible:false,
    worldVersion:h.world_version,referrals,writes:0,authorizesAdmission:false,authorizesCare:false};
  }catch{return fail('isolated-owner-unavailable')}
 };
}
