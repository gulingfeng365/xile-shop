import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {makeIsolatedNpcClaims} from './world63-npc-lineage-single-claim-isolated.mjs';

function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const settleA=makeIsolatedNpcClaims(db,'npc-lineage-ephemeral-v1');
 const settleB=makeIsolatedNpcClaims(db,'npc-lineage-ephemeral-v1');
 db.exec(`INSERT INTO npc_lineage_cursor VALUES(1,4,102);
   INSERT INTO npc_lineage_terminal VALUES ('life-a','npc-a','old-a',1,7000,100),('life-b','npc-b','old-b',3,7000,100);
   INSERT INTO npc_lineage_birth VALUES (101,'born-first',7000,'npc','available','unassigned'),
    (102,'born-next',7100,'npc','available','unassigned');`);
 const snapshot=()=>JSON.parse(JSON.stringify({
  version:db.prepare('SELECT version FROM npc_lineage_cursor').get().version,
  births:db.prepare('SELECT cid,state,custody FROM npc_lineage_birth ORDER BY sequence').all(),
  claims:db.prepare('SELECT event,owner,next_cid,generation FROM npc_lineage_claim ORDER BY event').all()
 }));
 return {db,settleA,settleB,snapshot};
}
test('replaying original receipt does not consume the next birth; stale competitor must re-read',t=>{
 const {settleA,settleB,snapshot}=fixture(t);
 const a=settleA('life-a',4);
 assert.equal(a.status,'recorded');
 assert.equal(a.nextCid,'born-first');
 assert.equal(a.generation,2);
 const afterFirst=snapshot();
 assert.deepEqual(settleA('life-a',4),{status:'already-recorded',ownerId:'npc-a',eventId:'life-a',nextCid:'born-first'});
 assert.deepEqual(settleB('life-b',4),{status:'waiting',code:'stale-birth-version'});
 assert.deepEqual(snapshot(),afterFirst);
 const b=settleB('life-b',5);
 assert.equal(b.status,'recorded');
 assert.equal(b.nextCid,'born-next');
 assert.equal(b.generation,4);
 const afterBoth=snapshot();
 assert.equal(afterBoth.version,6);
 assert.deepEqual(afterBoth.births.map(x=>x.custody),['npc-a','npc-b']);
 assert.equal(new Set(afterBoth.claims.map(c=>c.next_cid)).size,2);
 assert.equal(settleB('life-b',6).status,'already-recorded');
 assert.deepEqual(snapshot(),afterBoth);
});
test('receipt failure rolls back both birth custody and version; only an eligible retry may record',t=>{
 const {db,settleA,settleB,snapshot}=fixture(t),start=snapshot();
 db.exec("CREATE TEMP TRIGGER receipt_fail BEFORE INSERT ON npc_lineage_claim BEGIN SELECT RAISE(ABORT,'fixture receipt unavailable'); END");
 assert.throws(()=>settleA('life-a',4),/fixture receipt unavailable/);
 assert.deepEqual(snapshot(),start);
 db.exec('DROP TRIGGER receipt_fail');
 assert.equal(settleA('life-a',4).nextCid,'born-first');
 assert.equal(settleB('life-b',4).code,'stale-birth-version');
 assert.equal(snapshot().claims.length,1);
});
