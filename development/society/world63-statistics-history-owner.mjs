// Internal Worker entry only. There is deliberately no fetch handler.
// This writer requires a dedicated archive, never writes to XILE_DB and
// accepts neither population observations nor timestamps over HTTP.
import {historySource,projectObservation} from './world63-statistics-history.mjs';
import {readStatisticsBatch,maxBatches} from './world63-statistics-batches.mjs';
import {createStatisticsCounter} from './world63-statistics-counter.mjs';
import {admittedWorldClock} from './world-clock-contract.mjs';

const upsert=`INSERT INTO world63_statistics_history_v1
 (origin_ms,population,grain,bucket,world_ms,version,started,observation) VALUES(?,?,?,?,?,?,?,?)
 ON CONFLICT(origin_ms,population,grain,bucket) DO UPDATE SET
 world_ms=excluded.world_ms,version=excluded.version,started=excluded.started,observation=excluded.observation
 WHERE excluded.world_ms>=world_ms AND excluded.version>=version
 AND (excluded.world_ms>world_ms OR excluded.version>version OR
   (excluded.started>started AND excluded.observation<>observation))`;

export async function captureStatistics(env,population='scheduled'){
  const archive=historySource(env);
  if(!archive || !env.XILE_DB || !['scheduled','index'].includes(population))throw Error('unconfigured statistics archive');
  const start=Date.now();
  const response=await env.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
  if(!response.ok)throw Error('archive clock unavailable');
  const clock=admittedWorldClock(await response.json(),{dual:env.WORLD63_DUAL_PHASE==='cutover-v1'});
  const selection={area:'YD',population,period:'day',section:'population'};
  const accept=createStatisticsCounter(selection);
  let match,report;
  for(let i=1;i<=maxBatches;i++){
    const item=await readStatisticsBatch(env.XILE_DB,{...selection,batch:String(i)},{clock,match});
    if(!item.ok)throw Error('archive stopped: '+item.code);
    match=item.tag;
    report=accept(item.body,match);
    if(report)break;
  }
  if(!report?.asOf.local || report.cohort.issues.length)throw Error('unverified archive scope');
  const {asOf:t,cohort:c,events:e}=report;
  const point=projectObservation({...e,stamp:t.local,version:t.version,worldMs:t.worldMs,
    initialized:c.initializationCovered,active:c.active});
  const statements=['day','month','year'].map((level,i)=>archive.prepare(upsert).bind(
    t.worldMs-t.elapsedMs,population,level,t.local.slice(0,[10,7,4][i]),t.worldMs,t.version,start,JSON.stringify(point)));
  const result=await archive.batch(statements);
  if(result.length!==3||result.some(x=>!x.success))throw Error('archive write failed');
  return {population,version:t.version,worldMs:t.worldMs,changed:result.reduce((n,x)=>n+x.meta.changes,0)};
}

export default {
  async scheduled(_event,env){
    return captureStatistics(env,env.WORLD63_STATISTICS_POPULATION??'scheduled');
  }
};
