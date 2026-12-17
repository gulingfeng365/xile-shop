import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import worker from './transit-guard.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const source=process.env.XILE_TRANSIT_REFERENCE;
assert.ok(source,'Set XILE_TRANSIT_REFERENCE to the pinned production-source fixture');
const original=(await import(pathToFileURL(resolve(source)).href)).default;

const host='https://transit-guard-isolated.invalid', path='/api/world/transit';
const ms=1797177600000+(7*60+50)*60000, day=Math.floor((ms+28800000)/86400000);
const migrate=readFileSync(new URL('./transit.sql',import.meta.url),'utf8');
function harness(t){
 const primary=new DatabaseSync(':memory:'),world=new DatabaseSync(':memory:');
 t.after(()=>{primary.close();world.close()});
 primary.exec('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT,balance INTEGER); CREATE TABLE sessions(token_hash TEXT,user_id TEXT,expires_at TEXT); CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER);');
 const actorTokens=['owner','other','expired'].map(id=>{
  const token=randomUUID();
  primary.prepare('INSERT INTO users VALUES (?,?,100)').run(id,id);
  primary.prepare('INSERT INTO bank_accounts VALUES (?,2000)').run(id);
  primary.prepare('INSERT INTO sessions VALUES (?,?,?)').run(createHash('sha256').update(token).digest('hex'),id,id==='expired'?'2000-01-01':'2100-01-01');
  return token;
 });
 world.exec(`CREATE TABLE clock_fixture(paused INTEGER CHECK(paused IN (0,1)), floor_index INTEGER);
  INSERT INTO clock_fixture VALUES(0,${day});
  CREATE VIEW xile_world_now AS SELECT ${ms} world_ms,${ms} server_ms,50 rate,1 revision,${ms} anchor_server_ms,${ms} anchor_world_ms,
  ${day} day_index,${Math.floor((day+3)/7)} week_index, floor_index floor_day_index,${ms} floor_server_ms,paused FROM clock_fixture;`+migrate);
 const togglePause=(x=true)=>world.prepare('UPDATE clock_fixture SET paused=?').run(+x);
 let pauseOnBatch=false, floorWrites=0;
 const bind=db=>({
  prepare(sql){
   if(/UPDATE xile_world_floor/.test(sql))floorWrites++;
   const p=db.prepare(sql);
   const numbered=[...new Set(sql.match(/\?\d+/g)||[])],write=/^\s*(INSERT|UPDATE)/.test(sql);
   const wrap=(values=[])=>{
    const args=numbered.length?[Object.fromEntries(numbered.map(k=>[k,values[+k.slice(1)-1]]))]:values;
    const run=()=>({meta:{changes:p.run(...args).changes}}),all=()=>({results:p.all(...args)});
    return {bind:(...xs)=>wrap(xs),first:()=>p.get(...args),all,run,write,batchItem:write?run:all};
   };
   return wrap();
  },
  batch(xs){
   if(db===world&&pauseOnBatch&&xs.some(x=>x.write)){pauseOnBatch=false;togglePause()}
   db.exec('BEGIN');
   try{const out=xs.map(x=>x.batchItem());db.exec('COMMIT');return out}
   catch(e){db.exec('ROLLBACK');throw e}
  }
 });
 const env={XILE_DB:bind(primary),XILE_WORLD_DB:bind(world),ASSETS:{fetch:()=>new Response(null,{status:404})}};
 function req({who,body,origin=host,url=path,method=body?'POST':'GET',source=worker}={}){
  const headers={origin,'content-type':'application/json'};
  if(who!=null)headers.cookie='__Host-xile_session='+actorTokens[who];
  return source.fetch(new Request(host+url,{method,headers,...(body?{body:JSON.stringify(body)}:{})}),env,{waitUntil(){}});
 }
 const units=()=>[world.prepare('SELECT COUNT(*) AS n FROM xile_transit_ticket').get().n,
  world.prepare('SELECT COUNT(*) AS n FROM xile_transit_seat WHERE released=0').get().n];
 const balances=()=>[primary.prepare('SELECT SUM(balance) AS n FROM users').get().n,
  primary.prepare('SELECT SUM(deposit) AS n FROM bank_accounts').get().n];
 return {req,world,units,balances,togglePause,pauseAfterCheck:()=>{pauseOnBatch=true},floorWrites:()=>floorWrites};
}
const read=(h,who,extra={})=>h.req({who,...extra}).then(r=>r.json());
const reserve=legs=>({op:'reserve',services:legs.map(x=>x.id),requestId:randomUUID()});
const cancel=id=>({op:'cancel',ticket:id,requestId:randomUUID()});
test('active query exactly preserves deployed-reference data plus one clock marker',async t=>{
 const h=harness(t);
 const observed=await h.req({url:path+'?from=nw'});
 const {clockVerified,...view}=await observed.json();
 assert.equal(observed.status,200);assert.equal(clockVerified,true);
 assert.equal(view.station,'nw');
 assert.deepEqual(view,await read(h,undefined,{url:path+'?from=nw',source:original}));
 assert.deepEqual(h.units(),[0,0]);
});
test('existing site auth/origin and route boundary; no unrelated route or account writes',async t=>{
 const h=harness(t), action=reserve((await read(h,0)).choices.sq);
 assert.equal((await h.req({url:path+'-unknown',who:0,body:action})).status,404);
 assert.equal((await h.req({url:'/map',who:0})).status,404);
 assert.equal((await h.req({method:'PUT'})).status,405);
 assert.equal((await h.req({body:action})).status,401);
 assert.equal((await h.req({who:2,body:action})).status,401);
 assert.equal((await h.req({who:0,body:action,origin:'https://outside.invalid'})).status,403);
 assert.deepEqual(h.units(),[0,0]);assert.deepEqual(h.balances(),[300,6000]);
});
test('reads old ticket seeded by the original deployed-reference Worker; pause read leaves ticket and clock untouched',async t=>{
 const h=harness(t), action=reserve((await read(h,0)).choices.dh);
 const old=await h.req({who:0,body:action,source:original});assert.equal(old.status,201);
 const {ticket}=await old.json(), bounds=h.units();
 h.togglePause();
 h.world.prepare('UPDATE clock_fixture SET floor_index=?').run(day-1);
 const snap=await read(h,0);assert.equal(snap.rate,0);assert.equal(snap.clockVerified,true);assert.equal(snap.active.id,ticket);
 assert.equal(h.floorWrites(),0);
 assert.equal((await read(h,1)).active,null);
 assert.equal((await h.req({who:0,body:action})).status,200); // committed replay only
 const undo=cancel(ticket);
 assert.equal((await h.req({who:0,body:undo})).status,423);
 assert.deepEqual(h.units(),bounds);
 h.world.prepare('UPDATE clock_fixture SET floor_index=?').run(day);
 h.togglePause(false);
 assert.equal((await h.req({who:1,body:undo})).status,409);
 assert.equal((await h.req({who:0,body:undo})).status,200);
 assert.equal((await read(h,0)).history[0].state,'cancelled');
 assert.deepEqual(h.units(),[1,0]);assert.deepEqual(h.balances(),[300,6000]);
});
test('running admission, pause after preflight, and same-DB atomic writes',async t=>{
 const h=harness(t), action=reserve((await read(h,0)).choices.sq);
 h.pauseAfterCheck();assert.equal((await h.req({who:0,body:action})).status,423);
 assert.deepEqual(h.units(),[0,0]);h.togglePause(false);
 const ok=await h.req({who:0,body:action});assert.equal(ok.status,201);
 const {ticket}=await ok.json(), bounds=h.units();
 h.pauseAfterCheck();assert.equal((await h.req({who:0,body:cancel(ticket)})).status,423);
 assert.deepEqual(h.units(),bounds);
 assert.equal((await read(h,0)).active.id,ticket);
 assert.deepEqual(h.balances(),[300,6000]);
});
test('legacy/unknown clock metadata safely offers read-only history',async t=>{
 const h=harness(t);
 const sql=h.world.prepare("SELECT sql FROM sqlite_schema WHERE name='xile_world_now'").get().sql;
 h.world.exec('DROP VIEW xile_world_now;'+sql.replace(',paused FROM clock_fixture',' FROM clock_fixture'));
 const d=await read(h,0);
 assert.equal(d.clockVerified,false);assert.equal(d.rate,0);
 assert.equal((await h.req({who:0,body:reserve(d.choices.sq)})).status,503);
 assert.deepEqual(h.units(),[0,0]);
});
