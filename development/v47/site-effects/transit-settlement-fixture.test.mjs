import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {makeD1TransitFareReader} from './transit-quote-reader.mjs';

const read=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');
const worker=read('../../../site/_worker.js');
const accountSchema=read('../../../database/schema.sql');
const transitSchema=read('../../v44/transit/transit.sql');
const pricesSchema=read('./transit-pricing.sql');
const gate=read('./transit-admission-gate.sql');
const admit=worker.match(/const admit=db\.prepare\(`(INSERT INTO xile_transit_ticket[^`]+)`\)/)[1];
const seats=worker.match(/const seats=db\.prepare\(`(INSERT INTO xile_transit_seat[^`]+)`\)/)[1];
const scope='xile-local';
const first={id:'Y1@1000000',line:'Y1',from:'bus',to:'sq',departure:1000000,arrival:1200000,seats:1};
const second={id:'S1@1500000',line:'S1',from:'sq',to:'nw',departure:1500000,arrival:1700000,seats:1};
const route=[first,second];
const other=[{...first,id:'Y2@1000000',line:'Y2'}];
const bindNumbered=args=>Object.fromEntries(args.map((a,i)=>[(i+1).toString(),a]));

function memory(t){const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('PRAGMA foreign_keys=ON; PRAGMA temp_store=MEMORY;'); return db;
}
function market(db){
 db.exec(`CREATE TABLE fixture_clock(now INTEGER NOT NULL);
 INSERT INTO fixture_clock VALUES(90);
 CREATE VIEW xile_world_now AS SELECT now AS world_ms FROM fixture_clock;`);
 db.exec(transitSchema);
 db.exec(pricesSchema);
}
function snapshotAdapter(db){
 return {prepare:sql=>({bind:(...args)=>({all:async()=>({results:db.prepare(sql).all(bindNumbered(args))})})})};
}
function account(db,id,balance){
 db.prepare("INSERT INTO users VALUES(?,?, 'fixture', 'fixture', ?, 'fixture-no-login')").run(id,id,balance);
}

test('current source binds transit and original fictional wallet to separate databases',t=>{
 const transit=worker.slice(worker.indexOf('async function worldTransit('),worker.indexOf('// api/assembly.js'));
 assert.match(transit,/const db=env\.XILE_WORLD_DB;/);
 const checkout=worker.slice(worker.indexOf('const db=env.XILE_DB, discounted='),worker.indexOf('// api/orders.js'));
 assert.match(checkout,/const db=env\.XILE_DB/);
 assert.match(checkout,/UPDATE users SET balance = balance - \?/);
 assert.match(checkout,/INSERT INTO wallet_ledger/);
 assert.match(checkout,/await db\.batch\(statements\)/);
 const world=memory(t),accounts=memory(t);
 market(world);accounts.exec(accountSchema);
 assert.throws(()=>world.prepare('UPDATE users SET balance=0'),/no such table: users/);
 assert.throws(()=>accounts.prepare('SELECT * FROM xile_transit_ticket'),/no such table: xile_transit_ticket/);
});

