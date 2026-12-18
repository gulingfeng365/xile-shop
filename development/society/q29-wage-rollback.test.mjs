import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

// Isolate the real SQLite posting guards. Simulate only the already-entitled
// hand-off out of a reserved shift; the Worker checks entitlement elsewhere.
test('one reserved wage transfers escrow to bank once; a late write failure rolls back both',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const file=new URL('../../database/migrations/city2d-society.sql',import.meta.url);
 db.exec('CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY, deposit INTEGER NOT NULL, frozen INTEGER NOT NULL);');
 db.exec(readFileSync(file,'utf8'));
 db.exec("INSERT INTO bank_accounts VALUES('employee',100,0); INSERT INTO society_world VALUES(1,1,'{}');");
 const before={firm:6,role:0,work:{escrow:28,done:true}};
 db.prepare("INSERT INTO society_entities VALUES('people','employee',1,?)").run(JSON.stringify(before));
 const snapshot=()=>{
  const {deposit}=db.prepare("SELECT deposit FROM bank_accounts WHERE user_id='employee'").get();
  const {version}=db.prepare('SELECT version FROM society_world').get();
  const {body}=db.prepare("SELECT body FROM society_entities WHERE entity_id='employee'").get();
  const {n}=db.prepare('SELECT count(*) n FROM society_receipts').get();
  return {deposit,version,escrow:JSON.parse(body).work?.escrow??0,count:n};
 };
 const post=()=>{
  db.exec('BEGIN');
  try{
   db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('employee','fixture-request','{"type":"pay"}',28,2,1500);
   db.prepare("UPDATE society_entities SET body=?,revision=2 WHERE entity_id='employee'").run(JSON.stringify({...before,work:null}));
   db.exec('UPDATE society_world SET version=2; COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
 };
 const initial=snapshot();
 db.exec("CREATE TEMP TRIGGER fail_after_credit BEFORE UPDATE ON society_entities BEGIN SELECT RAISE(ABORT,'state_not_saved'); END;");
 assert.throws(post,/state_not_saved/);
 assert.deepEqual(snapshot(),initial);
 db.exec('DROP TRIGGER fail_after_credit;');
 post();
 const settled=snapshot();
 assert.deepEqual(settled,{deposit:128,version:2,escrow:0,count:1});
 assert.equal(initial.deposit+initial.escrow,settled.deposit+settled.escrow);
 assert.throws(post,/society_conflict|UNIQUE/);
 assert.deepEqual(snapshot(),settled);
});
