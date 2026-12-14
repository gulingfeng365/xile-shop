// Private RPC producer plumbing only. No routes, cron, secrets or billing writes.
// A full reservation is intentionally retained pending external reconciliation.
// User-visible count status continues to be derived from signed D1 evidence.
import {ledger,LIMITS,FRESH_MS} from '../../v40/budget/ops/quota-reservations.mjs';
import {contest,need,hash} from './official-custody-wire.mjs';
import {newOfficialC38MeteredScheduler} from './official-c38-metered-scheduler.mjs';
import {createC38D1Observer} from './official-c38-d1-observer.mjs';
const primary=d=>typeof d?.withSession==='function'?d.withSession('first-primary'):d;
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const uid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const scopes=['profile','roll','partition'];
const worker='xile-private-c38-political-npc',prep='xile-private-c38-preparation';
const charge=Object.freeze({worker_requests:3,worker_cpu_ms:4000,d1_rows_read:1000000,
 d1_rows_written:1000,d1_storage_bytes:524288,do_requests:0,do_gb_seconds:0});
const unrelated=Object.freeze(Object.fromEntries(Object.keys(LIMITS).map(k=>[k,Math.ceil(LIMITS[k]/5)])));
export const C38_BUDGET_POLICY=Object.freeze({charge,unrelated,attemptsPer32Days:4000,
 attemptsPer24Hours:1200,workerCpuLimit:3000,workerSubrequestLimit:256,cronCpuLimit:250});
const paused=status=>Object.freeze({status});
const no=()=>{throw Error('c38-no-meter-override');};
const jobPrefix=(id,phase,part)=>'civic2:'+id+':'+(phase?phase+':':'')+part+':';
const nowSql="(CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER))";

// getVersion is a trusted, narrow, read-only control plane function, fixed
// account. It calls GET /accounts/.../workers/scripts/{script}/versions/{id}.
// Never pass the API token or version settings to the counting or game Worker.
export function createC38PlatformReader(getVersion){
 need(typeof getVersion==='function','version-reader');
 return async function readPlatform({script,id}){
  need([worker,prep,'xile-private-c38-scheduler'].includes(script)&&uid(id),'version-target');
  const res=await getVersion(script,id),v=res?.result;
  need(res?.success===true&&v?.id===id,'version-mismatch');
  const l=v.resources?.script_runtime?.limits;
  need(int(l?.cpu_ms,1,300000)&&int(l?.subrequests,1,10000000),'unknown-limits');
  return Object.freeze({script,id,cpuMs:l.cpu_ms,subrequests:l.subrequests,at:Date.now()});
 };
}
async function pin(env,script,readPlatform){
 const id=env.CF_VERSION_METADATA?.id;
 need(uid(id)&&typeof readPlatform==='function','missing-platform');
 const p=await readPlatform({script,id}),cron=script==='xile-private-c38-scheduler';
 need(p?.script===script&&p.id===id&&int(p.cpuMs,1,cron?250:3000)&&
  int(p.subrequests,1,cron?32:256)&&int(p.at,Date.now()-FRESH_MS,Date.now()),'runtime-limit');
 return id;
}
function ensure(env){
 const dbs=[env.XILE_ELECTION_DB,env.XILE_WORLD_DB,env.XILE_OPS_DB];
 need(!env.XILE_DB&&env.ENVIRONMENT==='production'&&env.XILE_C38_COST_MODE==='held-ceiling-v1'&&
  hash(env.BUILD_DIGEST)&&hash(env.TRUST_ROOT)&&new Set(dbs).size===3&&
  dbs.every(d=>typeof d?.prepare==='function'&&typeof d?.batch==='function'),'ops-isolation');
}
const pending=`SELECT 1 AS pending FROM ops_job j WHERE j.account=?1 AND j.job GLOB 'civic2:*'
 AND j.state='running' AND NOT EXISTS(SELECT 1 FROM xile_c38_ceiling m
 WHERE m.account=j.account AND m.job=j.job) LIMIT 1`;
const guard=`SELECT count(*) AS n FROM sqlite_master WHERE type='trigger'
 AND name IN ('xile_c38_debit_guard','xile_c38_ceiling_no_update','xile_c38_ceiling_no_delete')`;
