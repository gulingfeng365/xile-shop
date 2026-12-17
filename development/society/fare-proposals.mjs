// Existing verified browser session and canonical world clock are required.
// The company and position are always read from game state, never client input.
const okInt=v=>Number.isSafeInteger(v)&&v>=0;
const key=v=>typeof v==='string'&&/^[a-z][a-z0-9:-]{0,75}$/.test(v);
const note=v=>typeof v==='string'&&v.trim().length>=2&&v.trim().length<=280;
const signed=(a,w,t)=>typeof a?.uid==='string'&&a.uid&&typeof a.sessionHash==='string'&&a.sessionHash&&
 okInt(w?.worldMs)&&w.worldMs>0&&okInt(w.revision)&&w.revision>0&&typeof w.paused==='boolean'&&Number.isFinite(Date.parse(t));
const permit=(column)=>`EXISTS(SELECT 1 FROM society_entities f
 WHERE f.kind='firms' AND f.entity_id=l.operator_firm_id AND json_extract(f.body,'$.open')=1
 AND COALESCE(json_extract(f.body,'$.closed'),0)=0 AND (
   json_extract(f.body,'$.owner')=?1 OR EXISTS(
   SELECT 1 FROM transit_fare_mandates m JOIN society_entities p ON p.kind='people' AND p.entity_id=m.uid
   WHERE m.firm_id=f.entity_id AND m.uid=?1 AND m.${column}=1 AND
     CAST(json_extract(p.body,'$.firm') AS TEXT)=m.firm_id AND json_extract(p.body,'$.role') IS NOT NULL
     AND COALESCE(json_extract(p.body,'$.suspended'),0)=0
 )))`;
const session=`EXISTS(SELECT 1 FROM sessions WHERE user_id=?1 AND token_hash=?2 AND expires_at>?3)`;
const head=`COALESCE((SELECT MAX(revision) FROM transit_fare_revisions WHERE line_id=l.id),0)`;
const ret=(status,code,x={})=>({status,code,...x});
export async function proposeFare(db,{actor,world,serverNow,lineId,fareCoins,expectedRevision,effectiveWorldMs,reason}){
 if(!signed(actor,world,serverNow))return ret(401,'signin-required');
 const when=effectiveWorldMs??world.worldMs;
 if(world.paused)return ret(409,'world-paused');
 if(!key(lineId)||!okInt(fareCoins)||!okInt(expectedRevision)||!okInt(when)||when<world.worldMs||!note(reason))return ret(400,'invalid-proposal');
 const proposalId='p:'+crypto.randomUUID();
 const row=await db.prepare(`INSERT INTO transit_fare_proposals
 (id,line_id,operator_firm_id,fare_coins,base_revision,effective_world_ms,submitted_by,submitted_at,reason,submitted_at_world_ms)
 SELECT ?4,l.id,l.operator_firm_id,?6,?7,?8,?1,?3,?9,?10 FROM transit_fare_lines l
 WHERE l.id=?5 AND l.operator_firm_id IS NOT NULL AND ${session} AND ${permit('may_propose')} AND ${head}=?7
 RETURNING id,line_id,base_revision`).bind(actor.uid,actor.sessionHash,serverNow,proposalId,lineId,fareCoins,expectedRevision,when,reason.trim(),world.worldMs).first();
 return row?ret(200,'submitted',{id:row.id,lineId:row.line_id,baseRevision:row.base_revision}):ret(409,'stale-or-permission-changed');
}
export async function decideFare(db,{actor,ownerUid,world,serverNow,proposalId,expectedRevision,action,reason}){
 if(!signed(actor,world,serverNow))return ret(401,'signin-required');
 if(world.paused)return ret(409,'world-paused');
 if(!key(proposalId)||!okInt(expectedRevision)||!['approve','reject'].includes(action)||!note(reason))return ret(400,'invalid-decision');
 const row=await db.prepare(`INSERT INTO transit_fare_decisions
 (proposal_id,verdict,reviewed_by,reviewed_at,reason,reviewed_at_world_ms)
 SELECT p.id,?7,?1,?3,?8,?9 FROM transit_fare_proposals p JOIN transit_fare_lines l ON l.id=p.line_id
 WHERE p.id=?4 AND p.submitted_by<>?1 AND p.base_revision=?5
 AND p.operator_firm_id=l.operator_firm_id AND ${session} AND ((length(?6)>0 AND ?1=?6) OR ${permit('may_approve')})
 AND (?7='reject' OR (${head}=?5 AND EXISTS(
  SELECT 1 FROM society_entities f WHERE f.kind='firms' AND f.entity_id=l.operator_firm_id
  AND json_extract(f.body,'$.open')=1 AND COALESCE(json_extract(f.body,'$.closed'),0)=0
 )))
 ON CONFLICT(proposal_id) DO NOTHING RETURNING proposal_id,verdict`)
  .bind(actor.uid,actor.sessionHash,serverNow,proposalId,expectedRevision,ownerUid??'',action,reason.trim(),world.worldMs).first();
 return row?ret(200,'decided',{id:row.proposal_id,decision:row.verdict==='approve'?'approved':'rejected'}):ret(409,'stale-or-permission-changed');
}

