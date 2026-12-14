import {contest,epoch,hash,hex,need} from './official-custody-wire.mjs';
import {createC38D1Observer} from './official-c38-d1-observer.mjs';
const F=Object.freeze, out=status=>F({status});
const main=db=>typeof db?.withSession==='function'?db.withSession('first-primary'):db;
const nat=(x,m,M)=>Number.isSafeInteger(x)&&x>=m&&x<=M;
export const C38_LOCAL_CEILING='local-ceiling-v1';
const cron='* * * * *';
const tables="SELECT count(*) AS n FROM sqlite_master WHERE (type='table' AND name='xile_c38_local_attempt') OR (type='trigger' AND name IN ('xile_c38_local_claim_guard','xile_c38_local_close_guard','xile_c38_local_no_delete'))";
const now="CAST(unixepoch('subsec')*1000 AS INTEGER)";
const versionId=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export function localC38Runtime(env){
 return env?.ENVIRONMENT==='production'&&env.XILE_C38_COST_MODE===C38_LOCAL_CEILING&&
  hash(env.BUILD_DIGEST)&&hash(env.TRUST_ROOT)&&!env.XILE_DB&&!env.XILE_OPS_DB&&
  env.XILE_ELECTION_DB!==env.XILE_WORLD_DB&&
  [env.XILE_ELECTION_DB,env.XILE_WORLD_DB].every(x=>typeof x?.prepare==='function'&&typeof x.batch==='function')&&
  versionId(env.CF_VERSION_METADATA?.id);
}
export async function localC38ScheduleReady(env,scheduledTime,expression){
 need(localC38Runtime(env)&&expression===cron&&epoch(scheduledTime)&&scheduledTime%60000===0&&
  scheduledTime<=Date.now()&&Date.now()-scheduledTime<120000,'bounded-scheduler');
 const x=await main(env.XILE_ELECTION_DB).prepare(tables).first();
 need(x?.n===4,'missing-closed-count-envelope');
}
export async function createLocalClosedC38Lane(env){
 need(localC38Runtime(env)&&env.SCOPE==='political-npc','local-count-environment');
 const db=main(env.XILE_ELECTION_DB);
 need((await db.prepare(tables).first())?.n===4,'missing-closed-count-envelope');
 const observer=createC38D1Observer();
 const boundedEnv={...env,XILE_ELECTION_DB:observer.wrap(env.XILE_ELECTION_DB),XILE_WORLD_DB:observer.wrap(env.XILE_WORLD_DB)};
 let bound=null,called=false;
 async function execute({id,part,rows,run}){
  need(!called&&contest(id)&&nat(part,0,1999)&&nat(rows,1,50000)&&typeof run==='function','one-bounded-shard');
  called=true;
  const token=hex(crypto.getRandomValues(new Uint8Array(16)));
  const a=await db.prepare(`INSERT INTO xile_c38_local_attempt
   (election_id,part,attempt,expected_rows,claim,worker_version,started_at)
   SELECT ?1,?2,count(*),?3,?4,?5,${now} FROM xile_c38_local_attempt
    WHERE election_id=?1 AND part=?2 HAVING count(*)<2 AND 86400000-(${now}%86400000)>120000
   ON CONFLICT DO NOTHING RETURNING claim,started_at`).bind(id,part,rows,token,env.CF_VERSION_METADATA.id).first();
  if(a?.claim!==token||!epoch(a.started_at))return out('reservation-deferred');
  bound=F({part,rows,serverMs:a.started_at});
  try{
   const result=await run();
   const observed=observer.report();
   const completed=result?.status==='checkpointed'&&result.part===part;
   const retryable=!completed&&['retry-pending','deferred','lease-lost','checkpoint-unconfirmed','budget-unavailable'].includes(result?.status);
   const final=completed?'checkpointed':retryable?'retryable':'stopped';
   const done=await db.prepare(`UPDATE xile_c38_local_attempt SET ended_at=${now},
    outcome=?2,statements=?3,rows_read=?4,rows_written=?5
    WHERE claim=?1 AND ended_at IS NULL RETURNING claim`)
    .bind(token,final,observed.statements,observed.rows_read,observed.rows_written).first();
   if(done?.claim!==token)return out('metering-reconciliation');
   return out(completed?'npc-recorded-bounded':retryable?'deferred':'count-stopped');
  }catch{return out('metering-reconciliation');}
  finally{bound=null;}
 }
 async function readBudget({part,potentialRows,serverMs}){
  need(bound?.part===part&&bound.rows===potentialRows&&epoch(serverMs)&&
   Math.abs(serverMs-bound.serverMs)<=30000,'no-held-local-budget');
  const utcDay=Math.floor(serverMs/86400000);
  return F({enabled:true,units:potentialRows,maxUnits:60000000,utcDay,
   validUntil:Math.min(serverMs+120000,(utcDay+1)*86400000-1)});
 }
 return F({env:boundedEnv,execute,readBudget});
}
