// Private backend library. Never expose this binding or caller-supplied priorities to browsers.
// Quota vector mirrors work/cloudflare-paid-budget@e172493; tested for drift. It is
// an internal contingency envelope, not confirmation of an account's subscription.
export const LIMITS = Object.freeze({
 worker_requests:10_000_000, worker_cpu_ms:30_000_000,
 d1_rows_read:25_000_000_000,d1_rows_written:50_000_000,d1_storage_bytes:5_000_000_000,
 do_requests:1_000_000,do_gb_seconds:400_000
});
const keys=Object.keys(LIMITS), own=(a,k)=>Object.prototype.hasOwnProperty.call(a,k);
export const FRESH_MS=300_000;
export const SCHEMA=[
 "CREATE TABLE IF NOT EXISTS ops_snapshot (account TEXT PRIMARY KEY, since INTEGER NOT NULL, until INTEGER NOT NULL, sampled INTEGER NOT NULL, through INTEGER NOT NULL, floor TEXT, totals TEXT CHECK(totals IS NULL OR json_valid(totals))) WITHOUT ROWID",
 `CREATE TABLE IF NOT EXISTS ops_job (
 account TEXT NOT NULL, job TEXT NOT NULL, kind TEXT NOT NULL, estimate TEXT NOT NULL CHECK(json_valid(estimate)),
 born INTEGER NOT NULL, expires INTEGER NOT NULL, state TEXT NOT NULL CHECK(state IN ('held','running','finished','released')),
 claim TEXT, ended INTEGER, actual TEXT CHECK(actual IS NULL OR json_valid(actual)), PRIMARY KEY(account,job)
 ) WITHOUT ROWID`,
 "CREATE INDEX IF NOT EXISTS ops_active ON ops_job(account,state,expires)",
 "CREATE INDEX IF NOT EXISTS ops_recent ON ops_job(account,state,ended)"
];
// Only attempt in an empty, isolated ops binding; no business database.
export async function install(db){return db.batch(SCHEMA.map(s=>db.prepare(s)))}
const background=new Set(['population','analytics','experiment','background']);
const essential=new Set(['player','assets','critical','recovery']);
export function priority(kind){
 if(essential.has(kind))return 'preserve'; // keep normal business auth, limits and idempotency
 if(background.has(kind))return 'reserve';
 throw Error('Unknown workload class');
}
const name=s=>{if(typeof s!=='string'||!/^[A-Za-z0-9:./_-]{1,128}$/.test(s))throw Error('Invalid job or account');return s};
function vector(x){
 if(!x||Object.getPrototypeOf(x)!==Object.prototype||Object.keys(x).some(k=>!own(LIMITS,k)))throw Error('Unknown metric or invalid object');
 const r={};
 for(const key of keys){
  const value=own(x,key)?x[key]:NaN;
  if(!Number.isFinite(value)||value<0||value>Number.MAX_SAFE_INTEGER)throw Error('Missing or invalid metric: '+key);
  r[key]=Math.ceil(value); // conservative for fractional meter units
 }
 return JSON.stringify(r);
}
const time="(CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER))";
const totals=`WITH tick(t) AS (VALUES (${time})),
 snap AS (SELECT t,s.* FROM tick LEFT JOIN ops_snapshot s ON account=?1),
 costs AS (
 SELECT estimate AS v FROM ops_job INDEXED BY ops_active WHERE account=?1 AND state='held' AND expires>(SELECT t FROM tick)
 UNION ALL SELECT estimate FROM ops_job INDEXED BY ops_active WHERE account=?1 AND state='running'
 UNION ALL SELECT actual FROM ops_job INDEXED BY ops_recent WHERE account=?1 AND state='finished' AND ended>=(SELECT through FROM snap)
 ),
 charged AS (SELECT ${keys.map(k=>"COALESCE(sum(CAST(json_extract(v,'$."+k+"') AS REAL)),0) AS "+k).join(',')} FROM costs),
 q AS (SELECT t,since,until,sampled,through,
 CASE WHEN totals IS NULL THEN 'unknown' WHEN t<since OR t>=until THEN 'period'
 WHEN through<=t-${FRESH_MS} OR through>t OR sampled>t THEN 'stale' ELSE 'fresh' END AS quality,
 ${keys.map(k=>"json_extract(totals,'$."+k+"')+"+k+"+json_extract(?2,'$."+k+"') AS "+k).join(',')}
 FROM snap,charged),
 gate AS MATERIALIZED (SELECT *, CASE WHEN quality!='fresh' THEN 'unknown'
 ${[[90,'pause'],[80,'limit'],[70,'warn']].map(([p,label])=>"WHEN "+keys.map(k=>k+">="+(LIMITS[k]*p/100)).join(' OR ')+" THEN '"+label+"'").join('\n')}
 ELSE 'ok' END AS level FROM q)`;
