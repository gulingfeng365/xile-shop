import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';
import {makeIsolatedNpcLifeBoundary} from './world63-npc-life-boundary-isolated.mjs';

test('NPC preview does not use a frozen birth window after the committed head rolls back',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const worldId='isolated-clock-world',epochId='isolated-clock-epoch',scope='isolated-npc-life-candidate-read-v1';
 const storage=openIsolatedBirthStorage(db,'isolated-npc-native-birth-storage-v1');
 db.exec(`
  CREATE TABLE isolated_npc_terminal(event PRIMARY KEY,cid,owner,generation,world_ms,cursor,world,epoch,kind,outcome,genuine_receipt,committed,type);
  INSERT INTO isolated_npc_terminal VALUES('fixture-ended','retired-npc','fixture-owner',4,2000,100,
    'isolated-clock-world','isolated-clock-epoch','npc','confirmed-death','fixture-end-proof',1,'life.ended');
  INSERT INTO birth_world VALUES('isolated-clock-world','isolated-clock-epoch',2,100,2000);
  INSERT INTO birth_close VALUES('isolated-clock-world','isolated-clock-epoch',2,100,'prior-closure');
  INSERT INTO registrar_event VALUES
   ('proof-101','isolated-clock-world','isolated-clock-epoch',101,'npc.birth.occurred','registrar-committed','first-npc','city-one',2010,'unassigned'),
   ('proof-102','isolated-clock-world','isolated-clock-epoch',102,'npc.birth.occurred','registrar-committed','next-npc','city-two',2011,'unassigned');
 `);
 const persist=(eventId,expectedVersion,verifiedWorldMs)=>storage.recordPreviouslyRegisteredBirth({
  eventId,worldId,epochId,expectedVersion,verifiedWorldMs
 });
 const head=()=>db.prepare('SELECT version,through,last_ms FROM birth_world WHERE world=? AND epoch=?').get(worldId,epochId);
 const prior=head();
 assert.equal(persist('proof-101',2,2009).code,'unconfirmed-original-birth','authoritative time fell below the observed occurrence');
 assert.deepEqual(head(),prior);assert.equal(db.prepare('SELECT count(*) AS n FROM birth_event').get().n,0);
 assert.equal(persist('proof-101',2,2010).status,'recorded');
 assert.equal(persist('proof-102',3,2011).status,'recorded');
 const completed=head();assert.deepEqual(Object.values(completed),[4,102,2011]);
 let replayOldHead=false,captured;
 const preview=makeIsolatedNpcLifeBoundary({db,scope,
  authorize:()=>({scope,worldId,epochId,kind:'isolated-lifecycle-reader'}),
  closedWindow:{readClosedBirthWindow:storage.readClosedBirthWindow,
   verifyCommittedWindow(page){
    captured=page;
    if(replayOldHead){
     // Fixture-only simulated head rewind after taking the page, before using it.
     db.prepare('UPDATE birth_world SET version=3,through=101,last_ms=2010 WHERE world=? AND epoch=?').run(worldId,epochId);
    }
    return storage.verifyCommittedWindow(page);
   }}
 });
 const read=async()=>{
  const r=await preview(new Request('http://127.0.0.1/__npc_qa/life-candidate?terminal=fixture-ended'));
  assert.equal(r.status,200);return r.json();
 };
 assert.equal((await read()).nextCid,'first-npc');assert.equal(captured.through,102);
 replayOldHead=true;
 assert.deepEqual(await read(),{status:'waiting',code:'birth-window-unverified'});
 assert.equal(captured.through,102);assert.deepEqual(Object.values(head()),[3,101,2010]);
 assert.equal(db.prepare('SELECT count(*) AS n FROM registrar_event').get().n,2,'no source receipt was lost or promoted');
});