// This function exists exclusively inside a test and accepts only a test DB.
// An authorized route adapter must first resolve the account and ordered
// schedule legs. Its immutable quote is server-side, never an input amount.
// Deliberately reproduces the conditional debit and receipt in the existing
// fictional checkout, but never pretends those two real databases co-locate.
function settle(db,{id,owner,requestId,legs,shown}){
 db.exec('BEGIN IMMEDIATE');
 try{
  const old=db.prepare(`SELECT t.id,t.request_id,t.route_json,r.total_minor
    FROM xile_transit_ticket t LEFT JOIN xile_transit_fare_receipt_v1 r ON r.ticket=t.id
    WHERE t.owner=? AND (t.request_id=? OR t.cancel_id=?) LIMIT 1`).get(owner,requestId,requestId);
  let result;
  if(old){
   const equal=old.request_id===requestId&&JSON.stringify(JSON.parse(old.route_json).map(l=>l.id))===JSON.stringify(legs.map(l=>l.id));
   result=equal?{status:'replayed',ticket:old.id,totalMinor:old.total_minor}:{status:'request-conflict'};
  }else if(!shown?.quote) result={status:'quote-unavailable'};
  else{
   const q=shown.quote;
   const args=[id,owner,requestId,JSON.stringify(legs),legs[0].from,legs.at(-1).to,legs[0].departure,legs.at(-1).arrival,
    shown.worldNowMs,q.scope,q.tariffId,q.tariffRevision,q.baseMinor,q.multiplierBp,q.totalMinor,q.executionDigest];
   // Recheck clock, route capacity, tariff revision, and effective cabinet
   // multiplier in the same INSERT that either creates this ticket or does not.
   const created=db.prepare(admit+'\n'+gate).run(bindNumbered(args)).changes===1;
   if(!created) result={status:'not-admitted'};
   else{
    const reserved=db.prepare(seats).run(id);
    if(reserved.changes!==legs.length)throw Error('fixture-seats-incomplete');
    if(q.totalMinor>0){
     const debit=db.prepare(`UPDATE users SET balance=balance-?1 WHERE id=?2 AND balance>=?1
       AND EXISTS(SELECT 1 FROM xile_transit_ticket WHERE id=?3 AND owner=?2) RETURNING balance`).get(
       bindNumbered([q.totalMinor,owner,id]));
     if(!debit){db.exec('ROLLBACK');return {status:'insufficient-wallet'};}
     db.prepare(`INSERT INTO wallet_ledger(id,user_id,amount,kind,reference_id,description,created_at)
       SELECT ?,?,?,'purchase',?,'隔离票价验证',CAST(created_ms AS TEXT) FROM xile_transit_ticket WHERE id=?`)
       .run('debit:'+id,owner,-q.totalMinor,id,id);
    }
    db.prepare(`INSERT INTO xile_transit_fare_receipt_v1
      SELECT id,?,?,?,?,?,?,?,created_ms FROM xile_transit_ticket WHERE id=?`).run(
      q.quoteId,q.tariffId,q.tariffRevision,q.executionDigest,q.baseMinor,q.multiplierBp,q.totalMinor,id);
    result={status:'reserved',ticket:id,totalMinor:q.totalMinor};
   }
  }
  db.exec('COMMIT');return result;
 }catch(err){db.exec('ROLLBACK');throw err;}
}

