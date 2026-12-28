// Isolated, server-side continuation. Never creates appointments, reservations,
// commute policies, grants, or initial attendance. No route or cron registration.
import {readClock} from './worker.mjs';
import {readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority} from './world63-formal-npc-economy-principal.mjs';
import {bakeryCommuteAuthority,bakeryCommuteBytes,createBakeryCommuteOwner} from './world63-npc-bakery-commute-owner.mjs';
import {createBakeryWorkflow,bakeryWorkflowAuthority} from './world63-formal-npc-bakery-workflow.mjs';
import {nextReservedWorkdayAction} from './world63-npc-reserved-workday.mjs';
import {advanceAfterWork,afterWorkOwner} from './world63-npc-after-work.mjs';

const bad=code=>({ok:false,code});
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const matches=(a,b)=>Object.keys(b).every(k=>a?.[k]===b[k]);
const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bakeryCommuteBytes(data))),
 b=>b.toString(16).padStart(2,'0')).join('');
const position=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>position(a)&&position(b)&&a[0]===b[0]&&a[1]===b[1];
class Unconfirmed extends Error {}
const requireProof=(ok,code)=>{if(!ok)throw new Unconfirmed(code)};

// Home owner must independently validate each committed movement, transitions
// across doors, elapsed movement budget and the current canonical head. These
// consistency checks alone never authorize a movement or establish presence.
async function returnState(home,scope){
 requireProof(home?.readResidence&&home.readJourney&&home.verifyJourney,'return-owner-required');
 const residence=structuredClone(await home.readResidence(structuredClone(scope)));
 const {principalKey,reservationId,landing,worldMs,memberRevision}=scope;
 requireProof(residence?.verified===true&&matches(residence,{principalKey,memberRevision})&&
  key(residence.proofId)&&key(residence.homeId)&&key(residence.doorId)&&position(residence.door)&&
  position(residence.inside)&&(!scope.homeId||scope.homeId===residence.homeId),'residence-unconfirmed');
 const {homeId,doorId,proofId}=residence;
 const journey=structuredClone(await home.readJourney(structuredClone({...scope,residence})));
 requireProof(matches(journey,{principalKey,reservationId,homeId,doorId,residenceProof:proofId})&&
  Array.isArray(journey.steps)&&journey.steps.length<=4096,'journey-unconfirmed');
 let previous={phase:'landing',position:[landing.x,landing.y],worldMs:landing.world_ms};
 const seen=new Set();
 for(const step of journey.steps){
  const transitions={landing:['street'],street:['street','door'],door:['lobby','inside'],lobby:['floor'],floor:['floor','inside'],inside:[]};
  requireProof(transitions[previous.phase].includes(step.phase)&&key(step.receiptId)&&!seen.has(step.receiptId)&&
   nat(step.worldMs)&&step.worldMs>previous.worldMs&&step.worldMs<=worldMs&&
   same(step.from,previous.position)&&position(step.position)&&
   (step.phase!=='door'||same(step.position,residence.door))&&
   (step.phase!=='inside'||same(step.position,residence.inside)),'return-discontinuous');
  seen.add(step.receiptId);
  previous=step;
 }
 requireProof(await home.verifyJourney({...scope,residence:structuredClone(residence)},structuredClone(journey))===true,
  'return-evidence-required');
 return {residence,journey,phase:previous.phase};
}

const evidenceSQL=`SELECT r.owner_approval_id,r.amount,t.approval_digest,t.signature,t.policy_json,
 a.proof_id,a.duty,a.member_revision,c.completion_id,z.receipt_id production
 FROM world63_npc_wage_reservations r
 JOIN world63_npc_bakery_commute_trips t USING(reservation_id)
 JOIN world63_npc_bakery_attendance_receipts a USING(trip_id)
 JOIN society_pop_events e ON e.proof_id=a.proof_id AND e.request_id=a.request_id
 AND e.event_type='attendance' AND e.epoch_id=r.epoch_id AND e.epoch_at=r.epoch_at
 AND e.ordinal=r.ordinal AND e.cid=r.cid AND e.generation=r.generation
 LEFT JOIN world63_npc_work_completion c USING(reservation_id)
 LEFT JOIN world63_formal_npc_retail_production_tasks z USING(reservation_id)
 WHERE r.reservation_id=? AND r.principal_key=? AND a.proof_id=?`;

