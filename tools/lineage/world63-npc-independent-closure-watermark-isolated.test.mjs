import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';
import {makeIsolatedNpcLifeBoundary} from './world63-npc-life-boundary-isolated.mjs';
import {withIndependentClosedBirthWatermark} from './world63-npc-independent-closure-watermark-isolated.mjs';

test('authoritative independent high water rejects the coherent old database before the read begins',async t=>{
 const localDb=new DatabaseSync(':memory:'),authorityDb=new DatabaseSync(':memory:');
 t.after(()=>{localDb.close();authorityDb.close()});
 const worldId='isolated-pinned-world',epochId='isolated-pinned-epoch';
 const mode='isolated-independent-npc-closure-watermark-v1',scope='isolated-npc-life-candidate-read-v1';
 const local=openIsolatedBirthStorage(localDb,'isolated-npc-native-birth-storage-v1');
 localDb.exec(`
  CREATE TABLE isolated_npc_terminal(event PRIMARY KEY,cid,owner,generation,world_ms,cursor,world,epoch,kind,outcome,genuine_receipt,committed,type);
  INSERT INTO isolated_npc_terminal VALUES('fixture-ended','previous-npc','fixture-owner',4,2000,100,
   'isolated-pinned-world','isolated-pinned-epoch','npc','confirmed-death','fixture-terminal-receipt',1,'life.ended');
  INSERT INTO birth_world VALUES('isolated-pinned-world','isolated-pinned-epoch',2,100,2000);
  INSERT INTO birth_close VALUES('isolated-pinned-world','isolated-pinned-epoch',2,100,'fixture-prior-closure');
  INSERT INTO registrar_event VALUES
   ('receipt-101','isolated-pinned-world','isolated-pinned-epoch',101,'npc.birth.occurred','registrar-committed','first-npc','city-a',2010,'unassigned'),
   ('receipt-102','isolated-pinned-world','isolated-pinned-epoch',102,'npc.birth.occurred','registrar-committed','second-npc','city-b',2011,'unassigned');
 `);
 const persist=(eventId,expectedVersion,verifiedWorldMs)=>local.recordPreviouslyRegisteredBirth({eventId,worldId,epochId,expectedVersion,verifiedWorldMs});
 assert.equal(persist('receipt-101',2,2010).status,'recorded');
 assert.equal(persist('receipt-102',3,2011).status,'recorded');
 const args={worldId,epochId,after:100,limit:2048};
 const current=local.readClosedBirthWindow(args);
 assert.deepEqual([current.worldVersion,current.through,current.commitReceipt],[4,102,'receipt-102']);
 // A committed independent database row models the separate formal service in
 // rehearsal only. Its connection is not part of the local restore boundary.
 authorityDb.exec(`
  CREATE TABLE high_water(world TEXT PRIMARY KEY,epoch TEXT NOT NULL,version INTEGER NOT NULL,through_seq INTEGER NOT NULL,receipt TEXT NOT NULL);
  CREATE TRIGGER held_epoch_monotonic BEFORE UPDATE ON high_water WHEN NEW.epoch=OLD.epoch AND
   (NEW.version<OLD.version OR NEW.through_seq<OLD.through_seq OR
    (NEW.version=OLD.version AND (NEW.through_seq<>OLD.through_seq OR NEW.receipt<>OLD.receipt)))
   BEGIN SELECT RAISE(ABORT,'backward or inconsistent watermark'); END;
 `);
 const set=authorityDb.prepare('INSERT INTO high_water VALUES(?,?,?,?,?) ON CONFLICT(world) DO UPDATE SET epoch=excluded.epoch,version=excluded.version,through_seq=excluded.through_seq,receipt=excluded.receipt');
 authorityDb.exec('BEGIN IMMEDIATE');
 set.run(worldId,epochId,current.worldVersion,current.through,current.commitReceipt);
 authorityDb.exec('COMMIT');
 assert.throws(()=>set.run(worldId,epochId,3,101,'receipt-101'),/backward/);
 const fromAuthority=authorityDb.prepare('SELECT world AS worldId,epoch AS epochId,version AS worldVersion,through_seq AS through,receipt AS commitReceipt FROM high_water WHERE world=?');
 const readCurrentHighWatermark=world=>{const row=fromAuthority.get(world);return row&&{...row,authority:mode,committed:true}};
 const boundary=closedWindow=>makeIsolatedNpcLifeBoundary({db:localDb,scope,closedWindow,
   authorize:()=>({worldId,epochId,scope,kind:'isolated-lifecycle-reader'})});
 const protectedEntry=()=>boundary(withIndependentClosedBirthWatermark({mode,local,readCurrentHighWatermark}));
 const read=async endpoint=>{
  const r=await endpoint(new Request('http://127.0.0.1/__npc_qa/life-candidate?terminal=fixture-ended'));
  assert.equal(r.status,200);return r.json();
 };
 const positive=await read(protectedEntry());
 assert.equal(positive.nextCid,'first-npc');assert.equal(positive.birthSnapshot.through,102);

 // Fixture-only rollback to a completely internally consistent older snapshot.
 // Recreate the entry, so no old in-memory result participates in detecting it.
 localDb.exec(`
  BEGIN;
  DELETE FROM birth_event WHERE sequence=102;
  DELETE FROM birth_close WHERE version=4;
  UPDATE birth_world SET version=3,through=101,last_ms=2010;
  COMMIT;
 `);
 const internallyValidOldPage=local.readClosedBirthWindow(args);
 assert.deepEqual([internallyValidOldPage.worldVersion,internallyValidOldPage.through],[3,101]);
 assert.equal(local.verifyCommittedWindow(internallyValidOldPage),true);
 assert.equal((await read(boundary(local))).status,'candidate','old path itself cannot know this was an old snapshot');
 assert.deepEqual(await read(protectedEntry()),{status:'waiting',code:'birth-registrar-unavailable'});
 assert.equal(readCurrentHighWatermark(worldId).through,102);
});
