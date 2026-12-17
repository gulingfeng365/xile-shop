import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {planParkingRetirement as plan} from './world63-parking-retirement.mjs';
const data=()=>({
 claim:{worldEpoch:'E',vehicleId:'v',bayId:'b',seq:8},
 custody:{authorized:true,worldEpoch:'E',vehicleId:'v',disposition:'retired',depotId:'depot-a'},
 proof:{eventId:'e',worldEpoch:'E',vehicleId:'v',bayId:'b',motionSequence:10,occupancySequence:8,
   disposition:'retired',source:'authoritative-motion-v1',hullBeyondBay:true,priorHullVerified:true,plate:'private'}
});
test('physical removal or licensed depot check-in needed; expiry or new occupant does not release',()=>{
 const a=data();const proof=plan(a);
 assert.equal(proof.ok,true);assert.ok(!Object.hasOwn(proof.receipt,'plate'));
 assert.deepEqual(plan({...a,prior:proof.receipt}),{ok:true,replay:true});
 assert.equal(plan({...a,proof:{...a.proof,source:'lease-expiry'}}).reason,'not-physically-removed');
 assert.equal(plan({...a,proof:{...a.proof,hullBeyondBay:false}}).reason,'not-physically-removed');
 assert.equal(plan({...a,custody:{...a.custody,authorized:false}}).reason,'no-authorized-custodian');
 const depot={...a.proof,source:'authoritative-depot-check-in-v1',depotId:'depot-a',vehicleUniquelyScanned:true,oldBayClearVerified:true};
 assert.equal(plan({...a,proof:depot}).ok,true);
 assert.equal(plan({...a,proof:{...depot,oldBayClearVerified:false}}).reason,'not-physically-removed');
 assert.equal(plan({...a,claim:{...a.claim,seq:11}}).reason,'stale-claim');
});
test('commit CAS cannot remove new occupant, and a receipt failure rolls deletion back',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("CREATE TABLE occupied(epoch TEXT,bay TEXT,vehicle TEXT,seq INT,PRIMARY KEY(epoch,bay)); CREATE TABLE private_receipt(id TEXT PRIMARY KEY); INSERT INTO occupied VALUES('E','b','v',8);");
 const {release,receipt}=plan(data());
 function commit(){
  db.exec('BEGIN IMMEDIATE');
  try{
   assert.equal(db.prepare('DELETE FROM occupied WHERE epoch=? AND bay=? AND vehicle=? AND seq=?')
    .run(release.worldEpoch,release.bayId,release.vehicleId,release.seq).changes,1,'claim replaced');
   db.prepare('INSERT INTO private_receipt VALUES(?)').run(receipt.eventId);db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 db.exec("INSERT INTO private_receipt VALUES('e')");
 assert.throws(commit,/UNIQUE/);assert.equal(db.prepare('SELECT count(*) n FROM occupied').get().n,1);
 db.exec("DELETE FROM private_receipt; UPDATE occupied SET vehicle='other',seq=20");
 assert.throws(commit,/claim replaced/);assert.equal(db.prepare('SELECT vehicle FROM occupied').get().vehicle,'other');
 db.exec("UPDATE occupied SET vehicle='v',seq=8");commit();
 assert.equal(db.prepare('SELECT count(*) n FROM occupied').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM private_receipt').get().n,1)
});
