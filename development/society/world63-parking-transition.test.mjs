import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {parkingTransition as action} from './world63-parking-transition.mjs';
const fixture=(who='a')=>({event:{eventId:'park-'+who,source:'verified-scene-motion-v1',type:'park',vehicleId:'vehicle-'+who,bayId:'demo-bay',seq:71,worldEpoch:'E-1',driverScope:who,verifiedHullClear:true,hullWithinBay:true},
 bay:{id:'demo-bay',active:true,worldEpoch:'E-1',permitsVehicle:true},title:{vehicleId:'vehicle-'+who,driverScope:who,worldEpoch:'E-1',active:true}});
test('real SQLite single writer and constraints accept one claim, same event replays without duplicating',t=>{
 const dir=mkdtempSync(join(tmpdir(),'parking-proof-'));const path=join(dir,'memory-test.sqlite');
 const a=new DatabaseSync(path),b=new DatabaseSync(path);
 t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true})});
 a.exec("CREATE TABLE bay_claims(epoch TEXT,bay TEXT,vehicle TEXT,scope TEXT,seq INT, UNIQUE(epoch,bay), UNIQUE(epoch,vehicle)); CREATE TABLE private_receipts(id TEXT PRIMARY KEY,body TEXT);");
 const aPlan=action(fixture()),bPlan=action(fixture('b'));
 const insert=(db,plan)=>{const {worldEpoch,bayId,vehicleId,driverScope,seq}=plan.claim;
  db.prepare("INSERT INTO bay_claims VALUES(?,?,?,?,?)").run(worldEpoch,bayId,vehicleId,driverScope,seq);
  db.prepare("INSERT INTO private_receipts VALUES(?,?)").run(plan.receipt.eventId,JSON.stringify(plan.receipt));
 };
 a.exec('BEGIN IMMEDIATE');insert(a,aPlan);
 assert.throws(()=>b.exec('BEGIN IMMEDIATE'),/locked/);a.exec('COMMIT');
 b.exec('BEGIN IMMEDIATE');assert.throws(()=>insert(b,bPlan),/UNIQUE/);b.exec('ROLLBACK');
 assert.equal(b.prepare('SELECT COUNT(*) n FROM bay_claims').get().n,1);
 assert.equal(b.prepare('SELECT COUNT(*) n FROM private_receipts').get().n,1);
 const prior=JSON.parse(b.prepare('SELECT body FROM private_receipts').get().body);
 assert.deepEqual(action({...fixture(),prior}),{ok:true,replay:true});
 assert.equal(action({...fixture(),atBay:aPlan.claim}).reason,'occupied')
});
test('expiry never frees a physical claim; only a newer verified departure releases, wrong epoch denied',()=>{
 const p=fixture(),atBay=action(p).claim;p.title.active=false;
 const event={...p.event,eventId:'left-a',type:'depart',seq:72};
 assert.equal(action({...p,event,atBay}).reason,'still-parked');
 assert.equal(action({...p,event:{...event,seq:71,hullBeyondBay:true},atBay}).reason,'still-parked');
 assert.equal(action({...p,event:{...event,hullBeyondBay:true,driverScope:'b'},atBay}).reason,'still-parked');
 assert.equal(action({...p,event:{...event,hullBeyondBay:true},atBay}).release.seq,71);
 assert.equal(action({...p,event:{...event,hullBeyondBay:true,worldEpoch:'E-2'},atBay}).reason,'bay-or-motion-unverified')
});
test('presence or incomplete simulation proof cannot supply authority, and plate is not a receipt field',()=>{
 const p=fixture();p.event.plate='private';assert.equal(Object.hasOwn(action(p).receipt,'plate'),false);
 assert.equal(action({...p,event:{...p.event,source:'presence'}}).reason,'unverified-event');
 assert.equal(action({...p,event:{...p.event,hullWithinBay:false}}).reason,'title-or-placement-unverified')
});
