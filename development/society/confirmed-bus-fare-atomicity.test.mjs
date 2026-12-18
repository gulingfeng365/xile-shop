import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';

// Integration boundary only, not an implementation of paid bus boarding.
// No fare or seat authority is wired up at this baseline. The synthetic debit
// below exists only to exercise the actual world-state and bank SQL together.
const sqlFiles=['schema','migrations/youdan-bank','migrations/city2d-society','migrations/world63-confirmed-bus-rides'];
const initial=2000, syntheticDebit=17, worldMs=10000;
function open(){
 const db=new DatabaseSync(':memory:');
 for(const name of sqlFiles)db.exec(readFileSync(new URL('../../database/'+name+'.sql',import.meta.url),'utf8'));
 for(const uid of ['board-fixture-a','board-fixture-b']){
  db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(uid,uid);
  db.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')").run(uid,initial,uid);
 }
 db.prepare("INSERT INTO society_world(singleton,version,body) VALUES(1,0,'{}')").run();
 return db
}

test('late confirmed-seat conflict rolls back the real bank delta, receipt and world head',t=>{
 const db=open();t.after(()=>db.close());
 const actor='board-fixture-a',other='board-fixture-b';
 const addSeat=db.prepare(`INSERT INTO world63_confirmed_bus_rides
  (lease_id,boarding_receipt,uid,generation,world_epoch,topology_version,route_key,cycle,from_stop,to_stop,
   boarded_world_ms,arrival_phase,curb_x,curb_y)
  VALUES(?,?,?,1,'fixture-world','fixture-topology','apricot-north-bus:06',3,'from','to',?,300,1,2)`);
 const addDebit=db.prepare(`INSERT INTO society_receipts (actor,request_id,command,delta,version,world_ms)
  VALUES(?,?,? ,?,?,?)`);
 const advance=db.prepare("UPDATE society_world SET version=? WHERE singleton=1 AND version=?");
 const deposit=uid=>db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(uid).deposit;
 const head=()=>db.prepare("SELECT version FROM society_world WHERE singleton=1").get().version;
 const fares=()=>db.prepare("SELECT actor,request_id,delta FROM society_receipts WHERE delta!=0 ORDER BY version").all()
  .map(q=>[q.actor,q.request_id,q.delta]);
 const seats=()=>db.prepare("SELECT uid,lease_id FROM world63_confirmed_bus_rides ORDER BY lease_id").all()
  .map(q=>[q.uid,q.lease_id]);
 function attemptedAtomicWrite(uid,request,lease,boardProof,version){
  const before=deposit(uid);
  db.exec('BEGIN IMMEDIATE');
  try{
   addDebit.run(uid,request,'synthetic-fare-only',-syntheticDebit,version,worldMs);
   assert.equal(advance.run(version,version-1).changes,1);
   assert.equal(deposit(uid),before-syntheticDebit,'real debit trigger has already executed inside the batch');
   addSeat.run(lease,boardProof,uid,worldMs);
   db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 attemptedAtomicWrite(actor,'charge-a','seat-a','proof-a',1);
 assert.deepEqual(fares(),[[actor,'charge-a',-syntheticDebit]]);
 assert.deepEqual(seats(),[[actor,'seat-a']]);
 assert.equal(deposit(actor),initial-syntheticDebit);
 // A refresh can carry a different request ID but must not create a second active seat.
 assert.throws(()=>attemptedAtomicWrite(actor,'charge-a-refresh','seat-a-refresh','different-proof-a',2),
  /UNIQUE constraint failed: world63_confirmed_bus_rides.uid, world63_confirmed_bus_rides.generation, world63_confirmed_bus_rides.world_epoch/);
 assert.equal(deposit(actor),initial-syntheticDebit);
 assert.equal(head(),1);
 assert.deepEqual(fares(),[[actor,'charge-a',-syntheticDebit]]);
 // A conflict late in the second transaction must not leave a charge even
 // for a different account. This is a database invariant, not actor admission.
 assert.throws(()=>attemptedAtomicWrite(other,'charge-b','seat-b','proof-a',2),/UNIQUE constraint failed: world63_confirmed_bus_rides.boarding_receipt/);
 assert.equal(deposit(actor),initial-syntheticDebit);
 assert.equal(deposit(other),initial);
 assert.equal(head(),1);
 assert.deepEqual(fares(),[[actor,'charge-a',-syntheticDebit]]);
 assert.deepEqual(seats(),[[actor,'seat-a']]);
});