const zero=vector(Object.fromEntries(keys.map(k=>[k,0])));
function readable(row){
 return {at:row.t,freshness:row.quality,level:row.level,
  projected:row.level==='unknown'?null:Object.fromEntries(keys.map(k=>[k,row[k]])),
  observedAt:row.sampled,coveredThrough:row.through,periodEnd:row.until};
}
async function verify(key,raw,hex){
 if(!(key instanceof Uint8Array)||key.byteLength<32||typeof raw!=='string'||raw.length>8192||typeof hex!=='string'||!/^[a-fA-F0-9]{64}$/.test(hex))return false;
 const mac=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['verify']);
 return crypto.subtle.verify('HMAC',mac,Uint8Array.from(hex.match(/../g),h=>parseInt(h,16)),new TextEncoder().encode(raw));
}
export function ledger(db,account,secret){
 name(account);
 const q=(sql,...params)=>db.prepare(sql).bind(...params);
 const current=(job)=>q("SELECT state,kind,estimate,expires,actual,CASE WHEN state='held' AND expires<="+time+" THEN 1 ELSE 0 END expired FROM ops_job WHERE account=?1 AND job=?2",account,name(job));
 const state=row=>row?.expired?'expired':row?.state??'absent';
 const inspect=async (next=zero)=>readable(await q(totals+' SELECT * FROM gate',account,next).first());
 async function ingest(raw,mac){
  if(!await verify(secret,raw,mac))throw Error('Unverified snapshot');
  const {account:owner,since,until,sampled,through,usage,profile,scope}=JSON.parse(raw);
  if(account!==owner||![since,until,sampled,through].every(Number.isSafeInteger)||since>through||through>sampled||sampled>=until||since<0||until-since>32*86400000)throw Error('Invalid snapshot scope');
  let metrics;
  try{
   // The private signer must check the plan and meter semantics. Sampled analytics are not billing data.
   if(scope!=='account-billing'||vector(profile)!==vector(LIMITS))throw Error('Unverified billing scope or plan');
   metrics=vector(usage);
  }catch{metrics=null} // signed telemetry gap invalidates previous valid values
  const nonRegression=keys.filter(k=>k!=='d1_storage_bytes').map(k=>"json_extract(excluded.totals,'$."+k+"')>=json_extract(ops_snapshot.floor,'$."+k+"')").join(' AND ');
  const compatible="excluded.since>=ops_snapshot.until OR ops_snapshot.floor IS NULL OR ("+nonRegression+")";
  const row=await q(`INSERT INTO ops_snapshot (account,since,until,sampled,through,floor,totals)
    SELECT ?1,?2,?3,?4,?5,?6,?6 WHERE ?4<=${time} AND ${time}>=?2 AND ${time}<?3
    ON CONFLICT(account) DO UPDATE SET since=excluded.since,until=excluded.until,sampled=excluded.sampled,
       through=excluded.through,
       floor=CASE WHEN ${compatible} THEN excluded.floor ELSE ops_snapshot.floor END,
       totals=CASE WHEN ${compatible} THEN excluded.totals ELSE NULL END
    WHERE excluded.sampled>ops_snapshot.sampled AND excluded.through>=ops_snapshot.through
      AND (excluded.since>=ops_snapshot.until OR (excluded.since=ops_snapshot.since AND excluded.until=ops_snapshot.until))
    RETURNING sampled`,account,since,until,sampled,through,metrics).first();
  return {updated:!!row,...await inspect()};
 }
 async function reserve({job,kind,estimate,ttlMs=60000}){
  if(priority(kind)==='preserve')return {state:'preserve',reserved:false,authorization:false};
  name(job);
  if(!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>FRESH_MS)throw Error('Invalid TTL');
  const v=vector(estimate);
  if(v===zero)throw Error('Empty estimate');
  // Snapshot validity, projected usage, competing leases and conditional unique insert
  // are evaluated in one writer statement. Only claim() grants permission to start.
  const [insert,found,reading]=await db.batch([
   q(totals+` INSERT INTO ops_job(account,job,kind,estimate,born,expires,state)
   SELECT ?1,?3,?4,?2,t,min(t+?5,until),'held' FROM gate WHERE level IN ('ok','warn')
   ON CONFLICT(account,job) DO NOTHING RETURNING expires`,account,v,job,kind,ttlMs),
   current(job),
   q(totals+' SELECT * FROM gate',account,zero)
  ]);
  const row=found.results[0];
  if(row&&(row.estimate!==v||row.kind!==kind))throw Error('Idempotency conflict');
  const replay=!!row&&!insert.results.length;
  const budget=row?readable(reading.results[0]):await inspect(v); // informational only; not authority to run
  return {state:row?state(row):'denied',reserved:state(row)==='held',replay,expires:row?.expires??null,budget};
 }
 async function claim(job){
  const token=crypto.randomUUID();
  const r=await q(totals+` UPDATE ops_job SET state='running',claim=?4
   WHERE account=?1 AND job=?3 AND state='held' AND expires>(SELECT t FROM gate)
   AND (SELECT level FROM gate) IN ('ok','warn','limit') RETURNING job`,account,zero,name(job),token).first();
  return r?{start:true,token}:{start:false};
 }
 async function release(job){
  const r=await q("UPDATE ops_job SET state='released',ended="+time+" WHERE account=?1 AND job=?2 AND state='held' AND expires>"+time+" RETURNING job",account,name(job)).first();
  return {released:!!r,state:state(await current(job).first())};
 }
 async function finish(job,token,actual){
  const value=vector(actual);
  const r=await q(`UPDATE ops_job SET state='finished',ended=${time},actual=?4
   WHERE account=?1 AND job=?2 AND state='running' AND claim=?3 RETURNING estimate`,account,name(job),name(token),value).first();
  const existing=r||await q("SELECT estimate FROM ops_job WHERE account=?1 AND job=?2 AND state='finished' AND claim=?3 AND actual=?4",account,job,token,value).first();
  if(!existing)throw Error('Invalid claim or inconsistent settlement');
  const predicted=JSON.parse(existing.estimate),settled=JSON.parse(value);
  return {replay:!r,exceeded:keys.filter(k=>settled[k]>predicted[k]),budget:await inspect()};
 }
 return {ingest,reserve,claim,release,finish,status:()=>inspect(),state:async job=>state(await current(job).first())};
}