export function createNationalDutyLifecycle({env,isolated,readApprovedTrip,readTrustedIssuer,
 readScene,readGrant,now=Date.now,home}={}){
 const db=env?.XILE_DB;
 const first=(sql,...args)=>db.prepare(sql).bind(...args).first();
 async function state(q){
  requireProof(isolated===true&&env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&
   env.XILE_DB===db&&db,'isolated-owner-required');
  const v=await readFormalNpcPrincipal(db,q,formalNpcEconomyPrincipalAuthority);
  const j=v?.current?.occupation,a=v?.current?.attendance;
  requireProof(v?.ok&&v.nativeMarketAccount&&v.current.lifeState==='active'&&j?.sector===6&&
   j.roleKey==='base:0'&&a?.assignmentId===j.assignmentId&&['on-duty','off-duty'].includes(a.duty),'attendance-required');
  const e=await first(evidenceSQL,q.reservationId,v.principalKey,a.proofReceipt);
  requireProof(e&&e.duty===a.duty&&e.member_revision+1===v.memberRevision&&e.amount===12&&
   key(e.owner_approval_id),'reservation-or-duty-changed');
  const trip=structuredClone(await readApprovedTrip({...q})),p=trip?.policy;
  const {cid,generation,principalKey,memberRevision,worldVersion,worldMs}=v;
  const subjectHash=await hash([q.epochId,q.epochAt,q.ordinal,cid,generation,j.assignmentId,
   q.choiceId,p?.firmKey,j.roleKey,j.employerId]);
  requireProof(trip?.authorityVerified===true&&trip.revoked===false&&matches(p,{...q,cid,generation,
   assignmentId:j.assignmentId,siteId:a.siteId,subjectHash,attendanceAuthorized:true,
   domain:'world63-npc-bakery-commute-v1'})&&trip.signature===e.signature&&
   new TextDecoder().decode(bakeryCommuteBytes(p))===e.policy_json&&trip.approvalDigest===e.approval_digest&&
   await hash([p,trip.signature])===trip.approvalDigest,'trip-changed');
  const purpose='npc-bakery-commute-attendance',issuer=await readTrustedIssuer(p.issuerKeyId,purpose);
  requireProof(issuer?.valid===true&&issuer.purpose===purpose&&await crypto.subtle.verify('Ed25519',
   issuer.publicKey,Uint8Array.from(trip.signature.match(/../g),x=>parseInt(x,16)),bakeryCommuteBytes(p)),'trip-invalid');
  const next=await nextReservedWorkdayAction(db,trip,{version:worldVersion,now:worldMs});
  requireProof(next.ok,next.code);
  requireProof((next.finished||['complete','pay'].includes(next.op))===(a.duty==='off-duty'),'attendance-inconsistent');
  const last=next.finished?await first('SELECT * FROM npc_after_work_steps WHERE reservation_id=? ORDER BY step DESC LIMIT 1',q.reservationId):null;
  requireProof(!last||last.principal_key===principalKey,'departure-mismatch');
  const op=next.finished?(last?.phase==='landing'?'return':'after-work'):next.op;
  const scope={...q,cid,generation,principalKey,subjectHash,firmKey:p.firmKey,siteId:p.siteId,
   assignmentId:j.assignmentId,budgetApprovalId:e.owner_approval_id,approvalDigest:trip.approvalDigest};
  const clock=await readClock(env),at=now();
  requireProof(nat(at)&&p.issuedAt<=at&&at<p.expiresAt,'trip-expired');
  requireProof(clock.paused===false&&nat(worldMs)&&clock.worldMs>=worldMs&&clock.worldMs-worldMs<=300000,
   'clock-unavailable');
  return {scope,e,op,next,last,memberRevision,worldVersion,worldMs,homeId:v.current.homeId,revision:clock.revision};
 }
 // The grant reader is a trusted owner, independent of both employment and
 // signed commute. Each operation, including counter shopping, needs its own
 // fresh per-person grant. Caller input only identifies the reservation.
 async function permit(s,op){
  const expected={...s.scope,op};
  const grant=await readGrant({...expected}),at=now();
  requireProof(matches(grant,expected)&&grant.authorityVerified===true&&grant.revoked===false&&
   key(grant.approvalId)&&nat(grant.issuedAt)&&nat(grant.expiresAt)&&nat(at)&&
   grant.issuedAt<=at&&at<grant.expiresAt&&grant.expiresAt-grant.issuedAt<=86400000,'grant-required');
  return grant.approvalId;
 }
 async function one(q){
  const s=await state(q),{op,scope,e,last}=s;
  if(s.next.waiting)return s.next;
  requireProof(['produce','off-duty','complete','pay','after-work','return'].includes(op),'unsupported-transition');
  const ops=op==='after-work'?[op,'daily-counter-meal']:[op];
  const permits=()=>Promise.all(ops.map(action=>permit(s,action)));
  const ids=await permits();
  requireProof(new Set(ids).size===ids.length,'distinct-grants-required');
  const homeScope=x=>({...scope,memberRevision:x.memberRevision,worldVersion:x.worldVersion,
   worldMs:x.worldMs,homeId:x.homeId,landing:{...x.last}});
  let out,prior;
  if(op==='return'){
   prior=await returnState(home,homeScope(s));
   if(prior.phase==='inside'){
    requireProof((await permits()).every((id,i)=>id===ids[i]),'scope-changed-reread');
    return {ok:true,op,phase:'inside',replayed:true};
   }
   requireProof(typeof home.advance==='function','return-owner-required');
   out=await home.advance({...homeScope(s),...structuredClone(prior)});
  }else if(op==='after-work'){
   out=await advanceAfterWork(db,q,readScene,afterWorkOwner);
  }else if(op==='off-duty'){
   const pin={...scope,roleKey:'base:0'};
   const commute=createBakeryCommuteOwner(db,{pin,readApprovedTrip,readTrustedIssuer,readScene,now},bakeryCommuteAuthority);
   out=await commute.attendance(q,op);
  }else{
   const workflow=createBakeryWorkflow(db,{readScene,readApprovedBudget:async()=>null},bakeryWorkflowAuthority);
   out=op==='pay'?await workflow.pay({...q,completionId:e.completion_id,
    requestId:'npc-bakery-sole-wage:'+await hash([e.completion_id,scope.subjectHash])}):await workflow[op](q);
  }
  if(!out?.ok)return bad(out?.code??'owner-unconfirmed');
  const after=await state(q);
  const renewed=await permits().catch(()=>null);
  requireProof(matches(after.scope,scope)&&after.revision===s.revision&&after.worldMs===s.worldMs&&
   after.worldVersion>=s.worldVersion&&renewed?.every((id,i)=>id===ids[i]),'scope-changed-reread');
  if(out.waiting)return {ok:true,op,waiting:true};
  if(op==='return'){
   const current=await returnState(home,homeScope(after));
   const steps=current.journey.steps;
   requireProof(await hash(current.residence)===await hash(prior.residence)&&steps.length===prior.journey.steps.length+1&&
    await hash(steps.slice(0,-1))===await hash(prior.journey.steps),'return-not-confirmed');
   return {ok:true,op,phase:current.phase,receipt:steps.at(-1).receiptId};
  }
  if(op==='after-work'){
   const row=after.last;
   requireProof(row&&(out.phase==='meal'?row.phase==='counter'&&row.visit_id===last?.visit_id:
    row.phase===out.phase&&row.step===(last?.step??0)+1&&same(out.position,[row.x,row.y])),'departure-unconfirmed');
   const result={ok:true,op,phase:row.phase,step:row.step};
   if(row.phase==='counter'){
    const meal=await first(`SELECT r.request_id,r.delta FROM npc_meal_decisions d
     JOIN society_npc_economic_authorizations a ON a.proof_id='npc-meal:'||d.receipt_id
      AND a.principal_key=d.principal_key AND a.kind='npc-meal' AND a.delta=-d.price
     JOIN society_receipts r ON r.actor=a.principal_key AND r.request_id=a.request_id
      AND r.command=a.kind AND r.delta=a.delta WHERE d.visit_id=? AND d.principal_key=? AND d.consent=1`,
     row.visit_id,scope.principalKey);
    if(meal)result.purchase=meal;
    else if(['meal-declined','insufficient-funds','store-unavailable'].includes(out.meal?.code))result.declined=out.meal.code;
    else return bad('checkout-unconfirmed');
   }
   return result;
  }
  const receipt={produce:after.e.production,'off-duty':after.op==='complete'&&after.e.proof_id,
   complete:after.op==='pay'&&after.e.completion_id,pay:after.next.finished&&e.completion_id}[op];
  requireProof(key(receipt),'transition-unconfirmed');
  return {ok:true,op,receipt,replayed:out.replayed===true};
 }
 return Object.freeze({async advance(rows){
  if(!Array.isArray(rows)||!rows.length||rows.length>16)return bad('batch-size');
  const results=[],seen=new Set();
  for(const row of rows){
   try{
    const {epochId,epochAt,ordinal,choiceId,reservationId}=row;
    requireProof(Object.keys(row).length===5,'invalid-scope');
    requireProof(key(epochId)&&nat(epochAt)&&nat(ordinal)&&key(choiceId)&&key(reservationId),'invalid-scope');
    const id=JSON.stringify([epochId,epochAt,ordinal]);
    requireProof(!seen.has(id),'duplicate-person');
    seen.add(id);
    results.push(await one({epochId,epochAt,ordinal,choiceId,reservationId}));
   }catch(error){results.push(bad(error instanceof Unconfirmed?error.message:'duty-unconfirmed'))}
  }
  return {ok:results.every(r=>r.ok),results};
 }});
}