async function state(db,account){
 const [migration,unfinished]=await Promise.all([db.prepare(guard).first(),
  db.prepare(pending).bind(account).first()]);
 need(migration?.n===3&&!unfinished,'missing-guard-or-unresolved');
}
export async function assertC38SchedulerBudget(env,readPlatform){
 ensure(env);
 await pin(env,'xile-private-c38-scheduler',readPlatform);
 await state(primary(env.XILE_OPS_DB),env.XILE_OPS_ACCOUNT);
}
export async function c38AttemptState(db,account,quota,job){
 const current=await quota.state(job);
 if(current!=='running')return current;
 const x=await primary(db).prepare('SELECT checkpointed FROM xile_c38_ceiling WHERE account=?1 AND job=?2')
  .bind(account,job).first();
 return x?.checkpointed===1?'checkpointed':x?.checkpointed===0?'finished':'running';
}
const remaining=(snapshot,n)=>Object.keys(LIMITS).every(k=>{
 const p=snapshot?.projected?.[k];
 return int(p,0,LIMITS[k])&&p+unrelated[k]+charge[k]*n<LIMITS[k]*0.8;
});
// Readiness forecast only, never authority to run. No operations until the
// account snapshot has been authenticated and all debit guards are installed.
export async function preflightC38Envelope(env,{attempts=4000}={}){
 try{
  ensure(env);need(int(attempts,1,4000),'attempts');
  const db=primary(env.XILE_OPS_DB),account=env.XILE_OPS_ACCOUNT;
  await state(db,account);
  const b=await ledger(db,account).status();
  if(b.freshness!=='fresh'||b.coveredThrough<Date.now()-FRESH_MS+90001||
    b.periodEnd<=Date.now()+90000)return paused('account-usage-unavailable');
  if(!['ok','warn'].includes(b.level)||!remaining(b,attempts))return paused('insufficient-headroom');
  const c=await db.prepare(`SELECT count(*) n FROM ops_job WHERE account=?1 AND born>=${nowSql}-2764800000
    AND job GLOB 'civic2:*' AND state IN ('running','finished')`).bind(account).first();
  if(!int(c?.n,0,4000-attempts))return paused('rolling-capacity');
  return Object.freeze({status:'forecast-only',attempts,coveredThrough:b.coveredThrough,
    upperBound:Object.freeze(Object.fromEntries(Object.keys(charge).map(k=>[k,charge[k]*attempts])))});
 }catch{return paused('budget-unavailable');}
}

