import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseFirstNpcBirth} from './world63-lineage-candidate.mjs';

const terminal=(id='a')=>({eventId:'life-'+id,state:'confirmed-death',actorKind:'npc',
 ownerId:'npc-owner-'+id,cid:'old-'+id,worldMs:1900,generation:7,birthCursor:30});
const born=(sequence,patch={})=>({sequence,worldMs:1900,actorKind:'npc',cid:'born-'+sequence,
 state:'available',custody:'unassigned',...patch});
const project=(births,more={})=>chooseFirstNpcBirth({terminal:terminal(),births,through:30+births.length,...more});

test('uncertain custody of first available NPC blocks the entire birth slice',()=>{
 for(const custody of [undefined,null,'',' unknown ',false]){
  assert.deepEqual(project([born(31,{custody}),born(32)]),{status:'waiting',code:'unverified-birth-custody'});
 }
 // An incomplete or out-of-order slice is not evidence that an earlier birth is unavailable.
 assert.equal(project([born(31),born(33)]).code,'invalid-birth-ledger');
 assert.equal(project([born(31)],{through:32}).code,'incomplete-birth-ledger');
 assert.equal(project([born(31),born(32,{worldMs:1899})]).code,'invalid-birth-ledger');
});

test('explicit known ineligibility permits a skip; earliest proved birth only once after recorded claim',()=>{
 const births=[born(31,{custody:'known-other-owner'}),born(32),born(33,{worldMs:1901})];
 const args={terminal:terminal(),births,through:33};
 const original=structuredClone(args);
 const first=chooseFirstNpcBirth(args);
 assert.deepEqual(first,{status:'candidate',ownerId:'npc-owner-a',eventId:'life-a',fromCid:'old-a',
  nextCid:'born-32',generation:8,source:'first-npc-birth'});
 assert.deepEqual(chooseFirstNpcBirth({...args,claim:first}),{status:'already-recorded',
  ownerId:'npc-owner-a',eventId:'life-a',nextCid:'born-32'});
 assert.equal(chooseFirstNpcBirth({...args,claim:{...first,eventId:'wrong'}}).code,'invalid-claim');
 // Another terminal may proceed only from the refreshed authoritative ledger, never a stale reserve.
 const refreshed=births.map(row=>row.cid===first.nextCid?{...row,state:'claimed',custody:'npc-owner-a'}:row);
 const second=chooseFirstNpcBirth({...args,terminal:terminal('b'),births:refreshed});
 assert.equal(second.nextCid,'born-33');
 assert.notEqual(second.nextCid,first.nextCid);
 assert.deepEqual(args,original);
 for(const field of ['cash','balance','estate','wallet','inventory'])assert.equal(first[field],undefined);
});
