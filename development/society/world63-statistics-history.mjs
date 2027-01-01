// Public projection of an independent statistics archive. No client-supplied
// epoch, bucket, SQL identifier or aggregate is accepted by the HTTP reader.
const periods={day:90,month:36,year:20};
const keys=['covered','housed','onDuty','commuted','travelled','commuting','moving','active','initialized'];
const nat=n=>Number.isSafeInteger(n)&&n>=0&&n<=25000000;
export function projectObservation(row){
  const {stamp,version,worldMs}=row;
  if(!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(stamp) ||
     !Number.isSafeInteger(version)||version<1 || !Number.isSafeInteger(worldMs)||worldMs<0)
    throw Error('invalid observation clock');
  const out={stamp,version,worldMs};
  for(const key of keys){
    const v=row[key];
    if(v!==null&&!nat(v))throw Error('invalid observation count');
    out[key]=v;
  }
  if(!nat(out.covered)||out.covered===0 || keys.slice(1,7).some(k=>out[k]>out.covered) ||
     (out.commuted!==null && (!nat(out.travelled)||out.commuted>out.travelled)) ||
     (out.moving!==null && (!nat(out.travelled)||out.moving>out.travelled)) ||
     (out.commuting!==null && (!nat(out.commuted)||!nat(out.moving)||out.commuting>out.commuted||out.commuting>out.moving)))
    throw Error('observation mismatch');
  return out;
}

export function historySource(env){
  return env.WORLD63_STATISTICS_ARCHIVE==='enabled-v1' && env.XILE_STATISTICS_DB &&
    env.XILE_STATISTICS_DB!==env.XILE_DB ? env.XILE_STATISTICS_DB : null;
}

export async function readStatisticsHistory(db,stamp,population){
  const {worldMs,elapsedMs,version}=stamp;
  const reads=Object.entries(periods).map(([level,n])=>db.prepare(
    'SELECT bucket,observation FROM world63_statistics_history_v1 WHERE origin_ms=? AND population=? AND grain=? AND world_ms<=? AND version<=? ORDER BY bucket DESC LIMIT ?'
  ).bind(worldMs-elapsedMs,population,level,worldMs,version,n));
  const rows=await db.batch(reads);
  if(rows.length!==3)throw Error('incomplete archive');
  const history={};
  for(const [i,result] of rows.entries()){
    if(!result.success)throw Error('archive unavailable');
    const level=Object.keys(periods)[i];
    history[level]=result.results.map(({bucket,observation})=>{
      const point=projectObservation(JSON.parse(observation));
      if(point.stamp.slice(0,[10,7,4][i])!==bucket || point.worldMs>worldMs ||
        point.worldMs<worldMs-elapsedMs || point.version>version)throw Error('archive boundary');
      return point;
    }).reverse();
  }
  return history;
}

export async function withStatisticsHistory(env,report) {
  const db=historySource(env);
  if(!db || report.section!=='population' || report.area!=='YD')return report;
  try{return {...report,history:await readStatisticsHistory(db,report.asOf,report.population)}}
  catch{return {...report,history:null}}
}
