// Isolated proof only. This file defines no catalog, approved seller, API, or
// production schema. Use the real society ledger triggers from a source checkout.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import test from 'node:test';

const migrationPath=process.env.XILE_LEDGER_MIGRATION??new URL('../database/migrations/city2d-society.sql',import.meta.url);
const migration=readFileSync(migrationPath,'utf8');
const digest=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const amountFixture=37,assetFixture='fixture-instance-no-live-stock';
function setup(t){
 const folder=mkdtempSync(join(tmpdir(),'xile-chair-atomic-test-')),file=join(folder,'test.sqlite');
 const db=new DatabaseSync(file);
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
   CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER NOT NULL,frozen INTEGER NOT NULL);
   INSERT INTO users VALUES('A'),('B');
   INSERT INTO bank_accounts VALUES('A',200,0),('B',100,0);`);
 db.exec(migration);
 db.exec(`PRAGMA journal_mode=WAL;
   INSERT INTO society_world VALUES(1,1,'{}');
   CREATE TABLE fixture_seller(id TEXT PRIMARY KEY, approved INTEGER NOT NULL, open INTEGER NOT NULL, cash INTEGER NOT NULL);
   CREATE TABLE fixture_quote(seller TEXT,sku TEXT,revision INTEGER,price INTEGER, PRIMARY KEY(seller,sku,revision));
   CREATE TABLE fixture_current(seller TEXT,sku TEXT,revision INTEGER, PRIMARY KEY(seller,sku));
   CREATE TABLE fixture_stock(id TEXT PRIMARY KEY,seller TEXT,sku TEXT,state TEXT,buyer TEXT);
   CREATE TABLE fixture_private_asset(id TEXT PRIMARY KEY,owner TEXT,seller TEXT,sku TEXT,receipt TEXT,custody TEXT);
   INSERT INTO fixture_seller VALUES ('fixture-seller',1,1,70);
   INSERT INTO fixture_current VALUES ('fixture-seller','fixture-sku',4);`);
 db.prepare('INSERT INTO fixture_quote VALUES (\'fixture-seller\',\'fixture-sku\',4,?)').run(amountFixture);
 db.prepare('INSERT INTO fixture_stock VALUES (?,\'fixture-seller\',\'fixture-sku\',\'available\',NULL)').run(assetFixture);
 const other=new DatabaseSync(file);
 t.after(()=>{other.close();db.close();rmSync(folder,{recursive:true,force:true})});
 return {db,other};
}
const quote=overrides=>({seller:'fixture-seller',sku:'fixture-sku',revision:4,amount:amountFixture,...overrides});
const balance=(db,uid)=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit;
const data=(db,tables)=>tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all());
const all=db=>data(db,['society_world','society_receipts','fixture_seller','fixture_quote','fixture_current','fixture_stock','fixture_private_asset','bank_accounts']);
function inventory(db,actor){
 return db.prepare(`SELECT a.id,a.sku,a.custody FROM fixture_private_asset a
  JOIN society_receipts r ON r.actor=a.owner AND r.request_id=a.receipt
  JOIN society_world w ON w.singleton=1 AND r.version<=w.version
  WHERE a.owner=? AND a.custody='private-stock' AND r.delta<0`).all(actor);
}
function purchase(db,actor,eventId,wanted,{beforeCommit}={}){
 // Test helper only. actor comes from the synthetic session fixture; no user
 // property is trusted from wanted. Production would use an atomically guarded
 // D1 batch, not an open JS transaction with side effects.
 db.exec('BEGIN IMMEDIATE');
 try {
  const id='fixture-furniture:'+eventId;
  const {seller,sku,revision,amount}=wanted;
  const request=digest([actor,seller,sku,revision,amount]);
  const old=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(actor,id);
  if(old){
   const receipt=JSON.parse(old.command);
   assert.equal(receipt.request,request,'event-conflict');
   db.exec('COMMIT');return receipt.asset;
  }
  const valid=db.prepare(`SELECT q.price FROM fixture_quote q JOIN fixture_current c USING(seller,sku,revision)
    JOIN fixture_seller s ON s.id=q.seller AND s.approved=1 AND s.open=1
    WHERE q.seller=? AND q.sku=? AND q.revision=?`).get(seller,sku,revision);
  assert.ok(valid&&Number.isSafeInteger(valid.price)&&valid.price===amount&&amount>0,'invalid-or-stale-quote');
  const stock=db.prepare("SELECT id FROM fixture_stock WHERE seller=? AND sku=? AND state='available' LIMIT 1").get(seller,sku);
  assert.ok(stock,'sold-out');
  const ver=db.prepare('SELECT version FROM society_world WHERE singleton=1').get().version+1;
  db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(actor,id,JSON.stringify({request,asset:stock.id}),-valid.price,ver,1);
  assert.equal(db.prepare("UPDATE fixture_stock SET state='sold',buyer=? WHERE id=? AND state='available'").run(actor,stock.id).changes,1);
  assert.equal(db.prepare('UPDATE fixture_seller SET cash=cash+? WHERE id=? AND approved=1 AND open=1').run(valid.price,seller).changes,1);
  db.prepare("INSERT INTO fixture_private_asset VALUES (?,?,?,?,?,'private-stock')").run(stock.id,actor,seller,sku,id);
  assert.equal(db.prepare('UPDATE society_world SET version=? WHERE singleton=1 AND version=?').run(ver,ver-1).changes,1);
  beforeCommit?.();
  db.exec('COMMIT');return stock.id;
 }catch(e){db.exec('ROLLBACK');throw e}
}

test('quote revision and exact shown amount bind debit, and a committed asset is visible only to its buyer',t=>{
 const {db,other}=setup(t),unchanged=all(db);
 assert.throws(()=>purchase(db,'A','x',quote({amount:36})),/invalid-or-stale-quote/);
 assert.throws(()=>purchase(db,'A','x',quote({revision:3})),/invalid-or-stale-quote/);
 assert.throws(()=>purchase(db,'A','x',quote({seller:'unapproved-fixture-seller'})),/invalid-or-stale-quote/);
 assert.deepEqual(all(db),unchanged);
 assert.equal(purchase(db,'A','x',quote(),{beforeCommit(){
  assert.deepEqual(inventory(other,'A'),[]);
  assert.equal(balance(other,'A'),200,'other connection still sees old debit state');
 }}),assetFixture);
 assert.deepEqual(inventory(other,'A').map(x=>x.id),[assetFixture]);
 assert.deepEqual(inventory(other,'B'),[]);
 assert.equal(balance(other,'A'),200-amountFixture);
 assert.equal(db.prepare('SELECT cash FROM fixture_seller').get().cash,70+amountFixture);
 const committed=all(db);
 assert.equal(purchase(other,'A','x',quote()),assetFixture);
 assert.throws(()=>purchase(other,'A','x',quote({amount:36})),/event-conflict/);
 assert.throws(()=>purchase(other,'B','x',quote()),/sold-out/);
 assert.deepEqual(all(db),committed);
});
test('frozen balance, stale-quote reprice and actual last table-write failure leave stock, cash and ownership untouched',t=>{
 const {db,other}=setup(t);
 db.exec("UPDATE bank_accounts SET frozen=1 WHERE user_id='A'");
 let snapshot=all(db);
 assert.throws(()=>purchase(db,'A','x',quote()),/society_bank/);
 assert.deepEqual(all(db),snapshot);
 db.exec(`UPDATE bank_accounts SET frozen=0 WHERE user_id='A';
  INSERT INTO fixture_quote VALUES ('fixture-seller','fixture-sku',5,38);
  UPDATE fixture_current SET revision=5;`);
 snapshot=all(db);
 assert.throws(()=>purchase(db,'A','x',quote()),/invalid-or-stale-quote/);
 assert.deepEqual(all(db),snapshot);
 db.exec(`CREATE TRIGGER block_owned_fixture BEFORE INSERT ON fixture_private_asset
  BEGIN SELECT RAISE(ABORT,'fixture-private-shelf-failure'); END;`);
 assert.throws(()=>purchase(db,'A','x',quote({revision:5,amount:38})),/fixture-private-shelf-failure/);
 assert.deepEqual(all(other),snapshot);
 assert.deepEqual(inventory(other,'A'),[]);
 db.exec('DROP TRIGGER block_owned_fixture');
 assert.equal(purchase(db,'A','x',quote({revision:5,amount:38})),assetFixture,'same request can retry after atomic abort');
 assert.equal(balance(other,'A'),162);
 assert.deepEqual(inventory(other,'A').map(x=>x.id),[assetFixture]);
});
