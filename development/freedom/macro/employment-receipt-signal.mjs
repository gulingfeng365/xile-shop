// Receipt activity, not a census or labor-force denominator. No actor, firm,
// amount, or raw count crosses the server-only probe boundary.
import {readClock} from '../../society/worker.mjs';
import {readState} from '../../society/storage.mjs';

const uint=n=>Number.isSafeInteger(n)&&n>=0;
const OFFSET=8*60*60*1000, MAX_PREFIX=2048, MIN_ACTORS=50, MIN_CATEGORY=10;
const periodOf=ms=>uint(ms)&&ms<=8640000000000000-OFFSET?
 new Date(ms+OFFSET).toJSON()?.match(/^\d{4}-\d{2}/)?.[0]:undefined;
const band=n=>n<MIN_CATEGORY?null:n<25?'10-to-24':n<50?'25-to-49':'50-or-more';

export async function inspectIsolatedEmploymentReceipts(env,{periodKey}={}){
 if(typeof periodKey!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey))throw TypeError('expected UTC+8 period');
 const base={schema:'xile-freedom-employment-receipts/1',periodKey,scope:'isolated-confirmed-receipts'};
 const unknown=reason=>Object.freeze({...base,status:'unknown',reason,starts:null,departures:null});
 if(env?.SOCIETY!=='sandbox'||env.SOCIETY_WORLD_EVENTS!=='isolated')return unknown('isolation-required');
 const start=await readClock(env), current=periodOf(start.worldMs);
 if(start.paused)return unknown('world-paused');
 if(!current||start.revision===null||periodKey>=current)return unknown('period-not-closed');
 const {state}=await readState(env.XILE_DB);
 if(!uint(state?.now)||state.now>start.worldMs)return unknown('world-unavailable');
 const relay=state.worldEventRelay, cutoff=relay?.archivedThrough??0;
 if(relay?.schema!==1||!Array.isArray(relay.events)||!uint(cutoff))return unknown('relay-unavailable');
 if(cutoff+relay.events.length>MAX_PREFIX)return unknown('prefix-too-large');
 let cold=[];
 if(cutoff){
  try{
   const {results}=await env.XILE_DB.prepare(
    'SELECT sequence,body FROM freedom_event_archive WHERE sequence BETWEEN 1 AND ? ORDER BY sequence'
   ).bind(cutoff).all();
   cold=results.map(({sequence,body})=>{const e=JSON.parse(body);return e?.sequence===sequence?e:null});
  }catch{return unknown('archive-unavailable')}
  if(cold.length!==cutoff)return unknown('event-gap');
 }
 const final=await readClock(env);
 if(final.paused||final.revision!==start.revision||final.worldMs<start.worldMs)return unknown('clock-changed');
 const starts=new Set(),departures=new Set(),sources=new Set();
 let previous=0,n=0;
 for(const e of [...cold,...relay.events]){
  n++;
  const when=periodOf(e?.worldMs);
  if(e?.sequence!==n||e.id!=='world-event-'+n||e.confidence!=='confirmed'||
     e.visibility!=='participant'||typeof e.actor!=='string'||!e.actor||
     typeof e.source!=='string'||!e.source||sources.has(e.source))
   return unknown('event-gap-or-duplicate');
  if(!when||e.worldMs<previous||e.worldMs>state.now)return unknown('event-time-invalid');
  sources.add(e.source);previous=e.worldMs;
  if(when!==periodKey||!['job.started','job.left'].includes(e.kind))continue;
  // Ordinary and settled quits are both departures. Do not propagate wages.
  if(!uint(e.data?.firm)||!uint(e.data?.role))return unknown('invalid-job-receipt');
  (e.kind==='job.started'?starts:departures).add(e.actor);
 }
 if(new Set([...starts,...departures]).size<MIN_ACTORS)return unknown('insufficient-observed-cohort');
 return Object.freeze({...base,status:'observed',starts:band(starts.size),departures:band(departures.size)});
}
