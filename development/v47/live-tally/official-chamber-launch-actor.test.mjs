import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const migration=file('./official-chamber-launch-actor.sql');
test('same principal, different character cannot insert a second receipt',()=>{
 const db=new DatabaseSync(':memory:');
 const ddl=file('./chamber-ballot-persistence.sql').match(/CREATE TABLE IF NOT EXISTS xile_chamber_ballot_receipt [^;]+;/)[0];
 db.exec('PRAGMA foreign_keys=OFF;'+ddl);
 const store=(contest,cid,tag)=>db.prepare('INSERT INTO xile_chamber_ballot_receipt(contest_id,cid,source,request_id,actor_tag,request_tag) VALUES(?,?,?,?,?,?)')
  .run(contest,cid,'player',crypto.randomUUID(),tag.repeat(64),'a'.repeat(64));
 store('A','old','b');
 db.exec(migration);
 db.exec(migration);
 assert.throws(()=>store('A','new','b'),/UNIQUE constraint/);
 store('B','new','b');
 store('A','other','d');
 assert.equal(db.prepare('SELECT COUNT(*) n FROM xile_chamber_ballot_receipt').get().n,3);
 db.close();
});
test('pre-existing identity conflict aborts migration without deleting records',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE xile_chamber_ballot_receipt(contest_id,actor_tag); INSERT INTO xile_chamber_ballot_receipt VALUES ('A','a'),('A','a')");
 assert.throws(()=>db.exec(migration),/UNIQUE constraint/);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM xile_chamber_ballot_receipt').get().n,2);
 db.close();
});
