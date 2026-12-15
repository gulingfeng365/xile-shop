import worker from './worker.mjs';
import { CASE } from './model.mjs';
import { readFileSync } from 'node:fs';
const MIGRATION=readFileSync(new URL('../../../database/migrations/stocking-practice-v1.sql',import.meta.url),'utf-8');
const api='/api/game/stocking-practice',page='/stocking-practice';
import { DatabaseSync } from 'node:sqlite';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const sql=new DatabaseSync(':memory:');
sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,balance INTEGER);CREATE TABLE sessions(token_hash TEXT,user_id TEXT,expires_at TEXT);CREATE TABLE player_uids(user_id TEXT PRIMARY KEY);CREATE TABLE xile_character_stats_v1(user_id TEXT PRIMARY KEY,revision INTEGER,fitness INTEGER,agility INTEGER,craft INTEGER,learning INTEGER,social INTEGER,presence INTEGER);
INSERT INTO users VALUES('strong',12345),('other',56789),('blank',3);
INSERT INTO player_uids VALUES('strong'),('other'),('blank');
INSERT INTO xile_character_stats_v1 VALUES('strong',2,8,8,8,4,4,4),('other',3,4,4,4,8,8,8);`);
sql.exec(MIGRATION);
for(const id of ['strong','other','blank']){
 const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
 const hash=Buffer.from(raw).toString('hex');
 sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash,id,'2099-01-01');
}
const env={XILE_DB:{prepare(query){const s=sql.prepare(query);return {bind(...args){return {first:async ()=>s.get(...args)??null};}};}}};
const originUrl='https://test.xile.invalid';
async function send(id,body,options={}){
 const req=new Request(originUrl+api,{method:body?'POST':'GET',headers:{...(id?{cookie:'__Host-xile_session='+id}:{}),...(body?{origin:options.origin??originUrl,'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const r=await worker.fetch(req,env);return [r.status,await r.json()];
}
test('worker: guest 401, cross origin 403, and strictly server-generated stats',async()=>{
 assert.equal((await send(null))[0],401);assert.equal((await send('strong',{action:'start',revision:0},{origin:'https://foreign.invalid'}))[0],403);
 assert.equal((await send('strong',{action:'start',revision:0,aptitude:100}))[0],400);
 assert.deepEqual(await send('blank'),[200,{revision:0,started:false}]);const [s,b]=await send('blank',{action:'start',revision:0});assert.equal(s,200);assert.equal(b.build.aptitude,60);assert.equal(b.build.statsRevision,0);
});
test('same 12-box case: 80 vs 40 means 1 vs 2 rests; persisted when reloaded and no effects outside practice',async()=>{
 for(const [id,rating,rests,per] of [['strong',80,1,8],['other',40,2,4]]){
  let [s,b]=await send(id,{action:'start',revision:0});assert.equal(s,200);assert.equal(b.build.aptitude,rating);assert.equal(b.build.perRest,per);
  assert.equal((await send(id,{action:'start',revision:0}))[0],409);
  for(const [,dept] of CASE.items){
   if(!b.energy){assert.equal((await send(id,{action:'sort',department:dept,revision:b.revision}))[1].error,'REST_FIRST');[,b]=await send(id,{action:'rest',revision:b.revision});}
   [,b]=await send(id,{action:'sort',department:dept,revision:b.revision});assert.deepEqual((await send(id))[1],b);
  }
  assert.equal(b.finished,true);assert.equal(b.rests,rests);assert.equal(b.correct,12);assert.equal(b.shelfStock,25);
 }
 assert.deepEqual(sql.prepare('SELECT balance FROM users ORDER BY id').all().map(x=>x.balance),[3,56789,12345]);
});
test('private state and snapshot pinning: new stats affect the next run, not the current run',async()=>{
 const [s,b]=await send('strong',{action:'start',revision:(await send('strong'))[1].revision});assert.equal(s,200);
 sql.prepare("UPDATE xile_character_stats_v1 SET revision=4,fitness=4,agility=4,craft=4,learning=8,social=8,presence=8 WHERE user_id='strong'").run();
 assert.equal((await send('strong'))[1].build.statsRevision,2);assert.equal((await send('other'))[1].build.statsRevision,3);
 const [status,wrong]=await send('strong',{action:'sort',department:'household',revision:b.revision});assert.equal(status,200);assert.equal(wrong.correct,0);assert.equal(wrong.shelfStock,13);
 sql.prepare("UPDATE sessions SET expires_at='2000' WHERE user_id='strong'").run();assert.equal((await send('strong'))[0],401);
});
test('static mobile-facing shell, no unauthenticated writes',async()=>{
 const r=worker.fetch(new Request(originUrl+page),env);assert.equal(r.status,200);assert.match(await r.text(),/理货实训/);
 assert.equal(worker.fetch(new Request(originUrl+page,{method:'POST'}),env).status,405);
});
