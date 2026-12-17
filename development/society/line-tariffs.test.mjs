import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {editLineTariff,readLineTariffs} from './line-tariffs.mjs';
const epoch=1802479753842, serverNow='2026-12-17T12:06:32.000Z';
const route='city-silver-1',coach='coach-t-001';
const db=()=>{
 const d=new DatabaseSync(':memory:');
 d.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT);
 `);
 d.exec(readFileSync(new URL('./line-tariffs.sql',import.meta.url),'utf8'));
 d.prepare('INSERT INTO transit_fare_lines VALUES (?,?,?,?)').run(route,'银杏 1 路','公交','12');
 d.prepare('INSERT INTO transit_fare_lines VALUES (?,?,?,?)').run(coach,'城际示范','大巴',null);
 d.prepare('INSERT INTO society_entities VALUES (?,?,?,?)').run('firms','12',1,JSON.stringify({owner:'company',open:true}));
 for(const who of ['owner','company','employee','other'])d.prepare('INSERT INTO sessions VALUES (?,?,?)').run(who,who+'-token','2027-01-01T00:00:00.000Z');
 return {d,prepare(sql){return {bind(...values){return {
  first:async()=>d.prepare(sql).get(...values)??null,
  all:async()=>({results:d.prepare(sql).all(...values)}),
 }}}}};
};
const input=(who,os={})=>({actor:{uid:who,sessionHash:who+'-token'},ownerUid:'owner',
 world:{worldMs:epoch,revision:2,paused:false},serverNow,lineId:route,fareCoins:1,expectedRevision:0,...os});
test('a registered operator only manages its own real lines; only the administrator manages the whole catalog',async()=>{
 const x=db();
 assert.equal((await readLineTariffs(x,input('employee'))).status,403);
 assert.equal((await readLineTariffs(x,input('company'))).lines.length,1);
 assert.equal((await readLineTariffs(x,input('owner'))).lines.length,2);
 assert.equal((await editLineTariff(x,input('company',{lineId:coach}))).status,403);
 assert.equal((await editLineTariff(x,input('company'))).status,403);
 assert.equal((await editLineTariff(x,input('employee'))).status,403);
 assert.equal((await editLineTariff(x,input('other',{actor:{uid:'other',sessionHash:'owner-token'}}))).status,401);
 const set=await editLineTariff(x,input('owner'));
 assert.deepEqual(set,{status:200,code:'ok',lineId:route,revision:1,fareCoins:1,effectiveWorldMs:epoch});
 assert.equal((await editLineTariff(x,input('owner',{lineId:coach,fareCoins:15}))).status,200);
 assert.equal((await editLineTariff(x,input('owner'))).status,409);
 x.d.close();
});
test('new tariffs take effect only at the approved world time; edits don’t rewrite price history',async()=>{
 const x=db();
 await editLineTariff(x,input('owner'));
 const future=epoch+1000;
 assert.equal((await editLineTariff(x,input('owner',{fareCoins:2,expectedRevision:1,effectiveWorldMs:future}))).status,200);
 const [nowLine]=(await readLineTariffs(x,input('company'))).lines;
 assert.equal(nowLine.revision,2);assert.equal(nowLine.fareCoins,1);assert.equal(nowLine.scheduled[0].fareCoins,2);
 const [then]=(await readLineTariffs(x,input('company',{world:{worldMs:future,revision:2,paused:false}}))).lines;
 assert.equal(then.fareCoins,2);assert.equal(then.history[0].changedBy,'owner');assert.equal(then.history[1].fareCoins,1);
 assert.throws(()=>x.d.exec('UPDATE transit_fare_revisions SET fare_coins=99'),/immutable/);
 assert.throws(()=>x.d.exec('DELETE FROM transit_fare_revisions'),/immutable/);
 x.d.close();
});
test('company closure, session expiry, decimals, missing fares and paused time fail without a mutation',async()=>{
 const x=db();
 assert.equal((await readLineTariffs(x,input('company'))).lines[0].fareCoins,null);
 assert.equal((await editLineTariff(x,input('company',{fareCoins:0.1}))).status,400);
 assert.equal((await editLineTariff(x,input('company',{effectiveWorldMs:epoch-1}))).status,400);
 assert.equal((await editLineTariff(x,input('company',{world:{worldMs:epoch,revision:2,paused:true}}))).status,409);
 x.d.exec(`UPDATE society_entities SET body='{"owner":"company","open":false}'`);
 assert.equal((await editLineTariff(x,input('company'))).status,403);
 x.d.exec(`UPDATE sessions SET expires_at='2025-01-01T00:00:00.000Z' WHERE user_id='owner'`);
 assert.equal((await editLineTariff(x,input('owner'))).status,401);
 assert.equal(x.d.prepare('SELECT COUNT(*) AS n FROM transit_fare_revisions').get().n,0);
 x.d.close();
});
