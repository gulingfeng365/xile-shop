// Private scheduler preflight; no I/O, keys, billing API, or vote/lease mutations.
// Only the scheduler may supply ledger.status() and metered upper bounds.
// A positive decision is NOT authorization: reserve(ticket) then claim(ticket.job)
// atomically via the existing ops ledger before running exactly one shard attempt.
// Keep the tally's daily-unit gate too. Never release a started job on timeout.
import {LIMITS,FRESH_MS} from '../../v40/budget/ops/quota-reservations.mjs';

const keys=Object.keys(LIMITS), size=50_000;
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const vector=x=>x && Object.getPrototypeOf(x)===Object.prototype &&
  Object.keys(x).length===keys.length && keys.every(k=>Object.hasOwn(x,k)&&int(x[k]));
const stop=reason=>Object.freeze({admit:false,reason});

// attempt is zero-based and must come from the durable retry ledger, not the client.
// ceiling includes one bounded attempt's full reads/writes, indexes, checkpoints,
// orchestration and meter overhead. Keep forecast headroom for other applications
// and final certification in reserveForOtherWork (not already present in status).
export function planNpcQuota(input={}) {
  const {status,now,contestId,population,part,attempt,ceiling,reserveForOtherWork,
    leaseMs=90_000}=input??{};
  if(!int(now,1)||!int(leaseMs,1_000,FRESH_MS)||typeof contestId!=='string'||
    !/^[A-Za-z0-9_-]{1,64}$/.test(contestId)||!int(population,25_000_000,100_000_000))
    return stop('invalid-context');
  const phase=input.phase;
  if(phase!==undefined&&!['profile','roll','partition'].includes(phase))return stop('invalid-phase');
  const count=Math.ceil(population/size);
  if(!int(part,0,count-1)||!int(attempt,0,1))return stop('invalid-attempt');
  if(status?.freshness!=='fresh'||!vector(status.projected)||!int(status.at,1,now)||
    !int(status.observedAt,1,status.at)||!int(status.coveredThrough,1,status.observedAt)||
    !int(status.periodEnd,now+1))return stop('unknown-usage');
  // Hold enough time both to claim and to finish, without crossing the billing boundary.
  const end=Math.min(status.periodEnd,status.coveredThrough+FRESH_MS);
  const ttlMs=Math.min(30_000,end-now-leaseMs-1);
  if(ttlMs<1)return stop('refresh-required');
  if(!vector(ceiling)||!vector(reserveForOtherWork)||!ceiling.worker_requests||
    !ceiling.worker_cpu_ms||!ceiling.d1_rows_read||!ceiling.d1_rows_written)
    return stop('unknown-cost');
  if(!['ok','warn'].includes(status.level))return stop('ledger-blocked');
  const maxAttempts=(count-part)*2-attempt;
  const projected={},warning=[],limited=[],paused=[];
  for(const k of keys){
    const total=status.projected[k]+reserveForOtherWork[k]+maxAttempts*ceiling[k];
    if(!int(total))return stop('overflow');
    projected[k]=total;
    if(total>=LIMITS[k]*0.9)paused.push(k);
    else if(total>=LIMITS[k]*0.8)limited.push(k);
    else if(total>=LIMITS[k]*0.7)warning.push(k);
  }
  const level=paused.length?'pause':limited.length?'limit':warning.length?'warn':'ok';
  const report={level,maxAttempts,shards:count,projected:Object.freeze(projected),
    affected:Object.freeze([...paused,...limited,...warning])};
  if(paused.length||limited.length)return Object.freeze({...stop('over-budget'),...report});
  // Only reserve the next attempt. Re-read status and repeat before each attempt;
  // do not convert a whole-contest forecast into a 500-shard permit.
  const ticket=Object.freeze({job:'civic2:'+contestId+':'+(phase?phase+':':'')+part+':'+attempt,kind:'population',
    estimate:Object.freeze({...ceiling}),ttlMs});
  return Object.freeze({...report,admit:true,ticket,claimBefore:now+ttlMs,
    expectedRows:Math.min(size,population-part*size)});
}

// Inject a trusted real-time clock for tests. Sample it after the D1 roundtrip,
// never use the game clock or an untrusted request timestamp for billing.
export async function checkNpcQuota(quota,request,readNow=Date.now){
  try{
    const status=await quota.status();
    return planNpcQuota({...request,status,now:readNow()});
  }
  catch{return stop('meter-unavailable');}
}