// Only invoked once per private invocation. No supplementary "actual" or
// fabricated allowance when D1 query tracking, the account feed or CPU cap fails.
export async function createC38OpsProvider({env,readPlatform,phase,part}={}){
 ensure(env);
 const preparing=scopes.includes(phase);
 need(preparing?int(part,0,499):phase===undefined&&part===undefined,'wrong-phase');
 const version=await pin(env,preparing?prep:worker,readPlatform);
 const account=env.XILE_OPS_ACCOUNT,db=primary(env.XILE_OPS_DB),base=ledger(db,account);
 await state(db,account);
 const meter=createC38D1Observer();
 const wrappedEnv={...env,XILE_WORLD_DB:meter.wrap(env.XILE_WORLD_DB),XILE_ELECTION_DB:meter.wrap(env.XILE_ELECTION_DB)};
 delete wrappedEnv.XILE_OPS_DB;
 const election=primary(wrappedEnv.XILE_ELECTION_DB);
 let allowed,active,summary,approvedRows,approvedPart,started=false;
 async function readNeed(id){
  need(!allowed&&contest(id),'invalid-contest');
  let index=part,population=25000000;
  if(!preparing){
   const row=await election.prepare(`SELECT b.political_population AS n,coalesce(c.next_part,0) AS part
    FROM xile_ref_basis b JOIN xile_new_referendum e ON b.election_id=e.id
    LEFT JOIN xile_npc_v2_count_cursor c ON c.contest_id=e.id
    WHERE e.id=?1 AND e.closed_by_ms IS NOT NULL
    AND e.chunks=CAST((b.political_population+49999)/50000 AS INTEGER) AND
    (c.contest_id IS NULL OR (c.commitment=e.commitment AND c.manifest=b.npc_manifest))`).bind(id).first();
   need(int(row?.n,25000000,100000000)&&int(row.part,0,Math.ceil(row.n/50000)-1),'not-counting');
   index=row.part;population=row.n;
  }
  const prefix=jobPrefix(id,phase,index);
  const [a,b]=await Promise.all([0,1].map(i=>c38AttemptState(db,account,base,prefix+i)));
  if(a==='running'||b==='running'||a==='checkpointed'||b==='checkpointed')return paused('claimed-or-counted');
  const attempt=['finished','released','expired'].includes(a)?1:0;
  if((attempt===0&&b!=='absent')||(attempt===1&&!['absent','held'].includes(b)))return paused('attempts-exhausted');
  allowed=prefix+attempt;approvedRows=Math.min(50000,population-index*50000);approvedPart=index;
  return {status:'ready',scope:preparing?'official-c38-preparation':'official-c38-closed',verified:true,contestId:id,
   population,part:index,phase,attempt,ceiling:charge,reserveForOtherWork:unrelated};
 }
 const quota=Object.freeze({status:base.status,finish:no,
  async reserve(ticket){
   need(!started&&allowed&&ticket.job===allowed&&ticket.kind==='population'&&
    JSON.stringify(ticket.estimate)===JSON.stringify(charge),'unexpected-debit');
   return base.reserve(ticket);
  },
  async claim(job){
   need(!started&&allowed&&job===allowed,'unexpected-claim');
   const c=await base.claim(job);
   if(c.start===true){active=job;started=true;}
   return c;
  },
  async holdAtCeiling(job,token,hold,checkpointed){
   need(active===job&&hold===summary&&summary&&typeof checkpointed==='boolean','unexpected-receipt');
   const r=await db.prepare(`INSERT INTO xile_c38_ceiling(account,job,observed_at,statements,rows_read,rows_written,version,checkpointed)
    SELECT account,job,${nowSql},?4,?5,?6,?7,?8 FROM ops_job
    WHERE account=?1 AND job=?2 AND claim=?3 AND state='running' AND actual IS NULL
    ON CONFLICT(account,job) DO NOTHING RETURNING job`)
    .bind(account,job,token,hold.statements,hold.rows_read,hold.rows_written,version,checkpointed?1:0).first();
   active=null;
   return {held:r?.job===job};
  }
 });
 async function measure(ticket,once){
  need(active&&active===ticket.job&&ticket.expectedRows===approvedRows&&!summary,'unclaimed');
  await once();
  summary=meter.report();
  return {job:ticket.job,hold:summary};
 }
 async function readBudget({part:i,potentialRows,serverMs}){
  need(active===allowed&&active&&i===approvedPart&&potentialRows===approvedRows&&int(serverMs,Date.now()-30000,Date.now()+30000),'missing-debit');
  const utcDay=Math.floor(serverMs/86400000);
  return {enabled:true,units:approvedRows,maxUnits:60000000,utcDay,validUntil:Math.min(serverMs+120000,(utcDay+1)*86400000-1)};
 }
 return Object.freeze({wrappedEnv,quota,measure,readBudget,readNeed});
}

export async function advanceC38Preparation({env,readPlatform,contestId,phase,part,prepare}={}){
 try{
  need(scopes.includes(phase)&&contest(contestId)&&typeof prepare==='function','input');
  const p=await createC38OpsProvider({env,readPlatform,phase,part});
  const run=newOfficialC38MeteredScheduler({phase,quota:p.quota,readNeed:p.readNeed,
   async runMeteredShard(ticket){
    let result;
    const m=await p.measure(ticket,async()=>{
     const service=await prepare(p.wrappedEnv);
     const step=await service.runPart({...ticket,phase});
     need(step?.job===ticket.job&&step.part===part&&step.phase===phase&&
      step.status==='checkpointed'&&hash(step.checkpointRoot),'invalid-preparation-receipt');
     result=step;
    });
    return {...m,result};
   }});
  return await run(contestId);
 }catch{return paused('budget-unavailable');}
}
