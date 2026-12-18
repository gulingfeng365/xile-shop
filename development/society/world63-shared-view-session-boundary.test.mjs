import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {withVerifiedBusSeatSession} from './world63-bus-seat-response-binding.mjs';

const uid='fixture-user',generation=9,init=1800000000000,epoch={request_id:'national-initial-world.formal.v2',world_ms:init};
const currentRole=cid=>({uid,cid,generation,worldEpoch:epoch.request_id+':'+init});
const date={nowIso:'2050-02-03T00:10:00.000Z'};
const url='https://test.invalid/api/world/world63/society';
const cookie='__Host-xile_session';
const asRequest=token=>new Request(url,{headers:{cookie:cookie+'='+token,'X-Xile-Map-Mode':'national-63'}});
const asView=cid=>Response.json({readOnly:true,preview:false,me:{cid,generation}});
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
  CREATE TABLE sessions(user_id TEXT,token_hash TEXT PRIMARY KEY,expires_at TEXT);
  CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
  CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
  CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,version INTEGER,world_ms INTEGER,delta INTEGER);
  INSERT INTO users VALUES ('fixture-user'); INSERT INTO society_world VALUES(1,2,'{"format":2}');`);
 db.prepare('INSERT INTO society_receipts VALUES (?,?,?,?,?,?)').run('',epoch.request_id,'initial-national-world',2,init,0);
 const storeLife=cid=>db.prepare('INSERT OR REPLACE INTO society_entities VALUES (?,?,?,?)').run('people',uid,2,JSON.stringify({cid,generation}));
 const hash=token=>createHash('sha256').update(token).digest('hex');
 const storeSession=token=>db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(uid,hash(token),'2050-02-03T01:00:00.000Z');
 const revoke=token=>db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token));
 const readOnly={prepare(q){
  assert.match(q.trim(),/^WITH\b/);assert.doesNotMatch(q,/\b(INSERT|UPDATE|DELETE)\b/i);
  return {bind(...p){return {async first(){return db.prepare(q).get(...p)??null}}}};
 }};
 storeLife('persona-A');storeSession('fixture-prev');storeSession('fixture-next');
 const render=(token,scope,projection=scope.cid)=>
  withVerifiedBusSeatSession(asRequest(token),asView(projection),readOnly,scope,date);
 return {db,storeLife,storeSession,revoke,render};
}
const tag=async response=>{
 assert.equal(response.status,200);assert.match(response.headers.get('Cache-Control'),/private, no-store/);
 const projection=await response.json();assert.match(projection.seatSessionBinding,/^[a-f0-9]{64}$/);
 assert.doesNotMatch(JSON.stringify(projection),/fixture-prev|fixture-next|__Host-xile_session|token_hash/);
 return projection.seatSessionBinding;
};

test('same formal world and role with a new login does not authorize reuse of the prior session snapshot',async t=>{
 const f=setup(t),role=currentRole('persona-A');
 const a=await tag(await f.render('fixture-prev',role));
 const b=await tag(await f.render('fixture-next',role));
 assert.notEqual(a,b);
 const oldScope=await world63VisualReturnScope(f.db,uid,role,epoch);
 f.revoke('fixture-prev');
 const denied=await f.render('fixture-prev',role);assert.equal(denied.status,503);
 assert.equal((await denied.json()).seatSessionBinding,undefined);
 assert.equal(await world63VisualReturnScope(f.db,uid,role,epoch),oldScope,
  'legacy visual save key intentionally does not know about sessions');
 assert.equal(await tag(await f.render('fixture-next',role)),b);
});

test('same-session CID change at the same generation visibly changes the binding but not the old visual key',async t=>{
 const f=setup(t),a=currentRole('persona-A'),b=currentRole('persona-B');
 const prev=await tag(await f.render('fixture-prev',a));
 const oldKey=await world63VisualReturnScope(f.db,uid,a,epoch);
 f.storeLife(b.cid);
 assert.equal(await world63VisualReturnScope(f.db,uid,b,epoch),oldKey);
 assert.equal((await f.render('fixture-prev',a)).status,503);
 assert.equal((await f.render('fixture-prev',b,a.cid)).status,503);
 assert.notEqual(await tag(await f.render('fixture-prev',b)),prev);
});
