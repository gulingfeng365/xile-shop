// Production D1 read-only adapter; raw rows are never authority. Use only as
// readCurrentGrant for createOfficialCustodyV2(), which rechecks both independent
// signatures, pinned identities, expected build, D1 and live possession.
import {roles,contest,need} from './official-custody-wire.mjs';
const sql=`SELECT g.*,r.build_digest,r.plan_digest,r.npc_authority_digest,r.auditor_confirmation,r.custodian_confirmation
 FROM xile_ref_custody_grant g LEFT JOIN xile_ref_custody_release r ON r.election_id=g.election_id
 WHERE g.election_id=? AND g.expires_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND NOT EXISTS (SELECT 1 FROM xile_ref_custody_retired WHERE target='trust-root' AND digest=g.trust_root)
 AND NOT EXISTS (SELECT 1 FROM xile_ref_custody_retired WHERE target='approval-epoch' AND digest=g.approval_epoch)`;
export function createPrimaryCustodyGrantReaderV2(db){
 need(typeof db?.prepare==='function','missing-db');
 return async id=>{
  need(contest(id),'id');
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const x=await primary.prepare(sql).bind(id).first();
  if(x?.election_id!==id)return null;
  return {
   id,environment:'production',preview:false,trustRoot:x.trust_root,approvalEpoch:x.approval_epoch,
   commitment:x.commitment,active:true,revoked:false,expiresAtUtcMs:x.expires_utc_ms,
   approvals:roles.map((role,i)=>({role,approvedAt:i?x.custodian_at:x.auditor_at,signature:i?x.custodian_proof:x.auditor_proof})),
   ...(x.build_digest===null?{status:'preflight'}:{
    status:'enabled',buildDigest:x.build_digest,planDigest:x.plan_digest,npcAuthorityDigest:x.npc_authority_digest,
    confirmations:roles.map((role,i)=>({role,signature:i?x.custodian_confirmation:x.auditor_confirmation}))})
  };
 };
}
