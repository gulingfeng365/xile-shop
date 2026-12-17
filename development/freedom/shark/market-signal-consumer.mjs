// Server-only integration probe. No player endpoint, posting, or pricing authority.
import {readClock} from '../../society/worker.mjs';
import {readState,writeState} from '../../society/storage.mjs';

const retail=Object.freeze({key:'marketEventSignalV1',receipt:'freedom-market-signal',match:k=>k==='item.purchased'||k==='stall.purchased',sector:d=>d?.sector});
const resale=Object.freeze({key:'marketResaleSignalV1',receipt:'freedom-market-resale-signal',match:k=>k==='resale.purchased',sector:d=>d?.item});
const amount=n=>Number.isSafeInteger(n)&&n>=0;
const permitted=env=>env?.SOCIETY==='sandbox'&&env.SOCIETY_WORLD_EVENTS==='isolated';
const no=code=>({ok:false,code});
const blank=()=>({schema:1,cursor:0,purchases:0,amountMinor:0,bySector:{}});
function add(a,b){
 const v=a+b;
 if(!amount(a)||!amount(b)||!amount(v))throw Error('invalid or overflowing market total');
 return v;
}
function validSummary(p){
 if(!(p?.schema===1&&amount(p.cursor)&&amount(p.purchases)&&amount(p.amountMinor)&&
      p.purchases<=p.cursor&&p.bySector&&typeof p.bySector==='object'&&!Array.isArray(p.bySector)))return false;
 let purchases=0,amountMinor=0;
 for(const [label,value] of Object.entries(p.bySector)){
  if(!amount(Number(label))||String(Number(label))!==label||
     !amount(value?.purchases)||value.purchases===0||
     !amount(value.amountMinor)||value.amountMinor<value.purchases)return false;
  purchases+=value.purchases;
  amountMinor+=value.amountMinor;
  if(!amount(purchases)||!amount(amountMinor))return false;
 }
 return purchases===p.purchases&&amountMinor===p.amountMinor;
}

export function applyIsolatedMarketSignals(env,options){return consumeIsolatedMarket(env,retail,options)}
// Secondary sales retain a separate backlog and total: never add resale
// proceeds to past retail consumption or count a listing/offering as a sale.
export function applyIsolatedResaleSignals(env,options){return consumeIsolatedMarket(env,resale,options)}
async function consumeIsolatedMarket(env,channel,{limit=32}={}){
 const {key,receipt}=channel;
 if(!permitted(env))return no('isolation-required');
 if(!amount(limit)||limit<1||limit>64)return no('invalid-limit');
 const db=env.XILE_DB,sql=(q,...args)=>db.prepare(q).bind(...args);
 for(let attempt=0;attempt<5;attempt++){
  const clock=await readClock(env);
  if(clock.paused)return no('world-paused');
  const row=await readState(db);
  if(!row.state||!amount(row.state.now)||row.state.now>clock.worldMs)return no('world-unavailable');
  const relay=row.state.worldEventRelay??{schema:1,events:[]};
  const archived=relay.archivedThrough??0;
  const previous=Object.hasOwn(row.state,key)?row.state[key]:blank();
  if(relay.schema!==1||!amount(archived)||!Array.isArray(relay.events)||
      !validSummary(previous)||previous.cursor>(relay.events.at(-1)?.sequence??archived))return no('market-cursor-invalid');
  let cold=[];
  if(previous.cursor<archived){
   const {results}=await sql(`SELECT sequence,body FROM freedom_event_archive
    WHERE sequence>? AND sequence<=? ORDER BY sequence LIMIT ?`,previous.cursor,archived,limit).all();
   try{cold=results.map(({sequence,body})=>{const e=JSON.parse(body);return e.sequence===sequence?e:null;});}
   catch{return no('event-relay-invalid');}
   if(cold.length!==Math.min(limit,archived-previous.cursor))return no('event-gap');
  }
  const hot=relay.events.filter(e=>e.sequence>Math.max(archived,previous.cursor)).slice(0,limit-cold.length);
  const series=[...cold,...hot];
  if(!series.length)return {ok:true,processed:0,cursor:previous.cursor};
  let next=structuredClone(previous);
  try{
   for(const event of series){
    if(event?.sequence!==next.cursor+1||event.confidence!=='confirmed')return no('event-gap');
    if(!amount(event.worldMs)||event.worldMs>clock.worldMs)return no('event-time-invalid');
    if(channel.match(event.kind)){
     const sector=channel.sector(event.data),amountMinor=event.data?.amountMinor;
     if(!amount(sector)||!amount(amountMinor)||amountMinor===0)return no('purchase-event-invalid');
     const n=next.bySector[sector]??{purchases:0,amountMinor:0};
     next.bySector[sector]={purchases:add(n.purchases,1),amountMinor:add(n.amountMinor,amountMinor)};
     next.purchases=add(next.purchases,1);
     next.amountMinor=add(next.amountMinor,amountMinor);
    }
    next.cursor=event.sequence;
   }
  }catch{return no('market-total-overflow');}
  const latest=await readClock(env);
  if(latest.paused)return no('world-paused');
  if(latest.worldMs<clock.worldMs||latest.revision!==clock.revision)return no('clock-changed');
  row.state[key]=next;
  const version=row.version+1;
  try{
   await db.batch([
    sql('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',receipt+':'+next.cursor,
     receipt,0,version,latest.worldMs),
    ...writeState(db,row.state,version,row.previous)
   ]);
   return {ok:true,processed:series.length,cursor:next.cursor};
  }catch(error){
   if(String(error?.message).includes('society_conflict'))continue;
   throw error;
  }
 }
 return no('world-conflict');
}

