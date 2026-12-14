// Primary read only; signature authority is checked by createV3C38ReleaseProvider.
const exact=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const sql=`SELECT x.election_id id,x.owner_key_id ownerKeyId,x.owner_release_digest ownerReleaseDigest,
 x.role_scope_digest roleScopeDigest,x.issue_policy_digest issuePolicyDigest,x.approved_at_utc_ms approvedAtUtcMs,
 x.expires_at_utc_ms expiresAtUtcMs,x.signature
 FROM xile_ref_station_v3_owner_extension x JOIN xile_ref_owner_plan o ON o.election_id=x.election_id AND o.plan_digest=x.plan_digest
 WHERE x.election_id=? AND x.expires_at_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id=x.election_id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=x.election_id)`;
export function createPrimaryV3OwnerExtensionReader(db){
 if(typeof db?.prepare!=='function')throw Error('v3-owner-extension:private-primary');
 return async function readOwnerV3Extension(id){
  if(arguments.length!==1||typeof id!=='string'||!exact.test(id))throw Error('v3-owner-extension:one-exact-contest');
  const p=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const r=await p.prepare(sql).bind(id).first();
  return r?.id===id?Object.freeze({...r,format:'xile-station-v3-owner-extension/1'}):null;
 };
}
