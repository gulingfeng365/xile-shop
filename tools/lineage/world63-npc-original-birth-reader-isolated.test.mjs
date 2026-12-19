import assert from 'node:assert/strict';
import test from 'node:test';
import {makeIsolatedNpcBirthReader} from './world63-npc-original-birth-reader-isolated.mjs';

const mode='npc-birth-receipts-readonly-isolated-v1';
const source='world63-native-birth-receipts-v1';
const terminal={state:'confirmed-death',eventId:'isolated-ended',cid:'isolated-prior',
 actorKind:'npc',ownerId:'isolated-npc',generation:4,worldMs:100,birthCursor:100,
 worldId:'isolated-world',epochId:'isolated-epoch'};
const input={terminal,worldId:terminal.worldId,epochId:terminal.epochId};
const empty={source,worldId:terminal.worldId,epochId:terminal.epochId,after:100,through:100,
 complete:true,commitReceipt:'isolated-metadata-only',worldVersion:42,rows:[]};
const make=(page,verify=async()=>true)=>makeIsolatedNpcBirthReader({mode,
 readClosedBirthWindow:async query=>{assert.deepEqual(query,{worldId:input.worldId,epochId:input.epochId,after:100,limit:2048});return page},
 verifyCommittedWindow:verify});
test('published age origin, demographic aggregate, signup and absent sources never identify a newborn',async()=>{
 for(const row of [null,{npcAgeOriginMs:110},{lineageHistory:[]},{phase:'population',total:25000000},{type:'account.created',cid:'previously-registered'}]){
  assert.deepEqual(await make(row)(input),{status:'waiting',code:'birth-registrar-unavailable'});
 }
});
test('confirmed empty evidence waits; unverified source, renumbered cursor and missing history fail closed',async()=>{
 assert.deepEqual(await make(empty)(input),{status:'waiting',code:'no-eligible-birth'});
 assert.equal((await make(empty,async()=>false)(input)).code,'birth-window-unverified');
 assert.equal((await make({...empty,through:101})(input)).code,'incomplete-birth-ledger');
 assert.equal((await make({...empty,through:101,rows:[{sequence:102}]})(input)).code,'incomplete-birth-ledger');
 assert.equal((await make({...empty,through:101,rows:[{sequence:101,type:'account.created'}]})(input)).code,'unverified-birth-receipt');
 assert.equal((await make(empty)({...input,epochId:'another-epoch'})).code,'birth-world-unverified');
});
