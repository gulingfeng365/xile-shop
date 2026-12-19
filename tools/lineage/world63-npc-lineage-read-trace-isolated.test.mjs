import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {makeIsolatedNpcClaims} from './world63-npc-lineage-single-claim-isolated.mjs';
import {makeIsolatedNpcBirthReader} from './world63-npc-original-birth-reader-isolated.mjs';
import {traceIsolatedNpcBirth} from './world63-npc-lineage-read-trace-isolated.mjs';

const worldId='synthetic-isolated-world',epochId='synthetic-isolated-epoch';
const terminal={state:'confirmed-death',eventId:'synthetic-ended',cid:'synthetic-prior',actorKind:'npc',
 ownerId:'synthetic-owner',generation:2,worldMs:1700,birthCursor:100,worldId,epochId};
const input={terminal,worldId,epochId};

function fixtures(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const settle=makeIsolatedNpcClaims(db,'npc-lineage-ephemeral-v1');
 // Entirely synthetic isolated registrar receipts, not live World63 people or births.
 db.exec(`INSERT INTO npc_lineage_cursor VALUES(1,9,103);
   INSERT INTO npc_lineage_terminal VALUES('synthetic-ended','synthetic-owner','synthetic-prior',2,1700,100);
   INSERT INTO npc_lineage_birth VALUES(101,'synthetic-owned',1700,'npc','claimed','synthetic-other'),
     (102,'synthetic-first',1700,'npc','available','unassigned'),(103,'synthetic-later',1701,'npc','available','unassigned');`);
 const changes=()=>db.prepare('SELECT total_changes() AS count').get().count;
 const rowset=db.prepare('SELECT sequence,cid,world_ms AS worldMs,kind AS actorKind,state,custody FROM npc_lineage_birth ORDER BY sequence').all();
 const page=Object.freeze({source:'world63-native-birth-receipts-v1',worldId,epochId,after:100,through:103,complete:true,
  commitReceipt:'synthetic-registrar-closed-window-9',worldVersion:9,rows:Object.freeze(rowset.map(row=>Object.freeze({
   ...row,type:'birth.committed',worldId,epochId,receiptId:'synthetic-receipt-'+row.sequence
  })))});
 return {db,settle,page,changes};
}
const reader=(page,expected)=>makeIsolatedNpcBirthReader({mode:'npc-birth-receipts-readonly-isolated-v1',
 readClosedBirthWindow:async()=>page,verifyCommittedWindow:async value=>value===expected});
test('missing authoritative registrar page waits before the selector, with no writes',async t=>{
 const f=fixtures(t),before=f.changes();let compares=0;
 const r=await traceIsolatedNpcBirth({readReceiptCandidate:reader(null,f.page),input,
  compareWithoutClaim(...args){compares++;return f.settle.preview(...args)}});
 assert.deepEqual(r,{status:'waiting',code:'birth-registrar-unavailable'});
 assert.equal(compares,0);assert.equal(f.changes(),before);
});
test('verified synthetic receipt and CAS read both select the first permitted birth; no claim is written',async t=>{
 const f=fixtures(t),before=f.changes();
 const trace=()=>traceIsolatedNpcBirth({readReceiptCandidate:reader(f.page,f.page),compareWithoutClaim:f.settle.preview,input});
 const r=await trace();assert.equal(r.status,'trace-ready');assert.equal(r.nextCid,'synthetic-first');
 assert.equal(f.changes(),before);
 assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM npc_lineage_claim').get().n,0);
 assert.deepEqual(await trace(),r);
 assert.equal(f.changes(),before);
 // A contradictory terminal under the same event ID cannot be accepted.
 f.db.exec("UPDATE npc_lineage_terminal SET generation=5 WHERE event='synthetic-ended'");
 const changedStart=f.changes();
 assert.deepEqual(await trace(),{status:'waiting',code:'birth-candidate-changed'});
 assert.equal(f.changes(),changedStart);
 f.db.exec('UPDATE npc_lineage_cursor SET version=version+1 WHERE id=1');
 const staleStart=f.changes();
 assert.deepEqual(await trace(),{status:'waiting',code:'stale-birth-version'});
 assert.equal(f.changes(),staleStart);
});
