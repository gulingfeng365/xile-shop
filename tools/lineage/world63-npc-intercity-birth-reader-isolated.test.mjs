import assert from 'node:assert/strict';
import test from 'node:test';
import {makeIsolatedNpcBirthReader} from './world63-npc-original-birth-reader-isolated.mjs';

const worldId='synthetic-one-world',epochId='synthetic-live-epoch';
const t={eventId:'synthetic-terminal',state:'confirmed-death',actorKind:'npc',ownerId:'synthetic-owner',
 cid:'synthetic-predecessor',generation:2,worldMs:1500,birthCursor:101,worldId,epochId,cityId:'city-xile'};
const row=(sequence,cityId,more={})=>({type:'birth.committed',receiptId:'synthetic-receipt-'+sequence,
 cid:'synthetic-born-'+sequence,worldId,epochId,sequence,cityId,worldMs:1500,actorKind:'npc',
 state:'available',custody:'unassigned',...more});
const xile=row(102,'city-xile'), yunbu=row(103,'city-yunbu');
async function read(rows){
 const page={source:'world63-native-birth-receipts-v1',worldId,epochId,worldVersion:9,
  after:101,through:103,commitReceipt:'closed-synthetic-world-page',complete:true,rows};
 const run=makeIsolatedNpcBirthReader({mode:'npc-birth-receipts-readonly-isolated-v1',
  readClosedBirthWindow:async query=>{assert.equal(query.after,101);assert.equal(query.worldId,worldId);assert.equal(query.epochId,epochId);return page},
  verifyCommittedWindow:async packet=>packet===page});
 return run({terminal:t,worldId,epochId});
}
test('same authenticated world birth sequence spans cities but never filters through a foreign world or epoch',async()=>{
 const twoCities=await read([xile,yunbu]);
 assert.equal(twoCities.status,'candidate');assert.equal(twoCities.nextCid,xile.cid);
 const otherCityFirst=await read([row(102,'city-yunbu'),row(103,'city-xile')]);
 assert.equal(otherCityFirst.nextCid,xile.cid,'global sequence, not the terminal city');
 for(const first of [{...xile,worldId:'foreign-world'},{...xile,epochId:'retired-epoch'}]){
  assert.deepEqual(await read([first,yunbu]),{status:'waiting',code:'unverified-birth-receipt'});
 }
});
test('a missing inter-city birth number cannot be filtered out or restored by a later valid candidate',async()=>{
 assert.deepEqual(await read([yunbu]),{status:'waiting',code:'incomplete-birth-ledger'});
 assert.deepEqual(await read([yunbu,row(104,'city-xile')]),{status:'waiting',code:'incomplete-birth-ledger'});
 assert.deepEqual(await read([xile,{...yunbu,epochId:'retired-epoch'}]),{status:'waiting',code:'unverified-birth-receipt'});
});
