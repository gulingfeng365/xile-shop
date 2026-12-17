import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
// Test-only persistence shape. No production SKU/stock tables are created.
const migration=readFileSync(process.env.SOCIETY_MIGRATION??new URL('../../database/migrations/city2d-society.sql',import.meta.url),'utf8');
const receipt='world63-furniture:request-1', asset='956787d5-6093-470d-a61b-49310cc3c5e2';
function fixture(frozen=0){
 const d=new DatabaseSync(':memory:');
 d.exec('CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INT,frozen INT);'+migration);
 d.exec("INSERT INTO society_world VALUES(1,7,'{}'); CREATE TABLE fixture_stock(id TEXT PRIMARY KEY,revision INT,owner TEXT NOT NULL); CREATE TABLE fixture_asset(id TEXT PRIMARY KEY,owner TEXT NOT NULL);");
 d.prepare('INSERT INTO bank_accounts VALUES(?,?,?),(?,?,?)').run('buyer',100,0,'seller',10,frozen);
 d.prepare('INSERT INTO fixture_stock VALUES(?,?,?)').run(asset,12,'seller');
 return d
}
function settle(db,expected=12){
 db.exec('BEGIN IMMEDIATE');
 try{
  const old=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get('buyer',receipt);
  if(old){assert.equal(old.command,asset);db.exec('COMMIT');return 'replay'}
  assert.equal(db.prepare('UPDATE fixture_stock SET revision=revision+1,owner=? WHERE id=? AND revision=? AND owner=?')
   .run('buyer',asset,expected,'seller').changes,1,'stock changed');
  db.prepare('INSERT INTO fixture_asset VALUES(?,?)').run(asset,'buyer');
  const write=db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
  write.run('buyer',receipt,asset,-80,8,200);
  write.run('seller','furniture-sale:8',asset,80,8,200);
  assert.equal(db.prepare('UPDATE society_world SET version=8 WHERE version=7').run().changes,1);
  db.exec('COMMIT');return 'committed'
 }catch(error){db.exec('ROLLBACK');throw error}
}
const state=d=>[d.prepare('SELECT deposit FROM bank_accounts ORDER BY user_id').all().map(x=>x.deposit),
 d.prepare('SELECT COUNT(*) AS n FROM fixture_asset').get().n,d.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n,
 d.prepare('SELECT owner FROM fixture_stock').get().owner,d.prepare('SELECT version FROM society_world').get().version];
test('live ledger triggers debit/credit once and create one registered item',()=>{const d=fixture();assert.equal(settle(d),'committed');assert.equal(settle(d),'replay');assert.deepEqual(state(d),[[20,90],1,2,'buyer',8]);d.close()});
test('seller freeze rolls back prior buyer debit, stock, asset and receipts',()=>{const d=fixture(1);assert.throws(()=>settle(d),/society_bank/);assert.deepEqual(state(d),[[100,10],0,0,'seller',7]);d.close()});
test('stale stock revision changes nothing',()=>{const d=fixture();assert.throws(()=>settle(d,11),/stock changed/);assert.deepEqual(state(d),[[100,10],0,0,'seller',7]);d.close()});
