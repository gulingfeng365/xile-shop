// Read-only migration proof and rollback-order plan. Does not execute any SQL.
export const currentModelObjects=Object.freeze([["TABLE","world63_pop_current_activity_epoch_v1"],["TABLE","world63_pop_current_activity_revocation_v1"],["TABLE","world63_pop_current_activity_tick_v1"],["TRIGGER","world63_pop_current_epoch_guard_v1"],["TRIGGER","world63_pop_current_epoch_old_tick_fence_v1"],["TRIGGER","world63_pop_current_activity_tick_guard_v1"],["TRIGGER","world63_pop_current_epoch_no_update_v1"],["TRIGGER","world63_pop_current_epoch_no_delete_v1"],["TRIGGER","world63_pop_current_activity_revoke_no_update_v1"],["TRIGGER","world63_pop_current_activity_revoke_no_delete_v1"],["TRIGGER","world63_pop_current_activity_tick_no_update_v1"],["TRIGGER","world63_pop_current_activity_tick_no_delete_v1"]].map(Object.freeze));
const names=currentModelObjects.map(x=>x[1]);
export const currentModelObjectReadSQL="SELECT type,name,sql FROM sqlite_schema WHERE name IN ("+names.map(n=>"'"+n+"'").join(",")+") ORDER BY name";
export const currentModelOldProtectionReadSQL="SELECT type,name,sql FROM sqlite_schema WHERE name IN ('world63_pop_activity_tick_v1','world63_pop_activity_guard_v1','world63_pop_activity_queue_job_v1','world63_pop_activity_queue_slot_v1','world63_pop_activity_approval_v1','world63_pop_activity_revocation_v1') ORDER BY name";
export const currentModelBeforeAfterCountsSQL="SELECT (SELECT COUNT(*) FROM world63_pop_activity_tick_v1) priorActivityRows,(SELECT COUNT(*) FROM world63_pop_activity_queue_slot_v1 WHERE status='claimed') priorUnresolvedClaims,(SELECT COUNT(*) FROM world63_pop_initial_simulation_partition_v1) originalInitializedPartitions,(SELECT SUM(initialized_count) FROM world63_pop_initial_simulation_partition_v1) originalInitializedPeople,(SELECT COUNT(*) FROM world63_pop_current_activity_epoch_v1) currentBaselineRows,(SELECT COUNT(*) FROM world63_pop_current_activity_tick_v1) currentTickRows,(SELECT COUNT(*) FROM world63_pop_current_activity_revocation_v1) currentRevocations";
export function verifyCurrentModelObjectSet(rows){
 if(!Array.isArray(rows)||rows.length!==12||rows.some(r=>!r.sql||!currentModelObjects.some(([type,name])=>r.type===type.toLowerCase()&&r.name===name)))throw Error('current model DDL objects not exact 3 tables + 9 triggers');
 return true;
}
// This is ONLY a rollback plan for a separately authorized empty migration.
// Never execute after a baseline/tick/revocation exists. Do not delete history.
export function emptyMigrationRollbackPlan(counts,{separatelyAuthorized=false}={}){
 if(separatelyAuthorized!==true||counts?.currentBaselineRows!==0||counts?.currentTickRows!==0||counts?.currentRevocations!==0)throw Error('nonempty/unauthorized migration: disable host and preserve all current/old records');
 return [...currentModelObjects.filter(([t])=>t==='TRIGGER').map(([t,n])=>'DROP TRIGGER '+n),...['world63_pop_current_activity_tick_v1','world63_pop_current_activity_revocation_v1','world63_pop_current_activity_epoch_v1'].map(n=>'DROP TABLE '+n)];
}