// Read-only operational diagnostic for MACRO. The relay excludes world activity
// not captured through these commands; even its complete prefix is not a census.
export function inspectIsolatedMarketCoverage(env,nationalSummary){return inspectCoverage(env,nationalSummary,retail.key)}
export function inspectIsolatedResaleCoverage(env,nationalSummary){return inspectCoverage(env,nationalSummary,resale.key)}
async function inspectCoverage(env,nationalSummary,key){
 const base={schema:'xile-market-coverage/1',scope:'isolated-relay-prefix'};
 const result=(status,reason=null)=>Object.freeze({...base,status,reason});
 const unknown=reason=>result('unknown',reason);
 if(!permitted(env))return unknown('isolation-required');
 const now=await readClock(env);
 if(now.paused)return unknown('world-paused');
 const period=new Date(now.worldMs+8*60*60*1000).toJSON()?.slice(0,7);
 if(!period||now.revision===null||nationalSummary?.schema!=='xile-national-macro/1'||
    nationalSummary.worldRate!==50||nationalSummary.worldMs!==now.worldMs||
    nationalSummary.periodKey!==period)return unknown('snapshot-mismatch');
 // Query only the compact world header, never participant or bank rows.
 const {results}=await env.XILE_DB.prepare('SELECT body FROM society_world WHERE singleton=1').all();
 const fresh=await readClock(env);
 if(fresh.paused||fresh.revision!==now.revision||fresh.worldMs!==now.worldMs)return unknown('clock-changed');
 if(!results.length)return unknown('no-world-snapshot');
 let state;
 try{state=JSON.parse(results[0].body);}catch{return unknown('invalid-world-snapshot');}
 if(!amount(state?.now)||state.now>now.worldMs)return unknown('invalid-world-snapshot');
 const relay=state.worldEventRelay;
 if(relay===undefined)return unknown('no-relay');
 if(relay?.schema!==1||!Array.isArray(relay.events)||!amount(relay.archivedThrough??0))
  return unknown('invalid-relay');
 const tail=relay.events.at(-1),archived=relay.archivedThrough??0;
 const through=tail?.sequence??archived,endTime=tail?.worldMs??relay.archiveWorldMs??0;
 if(!amount(through)||through-archived!==relay.events.length||!amount(endTime)||endTime>now.worldMs)
  return unknown('invalid-relay');
 const signal=state[key];
 if(signal===undefined)return unknown('consumer-not-started');
 if(!validSummary(signal)||signal.cursor>through)return unknown('invalid-checkpoint');
 if(signal.cursor<through)return result('pending','consumer-behind');
 return result(signal.purchases===0?'no-purchases':'caught-up');
}
