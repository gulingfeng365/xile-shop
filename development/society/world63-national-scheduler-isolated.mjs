// Node-only isolated queue runner. No path, existing DB or Worker binding accepted.
import {DatabaseSync} from 'node:sqlite';
import {readClock} from './worker.mjs';
import {createNationalScheduler,nationalSchedulerAuthority,readSchedulerClock} from './world63-national-scheduler.mjs';

export const isolatedSchedulerAuthority=Symbol('in-memory incremental scheduler rehearsal');
const no=code=>({ok:false,code,dispatchAllowed:false});
function memoryD1(sql){
 const prepared=(query,args=[])=>{
  const stmt=sql.prepare(query);
  const all=()=>({success:true,results:stmt.all(...args)});
  const run=()=>({success:true,meta:{changes:stmt.run(...args).changes}});
  return Object.freeze({bind:(...values)=>prepared(query,values),first:()=>stmt.get(...args)??null,all,run,
   execute:()=>stmt.columns().length?all():run()});
 };
 return Object.freeze({prepare:prepared,batch(items){
  sql.exec('BEGIN IMMEDIATE');
  try{const rows=items.map(x=>x.execute());sql.exec('COMMIT');return rows}
  catch(e){sql.exec('ROLLBACK');throw e}
 }});
}
export function createIsolatedNationalScheduler(modules,options,authority){
 if(authority!==isolatedSchedulerAuthority||options?.enabled!==true||typeof options.readFixtureClock!=='function'||
  typeof options.readApprovedDistrict!=='function'||!modules?.queue||!modules?.directory)return null;
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON');
 const env=Object.freeze({XILE_DB:memoryD1(sql),SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:async()=>Response.json(await options.readFixtureClock())}});
 const scheduler=createNationalScheduler(env,modules,options,nationalSchedulerAuthority);
 const {queue}=modules;
 let locked=false;
 async function advance(input,permission){
  if(permission!==isolatedSchedulerAuthority||locked||options.enabled!==true)return no('isolated-scheduler-disabled-or-busy');
  locked=true;
  try{
   const wave=structuredClone(input);
   // A retry first checks durable receipts. An unresolved claim blocks
   // prepareWave and the original queue; it is never released here.
   const replay=await scheduler.readCommitted(wave);
   if(replay.ok)return {...replay,replayed:true};
   const grant=await options.readApprovedDistrict(wave);
   const scope=await queue.parseIncrementalActivityScope(grant?.rawScope,options.now?.()??Date.now());
   if(!scope||scope.scopeDigest!==wave.scopeDigest||scope.jobId!==wave.jobId||scope.originDistrict!==wave.originDistrict)
    return no('unapproved-wave');
   const ready=await scheduler.prepareWave(wave);
   if(!ready.ok||JSON.stringify(ready.wave)!==JSON.stringify(wave))return no('stale-or-unconfirmed-wave');
   const controller=queue.createIncrementalActivityQueue({deploymentApproval:grant.deploymentApproval,
    readApprovedInitializationJob:options.readApprovedInitializationJob,readInitializedPartition:options.readInitializedPartition,
    readClock,readProcessedClock:readSchedulerClock,now:options.now});
   const r=await controller.runDue({...env,WORLD63_POP_ACTIVITY_INCREMENTAL_SCOPE:grant.rawScope},queue.formalIncrementalActivityQueueAuthority);
   if(!r?.ok||r.confirmedDurableTicks!==wave.slots.length||r.claimed!==wave.slots.length)
    return {...no('queue-advance-unconfirmed'),reason:r?.code};
   const review=await scheduler.readCommitted(wave);
   // Durable ticks do not imply a successful work review.
   const {writes,...result}=review;
   return {...result,replayed:false,confirmedDurableTicks:r.confirmedDurableTicks,confirmedNewTicks:r.confirmedNewTicks};
  }catch{return no('queue-advance-unconfirmed')}
  finally{locked=false}
 }
 return Object.freeze({sql,env,scheduler,advance,close:()=>sql.close()});
}