export async function readFareProposals(db,{actor,ownerUid,world,serverNow}){
 if(!signed(actor,world,serverNow))return ret(401,'signin-required');
 const superuser=actor.uid===ownerUid&&typeof ownerUid==='string'&&ownerUid.length>0;
 const args=[actor.uid,actor.sessionHash,serverNow,ownerUid??'',world.worldMs];
 const visible=`((?1=?4 AND length(?4)>0) OR ${permit('may_propose')} OR ${permit('may_approve')})`;
 const visibleRows=(await db.prepare(`SELECT l.id,l.name,l.mode,${head} AS revision,
 (SELECT fare_coins FROM transit_fare_revisions r WHERE r.line_id=l.id AND r.effective_world_ms<=?5
 ORDER BY r.effective_world_ms DESC,r.revision DESC LIMIT 1) AS fareCoins,
 ${permit('may_propose')} AS proposer,${permit('may_approve')} AS approver
 FROM transit_fare_lines l WHERE l.operator_firm_id IS NOT NULL AND ${session} AND ${visible} ORDER BY l.id`).bind(...args).all()).results;
 if(!visibleRows.length&&!superuser)return ret(403,'proposal-permission-required');
 const list=(await db.prepare(`SELECT p.id,p.line_id,p.fare_coins,p.base_revision,p.effective_world_ms,
 p.submitted_at,p.submitted_by,p.reason,d.verdict,d.reason AS decision_reason,${head} AS current_revision
 FROM transit_fare_proposals p JOIN transit_fare_lines l ON l.id=p.line_id AND l.operator_firm_id=p.operator_firm_id
 LEFT JOIN transit_fare_decisions d ON d.proposal_id=p.id
 WHERE ${session} AND ${visible} ORDER BY p.submitted_at DESC,p.id DESC LIMIT 100`).bind(...args.slice(0,4)).all()).results;
 const grant=new Map(visibleRows.map(x=>[x.id,x]));
 return ret(200,'ok',{worldMs:world.worldMs,lines:visibleRows.map(l=>({id:l.id,name:l.name,mode:l.mode,
  fareCoins:l.fareCoins,revision:l.revision,canPropose:!world.paused&&!!l.proposer,
  canApprove:!world.paused&&(!!l.approver||superuser)})),proposals:list.map(p=>({
   id:p.id,lineId:p.line_id,fareCoins:p.fare_coins,baseRevision:p.base_revision,effectiveWorldMs:p.effective_world_ms,
   submittedAt:p.submitted_at,reason:p.reason,decisionReason:p.decision_reason,
   status:p.verdict==='approve'?'approved':p.verdict==='reject'?'rejected':p.base_revision!==p.current_revision?'stale':'pending',
   canDecide:!world.paused&&!p.verdict&&p.submitted_by!==actor.uid&&
    (superuser||!!grant.get(p.line_id)?.approver)
  }))});
}
