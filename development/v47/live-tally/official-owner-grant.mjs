// Trusted binding only. This reader does NOT certify a row. Pass directly to
// createOfficialOwnerCustodyV2; no raw row or approval goes to a browser.
import {contest,need,validName} from './official-custody-wire.mjs';
const sql=`SELECT g.*,r.plan_digest,r.owner_confirmation
 FROM xile_ref_owner_custody g LEFT JOIN xile_ref_owner_plan r ON r.election_id=g.election_id
 WHERE g.election_id=? AND g.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target='trust-root' AND digest=g.trust_root)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired WHERE target='approval-epoch' AND digest=g.approval_epoch)`;
export function createPrimaryOwnerGrantReaderV2(env){
 const db=env?.XILE_ELECTION_DB,ownerUid=env?.XILE_OWNER_UID;
 need(typeof db?.prepare==='function'&&validName(ownerUid),'missing-owner-authority');
 return async id=>{
  need(contest(id)&&ownerUid===env.XILE_OWNER_UID,'binding');
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const x=await primary.prepare(sql).bind(id).first();
  if(x?.election_id!==id)return null;
  return {id,ownerUid,approvalMode:'single-owner-v1',scope:'nationwide-referendum-only',kind:'referendum',
   environment:'production',preview:false,trustRoot:x.trust_root,approvalEpoch:x.approval_epoch,
   registry:x.registry,commitment:x.commitment,active:true,revoked:false,expiresAtUtcMs:x.expires_utc_ms,
   buildDigest:x.build_digest,npcAuthorityDigest:x.npc_authority_digest,approvedAt:x.approved_at,
   ownerSignature:x.owner_signature,...(x.plan_digest===null?{status:'preflight'}:{
    status:'enabled',planDigest:x.plan_digest,ownerConfirmation:x.owner_confirmation})};
 };
}
