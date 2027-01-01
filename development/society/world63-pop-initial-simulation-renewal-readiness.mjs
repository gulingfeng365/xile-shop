// Private aggregate read-only diagnosis for the existing bounded initializer.
// It neither creates a scope nor changes approval/expiry/terminal state. Do not
// mount as a public route; only the existing authorized owner may consume it.
export const initialSimulationRenewalReadinessAuthority=Symbol('initial-population-renewal-readiness');
const N=x=>Number.isSafeInteger(x)&&x>=0;
export const initialSimulationRenewalReadinessSQL=`
WITH single_job AS (
 SELECT j.job_id,j.approved_count,
   json_extract(j.manifest_json,'$.expiresRealMs') expires_real_ms,
   json_extract(j.manifest_json,'$.manifestId') manifest_id,
   json_extract(j.manifest_json,'$.appendTrancheId') tranche_id
 FROM world63_pop_initial_simulation_job_v1 j
 WHERE (SELECT count(*) FROM world63_pop_initial_simulation_job_v1)=1
), partition_counts AS (
 SELECT count(*) partitions,coalesce(sum(p.initialized_count),0) initialized,
  coalesce(sum(p.reserved_count),0) reserved
 FROM world63_pop_initial_simulation_partition_v1 p JOIN single_job j
 ON p.initialization_approval_id=j.job_id
), wave_counts AS (
 SELECT count(*) waves,coalesce(sum(CASE WHEN o.state='durable' THEN 1 ELSE 0 END),0) durable,
  coalesce(sum(CASE WHEN o.state='blocked' THEN 1 ELSE 0 END),0) blocked,
  coalesce(sum(CASE WHEN o.wave_id IS NULL THEN 1 ELSE 0 END),0) unsettled,
  coalesce(sum(CASE WHEN o.state='durable' THEN o.historical_covered ELSE 0 END),0) durable_covered,
  coalesce(sum(CASE WHEN o.state='durable' THEN o.initialized ELSE 0 END),0) durable_initialized,
  coalesce(sum(CASE WHEN o.state='durable' THEN o.reserved_overlay ELSE 0 END),0) durable_reserved
 FROM world63_pop_initial_simulation_wave_v1 w JOIN single_job j ON w.job_id=j.job_id
 LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id
), revocations AS (
 SELECT (SELECT count(*) FROM world63_pop_initial_simulation_revocation_v1 r JOIN single_job j
  ON r.initialization_approval_id=j.job_id)
  +(SELECT count(*) FROM world63_c38_allocation_revocations r JOIN single_job j ON r.manifest_id=j.manifest_id)
  +(SELECT count(*) FROM society_pop_append_tranche_revocations z JOIN single_job j ON z.tranche_id=j.tranche_id
   OR EXISTS(SELECT 1 FROM society_pop_append_tranche_activations a WHERE a.tranche_id=j.tranche_id AND a.approval_id=z.approval_id)) revoked
)
SELECT (SELECT count(*) FROM world63_pop_initial_simulation_job_v1) jobs,
 (SELECT approved_count FROM single_job) approved,
 (SELECT expires_real_ms FROM single_job) expires_real_ms,
 (SELECT count(*) FROM sqlite_master WHERE name IN ('world63_pop_initial_simulation_renewal_v1','world63_pop_initial_simulation_termination_v1')
 OR name GLOB 'world63_pop_init_renewal_*' OR name GLOB 'world63_pop_init_termination_*') journal_objects,
 (SELECT count(*) FROM world63_pop_initial_simulation_partition_v1)-partition_counts.partitions foreign_partitions,
 (SELECT count(*) FROM world63_pop_initial_simulation_wave_v1)-wave_counts.waves foreign_waves,
 partition_counts.*,wave_counts.*,revocations.revoked FROM partition_counts,wave_counts,revocations`;
const fields=['jobs','approved','expires_real_ms','journal_objects','foreign_partitions','foreign_waves','partitions','initialized','reserved','waves','durable','blocked','unsettled','durable_covered','durable_initialized','durable_reserved','revoked'];
const fail=code=>Object.freeze({ok:false,code,readOnly:true,authorizationGranted:false,productionWrites:0});
/** Only aggregate historical receipts, never current active population or occupancy.
 * Journal presence is not validated by count alone; once present, the actual
 * renewal owner must verify the exact schema, signatures and terminal state. */
export function projectInitialSimulationRenewalReadiness(row,now){
 if(!row||!N(now)||Object.keys(row).length!==fields.length||!fields.every(k=>Object.hasOwn(row,k))||
   !N(row.jobs)||!N(row.journal_objects)||!['approved','expires_real_ms'].every(k=>row[k]===null||N(row[k]))||
   !fields.filter(k=>k!=='approved'&&k!=='expires_real_ms').every(k=>N(row[k])))return fail('readiness-unverified');
 if(row.journal_objects!==0)return fail(row.journal_objects===9?'journal-present-use-verified-owner':'journal-incomplete');
 if(row.jobs!==1)return fail(row.jobs===0?'no-existing-initialization-job':'multiple-jobs-require-owner-scope');
 if(!N(row.approved)||row.approved<1||row.approved>600000||!N(row.expires_real_ms)||row.expires_real_ms<1||
  row.foreign_partitions||row.foreign_waves||row.partitions>1322||
  row.durable+row.blocked+row.unsettled!==row.waves||
  row.initialized+row.reserved>row.approved||
  row.durable_initialized+row.durable_reserved!==row.durable_covered||
  row.durable_covered>row.initialized+row.reserved||
  row.durable_initialized>row.initialized||row.durable_reserved>row.reserved)return fail('historical-state-conflict');
 const covered=row.initialized+row.reserved,expired=now>=row.expires_real_ms;
 const stats=Object.freeze({approved:row.approved,partitions:row.partitions,initializedHistorical:row.initialized,
  canonicalOverlayReserved:row.reserved,coveredHistorical:covered,durableHistorical:row.durable_covered,
  waves:row.waves,durableWaves:row.durable,blockedWaves:row.blocked,unsettledWaves:row.unsettled});
 let code;
 if(row.revoked)code='revoked-stop';
 else if(row.blocked||row.unsettled||row.durable_covered!==covered)code='quarantined-no-replay';
 else if(covered===row.approved)code='existing-scope-complete-no-renewal';
 else if(expired)code='incomplete-expired-requires-independent-renewal';
 else code='incomplete-active-scope-use-existing-owner';
 return Object.freeze({ok:true,code,stats,scopeExpired:expired,readOnly:true,authorizationGranted:false,
  countsAreHistoricalNotCurrentActive:true,mayIssueRenewal:false,mayWrite:false,productionWrites:0});
}
/** Call only with the established private capability and a trusted local DB.
 * One SELECT; no bind of caller identifiers and no mutation path. */
export async function readInitialSimulationRenewalReadiness(db,authority,now=Date.now()){
 if(authority!==initialSimulationRenewalReadinessAuthority||typeof db?.prepare!=='function')return fail('readiness-authority-required');
 try{
  const result=await db.prepare(initialSimulationRenewalReadinessSQL).first();
  return projectInitialSimulationRenewalReadiness(result,now);
 }catch{return fail('readiness-unavailable')}
}
