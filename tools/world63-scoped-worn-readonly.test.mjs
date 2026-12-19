import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {inspectIsolatedSameRoleWornEvidence as inspect} from '../development/society/world63-scoped-worn-readonly.mjs';

// Reuse the original already checked-in Sol reader fixture as data. No stock,
// cabinet issuer mutation, role issuance or equipment operation runs here.
const src=readFileSync(new URL('./world63-protection-counter-view.test.mjs',import.meta.url),'utf8');
const start=src.indexOf("const me='fixture-ordinary-a'"),end=src.indexOf('const context=',start);
assert.ok(start>=0&&end>start);
const {fixture,me,peer,cid,pcid,scope,otherScope,epochKey,vest}=
 new Function(src.slice(start,end)+';return {fixture,me,peer,cid,pcid,scope,otherScope,epochKey,vest}')();
const snapshot=fixture(),version=15;
const boarded={state:snapshot,version,epochKey};
const target={uid:me,cid,generation:2,worldScope:scope,epochKey,worldVersion:version};
const denied=(state)=>({state,verifiedShieldContribution:0,capacity:0,proofs:0,usableForWear:false});

test('existing same-role issued but exhausted fixture reads zero and does not silently reconcile legacy custody',()=>{
 const before=JSON.stringify(snapshot);
 assert.deepEqual(inspect(boarded,target),{
  state:'wear-revision-unreconciled',verifiedShieldContribution:0,capacity:46,proofs:1,usableForWear:false
 });
 assert.equal(snapshot.people[me].vitals.protectionWear.items[vest].remaining,10);
 assert.equal(snapshot.people[me].vitals.protectionSlots.slots.vest.durability,0);
 assert.equal(JSON.stringify(snapshot),before);
});
test('a held but unequipped existing role contributes no shield or capacity',()=>{
 const holder={...target,uid:peer,cid:pcid,generation:1,worldScope:otherScope};
 assert.deepEqual(inspect(boarded,holder),denied('not-worn'));
 const absent=structuredClone(snapshot);
 delete absent.people[me].vitals.protectionSlots;
 assert.deepEqual(inspect({...boarded,state:absent},target),denied('not-worn'));
 assert.equal(absent.privateProtectionCounters[1].stock[vest].holder.uid,me,'projection is not return or deletion');
});
test('previous life, changed authenticated scope, stale revision, or withdrawn source do not contribute',()=>{
 for(const role of [{cid:'other-cid'},{generation:1}])
  assert.deepEqual(inspect(boarded,{...target,...role}),denied('role-changed'));
 assert.equal(inspect(boarded,{...target,worldScope:otherScope}).usableForWear,false);
 assert.deepEqual(inspect(boarded,{...target,worldVersion:version+1}),denied('snapshot-unavailable'));
 assert.deepEqual(inspect(boarded,{...target,epochKey:'fixture-other-epoch'}),denied('snapshot-unavailable'));
 const retired=structuredClone(snapshot);retired.privateProtectionCounters[1].enabled=false;
 assert.deepEqual(inspect({...boarded,state:retired},target),denied('issue-unavailable'));
 const noSource=structuredClone(snapshot);delete noSource.privateProtectionCounters;
 assert.deepEqual(inspect({...boarded,state:noSource},target),denied('issue-unavailable'));
});
