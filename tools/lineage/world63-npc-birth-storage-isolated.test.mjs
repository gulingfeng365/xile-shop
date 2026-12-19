import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';
import {makeIsolatedNpcBirthReader} from './world63-npc-original-birth-reader-isolated.mjs';

const worldId='synthetic-npc-world',epochId='synthetic-npc-epoch';
const terminal={eventId:'synthetic-ended',state:'confirmed-death',actorKind:'npc',ownerId:'synthetic-actor',
 cid:'synthetic-original',generation:4,worldMs:1100,birthCursor:100,worldId,epochId};
const input={terminal,worldId,epochId};
const ask=(eventId,expectedVersion)=>({eventId,expectedVersion,worldId,epochId,verifiedWorldMs:1300});
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const domain=openIsolatedBirthStorage(db,'isolated-npc-native-birth-storage-v1');
 // Every identity and event below is synthetic fixture data, never sourced from production.
 db.exec(`INSERT INTO birth_world VALUES('synthetic-npc-world','synthetic-npc-epoch',2,100,1100);
   INSERT INTO birth_close VALUES('synthetic-npc-world','synthetic-npc-epoch',2,100,'synthetic-empty-genesis');
   INSERT INTO registrar_event VALUES
    ('synthetic-source-a','synthetic-npc-world','synthetic-npc-epoch',101,'npc.birth.occurred','registrar-committed','synthetic-npc-a','synthetic-city-a',1200,'unassigned'),
    ('synthetic-source-b','synthetic-npc-world','synthetic-npc-epoch',102,'npc.birth.occurred','registrar-committed','synthetic-npc-b','synthetic-city-b',1200,'unassigned'),
    ('synthetic-role-created','synthetic-npc-world','synthetic-npc-epoch',103,'player.role.created','registrar-committed','synthetic-signed-in','synthetic-city-a',1201,'synthetic-player'),
    ('synthetic-future','synthetic-npc-world','synthetic-npc-epoch',104,'npc.birth.occurred','registrar-committed','synthetic-future-npc','synthetic-city-a',1600,'unassigned');`);
 const read=makeIsolatedNpcBirthReader({mode:'npc-birth-receipts-readonly-isolated-v1',...domain});
 const changes=()=>db.prepare('SELECT total_changes() AS n').get().n;
 const state=()=>JSON.parse(JSON.stringify({head:db.prepare('SELECT * FROM birth_world').get(),lost:db.prepare('SELECT count(*) AS n FROM birth_event').get().n,
   receipts:db.prepare('SELECT count(*) AS n FROM birth_close').get().n}));
 return {db,domain,read,changes,state};
}
test('committed source → world sequencing → durable receipt → closed snapshot → original reader',async t=>{
 const f=fixture(t);
 const record=f.domain.recordPreviouslyRegisteredBirth,initial=f.state();
 assert.equal((await f.read(input)).code,'no-eligible-birth');
 assert.equal(record(ask('synthetic-source-b',2)).code,'birth-cursor-gap');
 assert.equal(record(ask('synthetic-role-created',2)).code,'unconfirmed-original-birth');
 assert.equal(record(ask('synthetic-future',2)).code,'unconfirmed-original-birth');
 assert.deepEqual(f.state(),initial);
 const a=record(ask('synthetic-source-a',2));
 assert.deepEqual(a,{status:'recorded',receipt:'synthetic-source-a',sequence:101,version:3,cid:'synthetic-npc-a'});
 const afterA=f.state(),writes=f.changes();
 assert.equal(record(ask('synthetic-source-a',2)).status,'already-recorded');
 assert.deepEqual(f.state(),afterA);
 assert.equal(f.changes(),writes);
 const b=record(ask('synthetic-source-b',3));assert.equal(b.sequence,102);
 const s=f.domain.readClosedBirthWindow({worldId,epochId,after:100,limit:4});
 assert.equal(s.commitReceipt,b.receipt);assert.equal(f.domain.verifyCommittedWindow(s),true);
 assert.deepEqual(s.rows.map(r=>r.receiptId),['synthetic-source-a','synthetic-source-b']);
 const changes=f.changes();
 const result=await f.read(input);
 assert.equal(result.nextCid,'synthetic-npc-a');assert.equal(result.birthSnapshot.worldVersion,4);
 assert.equal(f.changes(),changes);
});
test('failure to record the closing receipt rolls back the birth and world version together',async t=>{
 const f=fixture(t),initial=f.state();
 f.db.exec("CREATE TEMP TRIGGER fail_close BEFORE INSERT ON birth_close BEGIN SELECT RAISE(ABORT,'fixture closing receipt failure'); END");
 assert.throws(()=>f.domain.recordPreviouslyRegisteredBirth(ask('synthetic-source-a',2)),/fixture closing receipt failure/);
 assert.deepEqual(f.state(),initial);
 assert.equal((await f.read(input)).code,'no-eligible-birth');
});
