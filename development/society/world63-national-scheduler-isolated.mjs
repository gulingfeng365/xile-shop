// Node-only isolated queue runner. No path, existing DB or Worker binding accepted.
import {DatabaseSync} from 'node:sqlite';
import {createNationalScheduler,nationalSchedulerAuthority,createNationalActivityRunner,nationalActivityAuthority} from './world63-national-scheduler.mjs';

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
 const runner=createNationalActivityRunner(env,scheduler,options,nationalActivityAuthority);
 const advance=(wave,permission)=>permission===isolatedSchedulerAuthority&&runner?
  runner.advance(wave):no('isolated-scheduler-disabled-or-busy');
 return Object.freeze({sql,env,scheduler,advance,close:()=>sql.close()});
}
