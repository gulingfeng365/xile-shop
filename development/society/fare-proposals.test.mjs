import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import {proposeFare,decideFare,readFareProposals} from './fare-proposals.mjs';
import {editLineTariff} from './line-tariffs.mjs';
const epoch=1802479753842,serverNow='2026-12-17T12:08:00.000Z',lineId='city-silver-1';
function testDb(){
 const d=new DatabaseSync(':memory:');
 d.exec(`PRAGMA foreign_keys=ON; CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT);`);
 for(const f of ['line-tariffs.sql','fare-proposals.sql'])d.exec(readFileSync(new URL('./'+f,import.meta.url),'utf8'));
 d.prepare('INSERT INTO transit_fare_lines VALUES (?,?,?,?)').run(lineId,'银杏 1 路','公交','12');
 d.prepare('INSERT INTO society_entities VALUES (?,?,?,?)').run('firms','12',1,JSON.stringify({owner:'ceo',open:true}));
 for(const who of ['admin','ceo','controller','operations','stranger']){
  d.prepare('INSERT INTO sessions VALUES (?,?,?)').run(who,who+'-token','2027-01-01T00:00:00.000Z');
  if(who!=='admin'&&who!=='stranger')d.prepare('INSERT INTO society_entities VALUES (?,?,?,?)').run('people',who,1,JSON.stringify({firm:12,role:0}));
 }
 d.exec(`INSERT INTO transit_fare_mandates VALUES ('12','controller',1,0),('12','operations',0,1);`);
 return {d,prepare(sql){return {bind(...v){return {first:async()=>d.prepare(sql).get(...v)??null,all:async()=>({results:d.prepare(sql).all(...v)})}}}}};
}
const base=(uid,rest={})=>({actor:{uid,sessionHash:uid+'-token'},ownerUid:'admin',serverNow,
 world:{worldMs:epoch,revision:2,paused:false},lineId,fareCoins:100,expectedRevision:0,reason:'游戏公交成本变动',...rest});
test('authorized executive proposes; another appointed executive approves and records a future fare atomically',async()=>{
 const x=testDb();
 assert.equal((await proposeFare(x,base('stranger'))).status,409);
 assert.equal((await editLineTariff(x,base('ceo'))).status,403);
 const p=await proposeFare(x,base('controller',{effectiveWorldMs:epoch+5000}));
 assert.equal(p.code,'submitted');
 assert.equal(x.d.prepare('SELECT COUNT(*) AS n FROM transit_fare_revisions').get().n,0);
 assert.equal((await decideFare(x,base('controller',{proposalId:p.id,action:'approve'}))).status,409);
 const decided=await decideFare(x,base('operations',{proposalId:p.id,action:'approve'}));
 assert.equal(decided.status,200);
 const tariff=x.d.prepare('SELECT * FROM transit_fare_revisions').get();
 assert.equal(tariff.fare_coins,100);assert.equal(tariff.effective_world_ms,epoch+5000);
 assert.equal(tariff.changed_as,'company-approved');assert.equal(tariff.changed_by,'operations');
 assert.equal((await decideFare(x,base('ceo',{proposalId:p.id,action:'approve'}))).status,409);
 x.d.close();
});
test('revocation, competitor identity, stale head and rejection cannot change the fare',async()=>{
 const x=testDb(),p=await proposeFare(x,base('controller'));
 x.d.exec("UPDATE transit_fare_mandates SET may_approve=0 WHERE uid='operations';");
 assert.equal((await decideFare(x,base('operations',{proposalId:p.id,action:'approve'}))).status,409);
 assert.equal((await editLineTariff(x,base('admin',{fareCoins:1}))).status,200);
 assert.equal((await decideFare(x,base('ceo',{proposalId:p.id,action:'approve'}))).status,409);
 assert.equal((await decideFare(x,base('ceo',{proposalId:p.id,action:'reject'}))).status,200);
 assert.equal(x.d.prepare('SELECT fare_coins FROM transit_fare_revisions').get().fare_coins,1);
 x.d.close();
});
test('proposer and approver see only entitled lines with computed, not caller-provided, capabilities',async()=>{
 const x=testDb(),p=await proposeFare(x,base('controller'));
 const own=await readFareProposals(x,base('controller'));
 assert.equal(own.status,200);assert.equal(own.lines[0].canPropose,true);
 assert.equal(own.proposals[0].id,p.id);assert.equal(own.proposals[0].canDecide,false);
 assert.equal((await readFareProposals(x,base('operations'))).proposals[0].canDecide,true);
 assert.equal((await readFareProposals(x,base('stranger'))).status,403);
 x.d.close();
});
