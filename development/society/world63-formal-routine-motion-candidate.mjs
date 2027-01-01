// Source-only candidate for the existing formal motion owner. Requires separate
// reviewed schema migration and explicit bounded owner authorization. No HTTP.
import {formalRoutineBehaviorAuthority} from './world63-formal-routine-behavior.mjs';
export const formalRoutineMotionAuthority=Symbol('formal generated NPC routine motion owner');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,m=0)=>Number.isSafeInteger(x)&&x>=m;
const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)))),v=>v.toString(16).padStart(2,'0')).join('');
const no=code=>({ok:false,code,actualMovementCommitted:false,writes:0});
const xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
const keys=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','ordinal','cid','generation','receiptId','stateId','tickHash','worldVersion','worldMs','topologyHash','expectedSeq','priorMotionReceipt','realMs','from','to','kind','targetVenue','mapReceipt','clearanceReceipt'];
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const qhash=async(s,grant)=>hash(['formal-routine-motion-receipt-v1',grant,...keys.map(k=>s[k])]);
// Keep both entry points on the same current-scope checks. There is no
// standalone legacy-only schema path on the approved family-motion guard.
export {prepareCurrentRoutineMotionMigration as prepareFormalRoutineMotionMigration}
 from './world63-formal-routine-motion-current-candidate.mjs';

// A receipt remains authoritative after later moves. Never resubmit an
// ambiguous command, or attribute a newer position to an earlier step.
const evidence=`SELECT r.request_id,r.expected_seq,r.x,r.y,r.kind
 FROM world63_formal_motion_receipts r
 JOIN world63_formal_routine_step_intent_v1 k ON k.request_id=r.request_id AND k.payload_hash=r.payload_hash
 JOIN world63_formal_routine_motion_grant_v1 g ON g.grant_id=k.grant_id AND g.approval_receipt=k.approval_receipt
 WHERE r.epoch_id=?1 AND r.epoch_at=?2 AND r.subject_kind='generated-npc' AND r.subject_key=?3
 AND r.cid=?4 AND r.generation=?5 AND r.request_id=?6 AND r.payload_hash=?6 AND r.source_receipt='routine:'||?6
 AND r.expected_seq=?7 AND k.grant_id=?8 AND k.prior_motion_receipt=?9
 AND (g.epoch_id,g.epoch_at,CAST(g.ordinal AS TEXT),g.cid,g.generation,g.topology_hash)=
 (r.epoch_id,r.epoch_at,r.subject_key,r.cid,r.generation,r.topology_hash)
 AND (r.expected_seq,r.world_version,r.world_ms,r.real_ms,r.kind,r.x0,r.y0,r.x,r.y)=
 (k.expected_seq,k.world_version,k.world_ms,k.real_ms,k.kind,k.x0,k.y0,k.x,k.y)`;
const readback=(db,q,head)=>db.prepare(evidence+(head?` AND EXISTS(
 SELECT 1 FROM world63_formal_motion_heads h WHERE
 (h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,h.seq,h.x,h.y,h.last_request)=
 (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.cid,r.generation,r.expected_seq+1,r.x,r.y,r.request_id))`:''))
 .bind(q.epochId,q.epochAt,String(q.ordinal),q.cid,q.generation,q.receiptId,q.expectedSeq,q.grantId,q.priorMotionReceipt);
