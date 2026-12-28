import test from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {principalMigrationDDL,emptyPrincipalRollbackDDL,freshPrincipalMealSchema,emptyMealSchemaRollback} from './world63-formal-npc-economy-principal.mjs';
const get=p=>readFileSync(new URL(p,import.meta.url),'utf8'),orig=['users','sessions','wallet_ledger','orders','order_items','bank_accounts','bank_events','bank_credit_cards','bank_credit_events','bank_loans','bank_loan_payments','bank_debit_purchases','wallet_deductions','society_receipts','society_entities','society_world'];
const ddl=JSON.parse(get('./evidence/appointment-r602-actual-ddl.json'));
const hashedRows=db=>Object.fromEntries(orig.map(n=>[n,db.prepare('SELECT * FROM '+n+' ORDER BY rowid').all().map(r=>{const x={...r};delete x.npc_principal_key;return x})]));
function install(db,sql){db.exec('BEGIN');try{for(const s of sql)db.exec(s);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
test('actual SQLite backup and restoration of original users, cards, loans, wallet and journal before and after empty migration',async t=>{
 const temp=mkdtempSync(join(tmpdir(),'npc-bank-isolated-'));t.after(()=>rmSync(temp,{recursive:true,force:true}));const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec('PRAGMA foreign_keys=ON');
 db.exec(get('../../database/schema.sql'));for(const n of ['youdan-bank','youdan-credit','youdan-loans','youdan-debit-checkout','wallet-deductions','city2d-society'])db.exec(get('../../database/migrations/'+n+'.sql'));
 for(const a of ddl)if(a.type==='table'&&!db.prepare('SELECT 1 FROM sqlite_master WHERE name=?').get(a.name))db.exec(a.sql);
 db.exec(`INSERT INTO users VALUES('old','old','','',200,''); INSERT INTO users VALUES('admin','admin','','',20,''); INSERT INTO users VALUES('cascade','cascade','','',0,'');
 INSERT INTO sessions VALUES('old-session','old','never',''); INSERT INTO bank_accounts VALUES('old',100,'fixture-old-card',0,''); INSERT INTO bank_accounts VALUES('cascade',0,'fixture-cascade-card',0,'');
 INSERT INTO bank_events VALUES('old','deposit1','deposit',20,''); INSERT INTO bank_events VALUES('cascade','open1','open',0,'');
 INSERT INTO wallet_ledger VALUES('welcome','old',100,'welcome','account','fixture','');
 INSERT INTO bank_credit_cards VALUES('old','1234',0,20,''); INSERT INTO bank_credit_events VALUES('old','credit-test','purchase',7,'');
 INSERT INTO bank_loans VALUES('loan','old','loan1',50,4,1200,'',NULL,0); INSERT INTO bank_loan_payments VALUES('old','pay1','loan',5,0,'');
 INSERT INTO wallet_deductions VALUES('deduct','old','admin',2,'fixture','');
 INSERT INTO orders VALUES('order1','old','one',4,''); INSERT INTO order_items VALUES('item1','order1','sku','fixture',4,1,4);
 INSERT INTO bank_debit_purchases VALUES('order1','old',4,'');
 INSERT INTO society_world VALUES(1,0,'{"format":2,"now":1,"tick":1}');
 INSERT INTO society_receipts VALUES('old','old-fee','fixture',-3,1,1); UPDATE society_world SET version=1;
 INSERT INTO society_entities VALUES('people','old',1,'{"homeRevision":0}');`);
 const old=hashedRows(db),file=join(temp,'before.sqlite');await backup(db,file);
 const restored=new DatabaseSync(file,{readOnly:true});assert.deepEqual(hashedRows(restored),old);assert.equal(restored.prepare('PRAGMA quick_check').get().quick_check,'ok');restored.close();
 install(db,principalMigrationDDL);assert.deepEqual(hashedRows(db),old);assert.equal(db.prepare("PRAGMA foreign_key_list('bank_accounts')").all().find(x=>x.from==='user_id').table,'users');assert.equal(db.prepare("PRAGMA foreign_key_list('bank_events')").all()[0].table,'bank_accounts');assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 install(db,emptyPrincipalRollbackDDL);assert.deepEqual(hashedRows(db),old);assert.equal(db.prepare("PRAGMA table_info('bank_accounts')").all().length,5);assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 install(db,freshPrincipalMealSchema());
 install(db,emptyMealSchemaRollback());
 assert.deepEqual(hashedRows(db),old);
 assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'npc_meal_%'").get().n,0);
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 // Deliberate preexisting reserved key: transaction fails without new DDL.
 db.prepare("INSERT INTO users VALUES(?,?,?,?,?,?)").run('npc-economy:reserved','legacy-collision','','',0,'');
 assert.throws(()=>install(db,principalMigrationDDL));assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='society_npc_economic_principals'").get().n,0);
 db.prepare("DELETE FROM users WHERE id=?").run('npc-economy:reserved');assert.deepEqual(hashedRows(db),old);install(db,principalMigrationDDL);
 // Ordinary original bank debit/credit/loan events use unchanged user FK and balances.
 db.exec(`INSERT INTO bank_events VALUES('old','withdraw1','withdraw',10,''); INSERT INTO bank_credit_events VALUES('old','repay1','repay',2,''); INSERT INTO bank_loan_payments VALUES('old','pay2','loan',3,0,''); INSERT INTO bank_debit_purchases VALUES('order2','old',5,''); DELETE FROM users WHERE id='cascade';`);
 assert.equal(db.prepare("SELECT balance FROM users WHERE id='old'").get().balance,old.users.find(x=>x.id==='old').balance+10-2-3);
 assert.equal(db.prepare("SELECT debt FROM bank_credit_cards WHERE user_id='old'").get().debt,5);
 assert.equal(db.prepare("SELECT paid FROM bank_loans WHERE id='loan'").get().paid,8);
 assert.equal(db.prepare("SELECT deposit FROM bank_accounts WHERE user_id='old'").get().deposit,old.bank_accounts.find(x=>x.user_id==='old').deposit-10-5);
 assert.equal(db.prepare("SELECT count(*) n FROM bank_accounts WHERE user_id='cascade'").get().n,0);assert.equal(db.prepare("SELECT count(*) n FROM bank_events WHERE user_id='cascade'").get().n,0);
 assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 t.diagnostic(JSON.stringify({nativeSqliteBackupRestore:true,oldUserSessionWalletCardLoanDebitReceiptsPreserved:true,emptyMigrationRollbackExactRows:true,collisionAtomicRollback:true,originalUserCascadePreserved:true,productionWrites:0}));
});
