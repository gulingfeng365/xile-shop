// Only the isolated harness may provision this table or archive events.
import {readClock} from '../../society/worker.mjs';
import {readState,writeState} from '../../society/storage.mjs';

const permitted=env=>env?.SOCIETY==='sandbox'&&env.SOCIETY_WORLD_EVENTS==='isolated';
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const deny=code=>({ok:false,code});
const sql=(db,command,...args)=>db.prepare(command).bind(...args);

export async function initializeIsolatedArchive(env) {
 if(!permitted(env))return deny('isolation-required');
 const db=env.XILE_DB;
 await db.batch([
  sql(db,`CREATE TABLE IF NOT EXISTS freedom_event_archive(
   sequence INTEGER PRIMARY KEY, actor TEXT NOT NULL, source TEXT NOT NULL UNIQUE,
   body TEXT NOT NULL CHECK(json_valid(body)))`)
 ]);
 // SQLite prepares statements before the batch executes; the table must already exist.
 await db.batch([sql(db,'CREATE INDEX IF NOT EXISTS freedom_event_archive_actor ON freedom_event_archive(actor,sequence)')]);
 return {ok:true};
}

// Explicitly enabled only by an isolated preview. Keep headroom for a
// pending gameplay write; the caller must reload after the archive CAS.
export async function rotateIsolatedRelayIfNeeded(env,relay){
 if(!permitted(env)||env.SOCIETY_WORLD_EVENT_ARCHIVE!=='auto-isolated'||
    !Array.isArray(relay?.events)||relay.events.length<448)return {ok:true,rotated:false};
 const ready=await initializeIsolatedArchive(env);
 if(!ready.ok)return ready;
 const through=(relay.archivedThrough??0)+128;
 const result=await archiveWorldRelay(env,through);
 return result.ok?{ok:true,rotated:true}:result
}

export async function archiveWorldRelay(env,through) {
 if(!permitted(env))return deny('isolation-required');
 if(!uint(through)||through===0)return deny('invalid-cursor');
 const db=env.XILE_DB;
 for(let attempt=0;attempt<5;attempt++){
  const startClock=await readClock(env);
  if(startClock.paused)return deny('world-paused');
  const row=await readState(db),relay=row.state?.worldEventRelay;
  const old=relay?.archivedThrough??0;
  if(!uint(old)||!row.state||row.state.now>startClock.worldMs)return deny('relay-unavailable');
  if(through<=old)return {ok:true,replay:true,through};
  if(!relay||relay.schema!==1||!Array.isArray(relay.events)||through-old>128)
   return deny('archive-window-invalid');
  const group=relay.events.slice(0,through-old);
  if(group.length!==through-old||group.some((e,i)=>e.sequence!==old+i+1||e.visibility!=='participant'||
     typeof e.actor!=='string'||typeof e.source!=='string'||!uint(e.worldMs)))
   return deny('archive-missing-event');
  const latest=await readClock(env);
  if(latest.paused)return deny('world-paused');
  if(latest.worldMs<startClock.worldMs||latest.revision!==startClock.revision)return deny('clock-changed');
  const state=row.state;
  state.worldEventRelay={schema:1,archivedThrough:through,archiveWorldMs:group.at(-1).worldMs,events:relay.events.slice(group.length)};
  const version=row.version+1;
  try{
   await db.batch([
    sql(db,'INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','','freedom-event-archive:'+through,'freedom-event-archive',0,version,latest.worldMs),
    sql(db,`INSERT INTO freedom_event_archive(sequence,actor,source,body)
             SELECT json_extract(value,'$.sequence'),json_extract(value,'$.actor'),json_extract(value,'$.source'),value
             FROM json_each(?)`,JSON.stringify(group)),
    ...writeState(db,state,version,row.previous)
   ]);
   return {ok:true,replay:false,through,moved:group.length};
  }catch(error){
   if(String(error?.message).includes('society_conflict'))continue;
   throw error;
  }
 }
 return deny('world-conflict');
}

// Caller resolves the authenticated actor; the SQL compares both sources in one snapshot.
export async function readIsolatedParticipantHistory(env,actor,{after=0,limit=32}={}) {
 if(!permitted(env)||typeof actor!=='string'||!actor||actor.length>160||
    !uint(after)||!uint(limit)||limit<1||limit>64)return [];
 const rows=await sql(env.XILE_DB,`SELECT body FROM (
   SELECT sequence,body FROM freedom_event_archive WHERE actor=? AND sequence>?
   UNION ALL
   SELECT json_extract(e.value,'$.sequence') AS sequence,e.value AS body
   FROM society_world w, json_each(w.body,'$.worldEventRelay.events') e
   WHERE json_extract(e.value,'$.actor')=? AND json_extract(e.value,'$.sequence')>?
 ) ORDER BY sequence LIMIT ?`,actor,after,actor,after,limit).all();
 return rows.results.map(({body})=>{
  const {id,sequence,kind,worldMs,parentId,confidence,data}=JSON.parse(body);
  return {id,sequence,kind,worldMs,parentId,confidence,data:{...data}};
 });
}