const unknown=q=>({ok:false,code:'routine-motion-unconfirmed',receiptId:q.receiptId,reconciliation:q,writes:null,actualMovementCommitted:null,noResubmit:true});
export async function reconcileFormalRoutineMotion(env,q,authority){
 if(authority!==formalRoutineMotionAuthority||!H(q?.receiptId)||!N(q.expectedSeq)||!K(q.epochId)||!N(q.epochAt)||
    !K(q.cid)||!N(q.ordinal,1)||q.generation!==1||!K(q.grantId)||!K(q.priorMotionReceipt))return no('invalid-receipt');
 try{
  const row=await readback(env.XILE_DB,q,false).first();
  if(!row)return unknown(q);
  return {ok:true,receiptId:row.request_id,receiptPosition:[row.x,row.y],seq:row.expected_seq+1,
   historical:true,writes:0,actualMovementCommitted:row.kind==='walk',actualPositionCommitted:true,noResubmit:true};
 }catch{return unknown(q)}
}
export function createFormalRoutineMotionOwner({behavior,readApprovedGrant,now=Date.now}={}){
 return Object.freeze({async advance(env,{plan,grantId},authority){
  if(authority!==formalRoutineMotionAuthority||!behavior?.nextStep||typeof readApprovedGrant!=='function'||!K(grantId)||!env?.XILE_DB?.batch)return no('motion-owner-required');
  let submitted=null;
  const uncertain=()=>reconcileFormalRoutineMotion(env,submitted,authority);
  try{
   const step=await behavior.nextStep(env,plan,formalRoutineBehaviorAuthority);
   if(step?.ok!==true||step.source!=='formal-routine-step-candidate-v1'||!H(step.token)||!H(step.tickHash)||!H(step.stateId)||!H(step.receiptId)||!xy(step.from)||!xy(step.to)||!N(step.expectedSeq)||!K(step.priorMotionReceipt)||!K(step.clearanceReceipt)||!K(step.mapReceipt)||!N(step.realMs)||step.realMs>now()||now()-step.realMs>2000)return no('routine-step-proof');
   const g=await readApprovedGrant(env,grantId,step);
   if(g?.verified!==true||!K(g.approvalReceipt)||g.grantId!==grantId||!same(g,step,['epochId','epochAt','ordinal','cid','generation','topologyHash','receiptId','stateId'])||!N(g.issuedRealMs)||!N(g.expiresRealMs,g.issuedRealMs+1)||now()<g.issuedRealMs||now()>=g.expiresRealMs||!N(g.startWorldMs)||!N(g.endWorldMs,g.startWorldMs+1)||step.worldMs<g.startWorldMs||step.worldMs>g.endWorldMs)return no('motion-grant-unverified');
   if(!['hold','walk'].includes(step.kind)||!N(step.worldVersion,1)||!N(step.worldMs)||!H(step.topologyHash)||
      !N(step.ordinal,1)||step.generation!==1||!K(step.cid)||!K(step.epochId)||!N(step.epochAt))return no('routine-step-identity');
   const db=env.XILE_DB,id=await qhash(step,grantId);
   const key=Object.freeze({epochId:step.epochId,epochAt:step.epochAt,ordinal:step.ordinal,cid:step.cid,generation:step.generation,
     receiptId:id,expectedSeq:step.expectedSeq,grantId,priorMotionReceipt:step.priorMotionReceipt});
   const sql=`INSERT INTO world63_formal_routine_step_intent_v1
    (request_id,grant_id,state_id,activity_receipt,tick_hash,expected_seq,prior_motion_receipt,world_version,world_ms,real_ms,
     kind,x0,y0,x,y,map_receipt,clearance_receipt,payload_hash,approval_receipt,issued_real_ms,expires_real_ms,start_world_ms,
     end_world_ms,scope_id,scope_digest,motion_approval) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
   const motion=`INSERT INTO world63_formal_motion_receipts
    (epoch_id,epoch_at,subject_kind,subject_key,cid,generation,request_id,expected_seq,kind,world_version,world_ms,real_ms,
     topology_hash,x0,y0,x,y,source_receipt,payload_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
   const writes=[db.prepare(sql).bind(id,grantId,step.stateId,step.receiptId,step.tickHash,step.expectedSeq,step.priorMotionReceipt,
    step.worldVersion,step.worldMs,step.realMs,step.kind,...step.from,...step.to,step.mapReceipt,step.clearanceReceipt,id,
    g.approvalReceipt,g.issuedRealMs,g.expiresRealMs,g.startWorldMs,g.endWorldMs,g.currentScopeId??null,g.currentScopeDigest??null,g.currentMotionApprovalReceipt??null),
    db.prepare(motion).bind(step.epochId,step.epochAt,'generated-npc',String(step.ordinal),step.cid,step.generation,id,step.expectedSeq,
     step.kind,step.worldVersion,step.worldMs,step.realMs,step.topologyHash,...step.from,...step.to,'routine:'+id,id),
    readback(db,key,true)];
   const instant=now();
   if(!N(instant)||instant<step.realMs||instant-step.realMs>2000||instant>=g.expiresRealMs)return no('routine-step-expired');
   submitted=key;
   const r=await db.batch(writes);
   if(!Array.isArray(r)||r.length!==3||!r.every(x=>x?.success===true))return uncertain();
   const actual=r[2].results?.[0];
   if(actual?.request_id!==id||actual.expected_seq!==step.expectedSeq||actual.x!==step.to[0]||actual.y!==step.to[1])return uncertain();
   return {ok:true,source:'formal-routine-motion-owner-v1',receiptId:id,position:[actual.x,actual.y],seq:actual.expected_seq+1,actualMovementCommitted:step.kind==='walk',actualPositionCommitted:true,writes:2,authorizesEmployment:false,authorizesProperty:false,authorizesPurchase:false};
  }catch{return submitted?uncertain():no('routine-motion-cas-or-proof-failed')}
 }});
}
