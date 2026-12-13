/* Strictly local single-owner test harness, not a production database binding. */
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {readWorldClock,changeWorldRate} from './g35/_world-clock.js';
import {createWorld,act,settle} from './world.mjs';
export const anchor=1797177600000; // Test-only Monday 2026-12-14 00:00 UTC+08
const clockDDL=readFileSync(new URL('./g35/world-clock.sql',import.meta.url),'utf8');
function adapter(db){
  return {prepare(sql){
    const statement=db.prepare(sql);
    let params=[];
    return {
      bind(...args){
        params=/\?\d/.test(sql)?[Object.fromEntries(args.map((x,i)=>['?'+(i+1),x]))]:args;
        return this;
      },
      first:async()=>statement.get(...params)??null,
      run:async()=>({meta:{changes:statement.run(...params).changes}})
    };
  }};
}
export function openFixture(path=':memory:',start=anchor){
  const db=new DatabaseSync(path);
  db.exec('CREATE TABLE IF NOT EXISTS qa_input(real_ms INTEGER NOT NULL, id INTEGER PRIMARY KEY CHECK(id=1))');
  db.prepare('INSERT OR IGNORE INTO qa_input VALUES (?,1)').run(start);
  // Only the raw DB Real UTC sample is controlled by tests. All world calculations,
  // UTC+08 dates, rate segments and floors use the unchanged G35 source.
  db.exec('CREATE VIEW IF NOT EXISTS xile_real_instant AS SELECT real_ms FROM qa_input');
  db.exec(clockDDL);
  db.exec(`CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
    INSERT OR IGNORE INTO sessions VALUES('synthetic-owner-session','test-owner','9999-01-01T00:00:00.000Z');`);
  const d1=adapter(db);
  const clock=()=>readWorldClock(d1,{commit:true});
  const setReal=ms=>{
    if(!Number.isSafeInteger(ms)||ms<0)throw new Error('invalid_test_input');
    db.prepare('UPDATE qa_input SET real_ms=? WHERE id=1').run(ms);
  };
  const change=(rate,expectedRevision,requestId,user='test-owner')=>
    changeWorldRate(d1,{tokenHash:'synthetic-owner-session',user:{id:user}},'test-owner',{rate,expectedRevision,requestId});
  return {db,clock,setReal,change,close:()=>db.close()};
}

const proofDDL=readFileSync(new URL('./proof.sql',import.meta.url),'utf8');
const JSONof=JSON.stringify;
function projection(w){
  const {events,requests,...view}=w;
  return view;
}
function invariant(w){
  const held=Object.values(w.carry).reduce((a,b)=>a+b,0);
  const total=Object.values(w.deliveries).reduce((a,b)=>a+b,0);
  if(w.stock.shop!==total||w.stock.shop+w.stock.stockroom+held!==90||
    w.stock.stockroom<0||Object.values(w.carry).some(n=>n!==0&&n!==1))throw Error('conservation_failed');
}
function loadProjection(db){
  const state=db.prepare('SELECT * FROM proof_state').get();
  if(!state)return null;
  const events=db.prepare('SELECT body FROM proof_event ORDER BY seq').all().map(r=>JSON.parse(r.body));
  const requests={};
  for(const e of events)if(e.id.startsWith('request/'))requests[e.id]=e.seq-1;
  const w={...JSON.parse(state.projection),events,requests};
  if(state.last_seq!==events.length||state.last_closed_day!==w.throughDay)throw Error('cursor_desync');
  invariant(w);return w;
}
function putProjection(db,w){
  db.prepare(`INSERT INTO proof_state VALUES (1,?,?,?) ON CONFLICT(singleton) DO UPDATE SET
    last_seq=excluded.last_seq,last_closed_day=excluded.last_closed_day,projection=excluded.projection`)
    .run(w.events.length,w.throughDay,JSONof(projection(w)));
}
// Replay offline accrued periods in bounded batches. If more batches remain,
// new input waits; caller retries unconsumed commands after draining the backlog.
// This enforces chronological order without creating a second world clock.
function runBatch(w,snapshot,limit,commands){
  const first=w.events.length;
  const {closed,remaining}=settle(w,snapshot,limit);
  const acknowledgements=[];
  const accepted=remaining?[]:commands;
  for(const command of accepted)acknowledgements.push(act(w,command,snapshot).id);
  invariant(w);
  return {accepted,acknowledgements,closed,remaining,events:w.events.slice(first)};
}
// Trusted local input *cannot* override the fixture identity, clock or stock.
export async function commit(f,commands=[],dayLimit=32){
  if(!Array.isArray(commands)||commands.length>32||commands.some(c=>!c||typeof c!=='object'||
    Array.isArray(c)||!Object.keys(c).every(k=>['action','to','requestId'].includes(k))))throw Error('bad_fixture_command');
  const checked=commands.map(c=>({...c,actorCid:'fixture-cid'}));
  const db=f.db;
  db.exec(proofDDL);
  db.exec('BEGIN IMMEDIATE');
  try {
    const snapshot=await f.clock();
    let w=loadProjection(db);
    if(!w){
      db.prepare('INSERT INTO proof_origin VALUES(1,?)').run(JSONof(snapshot));
      w=createWorld(snapshot);putProjection(db,w);
    }
    const result=runBatch(w,snapshot,dayLimit,checked);
    if(result.events.length){
      const e=result.events;
      const batch=db.prepare(`INSERT INTO proof_batch(snapshot,day_limit,commands,first_seq,last_seq)
        VALUES(?,?,?,?,?)`).run(JSONof(snapshot),dayLimit,JSONof(result.accepted),e[0].seq,e.at(-1).seq).lastInsertRowid;
      const insert=db.prepare('INSERT INTO proof_event VALUES(?,?,?,?,?,?,?,?)');
      for(const event of e)insert.run(event.seq,event.id,batch,event.actorCid,event.action,event.period,event.worldMs,JSONof(event));
      putProjection(db,w);
    }
    db.exec('COMMIT');
    return {snapshot,...result,view:projection(w)};
  } catch(err){db.exec('ROLLBACK');throw err;}
}
// Rebuild from the recorded G35 snapshots and accepted input stream. Compare
// actual events, not just balances at the end; detect missing rows or bad replay.
export function verifyReplay(f){
  const db=f.db;
  const s=db.prepare('SELECT initial_clock FROM proof_origin').get();
  if(!s)throw Error('not_initialized');
  const w=createWorld(JSON.parse(s.initial_clock));
  const batches=db.prepare('SELECT * FROM proof_batch ORDER BY id').all();
  const query=db.prepare('SELECT * FROM proof_event WHERE batch=? ORDER BY seq');
  for(const row of batches){
    const {events}=runBatch(w,JSON.parse(row.snapshot),row.day_limit,JSON.parse(row.commands));
    const saved=query.all(row.id);
    if(events.length!==saved.length||events[0]?.seq!==row.first_seq||events.at(-1)?.seq!==row.last_seq)throw Error('batch_mismatch');
    for(const [i,e] of events.entries()){
      const original=saved[i];
      if(original.seq!==e.seq||original.receipt!==e.id||original.body!==JSONof(e)||
        original.subject_cid!==e.actorCid||original.kind!==e.action||original.period!==e.period||original.world_ms!==e.worldMs)
        throw Error('event_mismatch');
    }
  }
  if(JSONof(projection(loadProjection(db)))!==JSONof(projection(w)))throw Error('projection_mismatch');
  return w;
}
