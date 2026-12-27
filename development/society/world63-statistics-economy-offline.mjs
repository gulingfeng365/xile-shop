// For an existing local, read-only SQLite snapshot. The caller owns the
// connection and transaction. This module never opens a file, starts a
// transaction, creates tables or changes D1.
import {buildEconomySQL,appointmentEvidence,headSQL,tablesSQL} from './world63-statistics-economy-sql.mjs';
import {validEconomyScope,matchesEconomyHead,economyReadPlan,projectStatisticsEconomy,missingEconomySchema} from './world63-statistics-economy.mjs';

const fullSQL=buildEconomySQL(true);
const step=32768;
const failed=reason=>({ok:false,reason,writes:0});

// Use the existing (epoch_id,epoch_at,ordinal,revision) event index. A
// person and all their appointment history belong to exactly one shard.
// Query only occupied ranges, even when the first event is at #25,000,000.
const eventShardSQL=`WITH s(epochId,epochAt,worldVersion,worldMs,lo,hi) AS (VALUES(?,?,?,?,?,?))
 SELECT (SELECT count(*) FROM s CROSS JOIN society_pop_events v
 WHERE v.epoch_id=s.epochId AND v.epoch_at=s.epochAt AND v.ordinal BETWEEN s.lo AND s.hi) scanned,
 count(DISTINCT m.ordinal) employed
 FROM s CROSS JOIN society_pop_events e CROSS JOIN society_pop_members m CROSS JOIN society_pop_authority_proofs p
 WHERE e.epoch_id=s.epochId AND e.epoch_at=s.epochAt AND e.ordinal BETWEEN s.lo AND s.hi AND e.event_type='appointment'
 AND ${appointmentEvidence}`;

function readEmploymentShards(sqlite,{epochId,epochAt,worldVersion,worldMs}){
 const meta=sqlite.prepare(`SELECT event_count expected,baseline_population population FROM society_pop_registry_meta
 WHERE epoch_id=? AND epoch_at=?`).get(epochId,epochAt);
 if(meta?.population!==25000000||!Number.isSafeInteger(meta.expected)||meta.expected<0)return null;
 const next=sqlite.prepare(`SELECT (ordinal-1)/${step} shard FROM society_pop_events
 WHERE epoch_id=? AND epoch_at=? AND ordinal>? ORDER BY ordinal LIMIT 1`);
 const read=sqlite.prepare(eventShardSQL);
 let high=0,scanned=0,employed=0;
 while(high<meta.population){
  const first=next.get(epochId,epochAt,high);
  if(!first)break;
  const low=first.shard*step+1;
  if(!Number.isSafeInteger(low)||low<=high||low>meta.population)return null;
  high=Math.min(low+step-1,meta.population);
  const row=read.get(epochId,epochAt,worldVersion,worldMs,low,high);
  if(!Number.isSafeInteger(row?.scanned)||row.scanned<1||!Number.isSafeInteger(row.employed)||row.employed>row.scanned)return null;
  scanned+=row.scanned;
  employed+=row.employed;
 }
 return scanned===meta.expected?{expected:meta.expected,scanned,employed}:null;
}

// The job-choice ledger has no ordinal index. Use one global SQL DISTINCT
// so repeated applications never contribute once per request partition.
// Housing rights and paid wages are also grouped globally in SQLite.
export async function readOfflineStatisticsEconomy(sqlite,scope,sources={}){
 try{
  if(!validEconomyScope(scope)||!sqlite?.isTransaction||sqlite.prepare('PRAGMA query_only').get()?.query_only!==1)
   return failed('离线核验需要已开启只读事务的本地世界快照。');
  const rows={head:sqlite.prepare(headSQL).get()};
  if(!matchesEconomyHead(scope,rows.head))return failed('离线世界时点不匹配。');
  const tables=new Set(sqlite.prepare(tablesSQL).all().map(r=>r.name));
  const plan=economyReadPlan(scope,tables,fullSQL);
  for(const [key,{sql,args}] of Object.entries(plan.queries)){
   if(key==='head')continue;
   try{
    rows[key]=key==='employment'?readEmploymentShards(sqlite,scope):sqlite.prepare(sql).get(...args);
   }catch(e){if(!missingEconomySchema(e))throw e}
  }
  return await projectStatisticsEconomy(scope,sources,plan,rows);
 }catch{return failed('离线经济统计暂时无法核验。')}
}
