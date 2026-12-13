// Offline-only, same-store SQLite bridge. No environment bindings or web routes.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readWorldClock,changeWorldRate,realMsAtWorldBoundary} from './source/_world-clock.js';

const read=file=>readFileSync(new URL(file, import.meta.url),'utf8');
const iso=ms=>new Date(ms).toISOString();
export const stages=Object.freeze(['notice','registration','nomination','campaign','early','voting','count','appeal','archive']);
export function validateSources(){
  for(const line of read('./source.sha256').trim().split('\n')){
    const [expected,name]=line.split('  ');
    if(createHash('sha256').update(read(name)).digest('hex')!==expected)
      throw Error('Changed proof dependency: '+name);
  }
}

// Test a proposed, single-store route by compiling a LOCAL shadow of the real
// UTC guards. Fail on drift. Do not change the pilot worker, deployment, or D1.
export function installShadow(db){
  validateSources();
  const original=read('./source/pilot-utc.sql');
  const now="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
  if(original.split(now).length!==7)throw Error('Recheck all pilot clock references');
  const adjusted=original
    .replace(' DEFAULT ('+now+')','')
    .replace('NEW.published_at<>'+now,'NEW.published_at IS NOT (SELECT world_iso FROM proof_instant)')
    .replaceAll(now,'(SELECT world_iso FROM proof_instant)');
  if(adjusted.includes("'now'")||adjusted.split('FROM proof_instant').length!==6)throw Error('Incomplete clock switch');
  db.exec(read('./source/world-clock.sql'));
  db.exec(adjusted);
  db.exec(read('./calendar.sql'));
}

function atomic(db,f){
  db.exec('BEGIN IMMEDIATE');
  try{const value=f();db.exec('COMMIT');return value;}
  catch(error){db.exec('ROLLBACK');throw error;}
}

// Thin Node SQLite adapter; all time arithmetic and rate authorisation are G35.
function d1(db){
  return {prepare(text){
    const stmt=db.prepare(text);
    function args(values=[]){return {
      bind:(...a)=>args(a),
      first:async()=>stmt.get(...values)??null,
      run:async()=>({meta:{changes:Number(stmt.run(...values).changes)}})
    };}
    return args();
  }};
}

export function electionClock(db){
  const native=d1(db);
  const snapshot=()=>readWorldClock(native,{commit:true});
  const change=(session,owner,command)=>changeWorldRate(native,session,owner,command);
  const realBoundary=(snap,ms)=>realMsAtWorldBoundary(native,snap,ms);
  function publish({id,voters,deadlines}){
    // This is a test election only: deadlines use game time and the announcement
    // is set by the shared authority, never a caller-supplied observation timestamp.
    if(!Array.isArray(deadlines)||deadlines.length!==stages.length-1||
      !deadlines.every(Number.isSafeInteger))throw Error('Invalid calendar');
    return atomic(db,()=>{
      db.prepare("INSERT INTO civic_elections VALUES(?,?,'election',?,?)")
        .run(id,'离线校验 · 非正式场次',iso(deadlines[3]),iso(deadlines[5]));
      for(const [i,label] of ['合成选项甲','合成选项乙'].entries())
        db.prepare('INSERT INTO civic_options VALUES(?,?,?,?)').run(id,'opt'+i,label,i+1);
      for(const account of voters)db.prepare('INSERT INTO civic_roll VALUES(?,?)').run(id,account);
      for(const [i,ms] of deadlines.entries())
        db.prepare('INSERT INTO proof_deadline VALUES(?,?,?,?)').run(id,stages[i+1],i+1,ms);
      // Notice and publication share a single statement instant via a trigger.
      const event=db.prepare("INSERT INTO proof_deadline SELECT ?,'notice',0,world_ms FROM proof_instant RETURNING due_ms").get(id);
      if(!event)throw Error('World clock unavailable');
      return event.due_ms;
    });
  }
  function collect(id){
    return atomic(db,()=>{
      const events=db.prepare(`INSERT INTO proof_crossing
        SELECT d.election_id,d.stage,w.world_ms,w.server_ms,w.revision FROM proof_deadline d
        JOIN civic_publications p ON p.election_id=d.election_id CROSS JOIN xile_world_now w
        WHERE d.election_id=? AND d.due_ms<=w.world_ms
         AND NOT EXISTS(SELECT 1 FROM proof_crossing e WHERE e.election_id=d.election_id AND e.stage=d.stage)
        ORDER BY d.ordinal RETURNING stage`).all(id);
      const current=db.prepare(`SELECT d.stage,d.due_ms,c.observed_world_ms FROM proof_crossing c JOIN proof_deadline d
        USING(election_id,stage) WHERE c.election_id=? ORDER BY d.ordinal DESC LIMIT 1`).get(id);
      if(!current || !db.prepare('SELECT 1 FROM xile_world_now').get())throw Error('Missing election or clock');
      return {...current,added:events.length};
    });
  }
  function cast(id,account,option,request){
    const hash=createHash('sha256').update(JSON.stringify([id,account,option,request])).digest('hex');
    // Same D1/SQLite INSTEAD OF trigger as the pilot, including both guards.
    db.prepare('INSERT INTO civic_cast VALUES(?,?,?,?)').run(id,account,hash,option);
  }
  function tally(id){
    return atomic(db,()=>{
      // Release uses only confirmed count-stage receipt; no public release if a
      // crash interrupted observation. A retry can safely collect missed stages.
      const state=db.prepare(`SELECT p.election_id,
        EXISTS(SELECT 1 FROM proof_crossing c WHERE c.election_id=p.election_id AND c.stage='count') AS ready
        FROM civic_publications p CROSS JOIN xile_world_now WHERE p.election_id=?`).get(id);
      if(!state)throw Error('Missing election or clock');
      if(!state.ready)return null;
      const result=db.prepare(`SELECT o.id,count(b.nonce) AS votes FROM civic_options o
        LEFT JOIN civic_ballots b ON b.election_id=o.election_id AND b.option_id=o.id
        WHERE o.election_id=? GROUP BY o.id ORDER BY o.id`).all(id);
      const cast=db.prepare('SELECT count(*) n FROM civic_receipts WHERE election_id=?').get(id).n;
      if(cast!==result.reduce((sum,r)=>sum+r.votes,0))throw Error('Mismatched counts');
      return Object.fromEntries(result.map(r=>[r.id,r.votes]));
    });
  }
  return {snapshot,change,realBoundary,publish,collect,cast,tally};
}