test('hypothetical same-database wallet, original seats and price receipt commit or roll back together',async t=>{
 const db=memory(t);
 db.exec(accountSchema);market(db); // fixture only: NOT the live binding architecture.
 for(const [id,balance] of [['valid',30],['poor',22],['full',50],['legacy',50],['late',50]])account(db,id,balance);
 const at=now=>db.prepare('UPDATE fixture_clock SET now=?').run(now);
 const wallet=id=>db.prepare('SELECT balance FROM users WHERE id=?').get(id).balance;
 const seatCount=()=>db.prepare('SELECT count(*) n FROM xile_transit_seat').get().n;
 const count=table=>db.prepare('SELECT count(*) n FROM '+table).get().n;
 const fare=makeD1TransitFareReader(snapshotAdapter(db));
 const quote=legs=>fare({scope,legs});
 const reserve=(id,owner,shown,legs=route,requestId='request-'+owner)=>settle(db,{id,owner,shown,legs,requestId});
 assert.equal((await quote(route)).status,'tariff-unavailable');
 assert.deepEqual(reserve('missing','valid',await quote(route)),{status:'quote-unavailable'});
 assert.equal(seatCount(),0);assert.equal(wallet('valid'),30);
 // The existing free path holds a different departure and writes NO fare row.
 const free={...second,id:'S2@1500000',line:'S2',from:'bus',to:'dh'};
 assert.equal(db.prepare(admit).run(bindNumbered(['historic-free','legacy','request-legacy',JSON.stringify([free]),
  free.from,free.to,free.departure,free.arrival,90])).changes,1);
 assert.equal(db.prepare(seats).run('historic-free').changes,1);

 db.prepare('INSERT INTO xile_transit_fare_tariff_v1 VALUES(?,?,?,?,?,?,?)').run(scope,'fixture-approved','r1',
  'a'.repeat(64),0,10000,JSON.stringify({Y1:15,S1:10,Y2:15,S2:25}));
 // This joined-money test uses the same verified-effect SQL table, inserting a
 // synthetic fixture only. Actual signature→SQLite verification already has
 // its own acceptance in transit-quote-reader.test.mjs.
 const digest='d'.repeat(64);
 db.prepare('INSERT INTO xile_verified_site_effect_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
  'fixture-execution',digest,'b'.repeat(64),'c'.repeat(64),scope,'transit.fare.multiplier.v1',
  9000,100,200,30,'operator-revenue-waiver',0,'e'.repeat(64));
 const old=await quote(route);
 assert.equal(old.quote.totalMinor,25);assert.equal(old.policyPhase,'scheduled');
 at(100);
 const discount=await quote(route);
 assert.equal(discount.quote.totalMinor,23);assert.equal(discount.policyPhase,'active');
 assert.deepEqual(reserve('stale','valid',old),{status:'not-admitted'});
 assert.deepEqual(reserve('poor','poor',discount),{status:'insufficient-wallet'});
 assert.equal(seatCount(),1);assert.equal(count('wallet_ledger'),0);
 assert.equal(wallet('poor'),22);
 assert.equal(count('xile_transit_ticket'),1);

 db.exec(`CREATE TEMP TRIGGER fail_fare_receipt BEFORE INSERT ON xile_transit_fare_receipt_v1
   BEGIN SELECT RAISE(ABORT,'test-fare-receipt-write-failed'); END`);
 assert.throws(()=>reserve('interrupted','valid',discount),/test-fare-receipt-write-failed/);
 assert.equal(seatCount(),1);assert.equal(count('wallet_ledger'),0);assert.equal(wallet('valid'),30);
 db.exec('DROP TRIGGER fail_fare_receipt');

 assert.deepEqual(reserve('paid','valid',discount),{status:'reserved',ticket:'paid',totalMinor:23});
 assert.equal(wallet('valid'),7);assert.equal(seatCount(),3);
 assert.deepEqual(db.prepare("SELECT capacity,seat FROM xile_transit_seat WHERE ticket='paid' ORDER BY seq").all().map(s=>[s.capacity,s.seat]),[[1,1],[1,1]]);
 assert.equal(db.prepare("SELECT amount FROM wallet_ledger WHERE reference_id='paid'").get().amount,-23);
 assert.equal(db.prepare("SELECT execution_digest FROM xile_transit_fare_receipt_v1 WHERE ticket='paid'").get().execution_digest,digest);
 assert.deepEqual(reserve('full','full',discount),{status:'not-admitted'});assert.equal(wallet('full'),50);
 // The first leg of this alternate route has a free seat; its second is full.
 // Admission must not leak a first-leg seat or split off a wallet operation.
 const alternate=[other[0],second];
 assert.deepEqual(reserve('second-full','full',await quote(alternate),alternate),{status:'not-admitted'});
 assert.equal(db.prepare('SELECT count(*) n FROM xile_transit_seat WHERE service=?').get(other[0].id).n,0);
 assert.equal(wallet('full'),50);
 assert.deepEqual(reserve('historic-retry','legacy',await quote([free]),[free]),
  {status:'replayed',ticket:'historic-free',totalMinor:null});
 assert.equal(wallet('legacy'),50);
 assert.equal(db.prepare("SELECT 1 FROM xile_transit_fare_receipt_v1 WHERE ticket='historic-free'").get(),undefined);

 at(199);const timeLimitedAlternate=await quote(other);
 at(200);
 assert.deepEqual(reserve('retry','valid',await quote(route)),{status:'replayed',ticket:'paid',totalMinor:23});
 assert.deepEqual(reserve('different','valid',await quote(other),other),{status:'request-conflict'});
 assert.deepEqual(reserve('expired-quote','late',timeLimitedAlternate,other),
  {status:'not-admitted'});
 assert.equal(wallet('late'),50);
 assert.equal(count('wallet_ledger'),1);assert.equal(count('xile_transit_fare_receipt_v1'),1);
 assert.equal(count('xile_transit_ticket'),2);assert.equal(seatCount(),3);
});
