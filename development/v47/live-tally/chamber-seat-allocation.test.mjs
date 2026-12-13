import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deriveChamberSeats} from './chamber-seat-allocation.mjs';
const law={approved:true,version:'approved-law',partyMethod:'dhondt-v1',independentMethod:'highest-votes-v1',tieMethod:'leave-unresolved-v1',ballotFormat:'one-of-two-v1',playerWeight:1,politicalNpcWeight:1,scopeId:'district',tier:'district',seats:50,independentSeats:20};
const total={id:'test-election',phase:'counted-awaiting-certification',scopeId:'district',tier:'district',ruleVersion:'approved-law',ballotFormat:'one-of-two-v1',source:{player:{cast:4},npc:{cast:4}},choices:[
 {source:'player',lane:'party',choice:'P1',votes:3},
 {source:'npc',lane:'party',choice:'P2',votes:3},
 {source:'player',lane:'independent',choice:'N1',votes:1},
 {source:'npc',lane:'independent',choice:'N2',votes:1},
]};
const slates=['P1','P2'].map(id=>({id,candidates:Array.from({length:20},(_,i)=>({nominationId:id+'-N'+i,candidateId:id+'-'+i}))}));
const independents=['N1','N2'].map(id=>({nominationId:id,candidateId:'candidate-'+id}));
const args={law,tally:total,slates,independents};
test('both explicit party methods respect reserved capacity; empty lanes remain vacant',()=>{
 for(const method of ['dhondt-v1','sainte-lague-v1']){
   const r=deriveChamberSeats({...args,law:{...law,partyMethod:method}});
   assert.deepEqual(r.party.map(x=>x.seated.length),[15,15]);assert.equal(r.independent.length,2);assert.equal(r.vacant,18);assert.equal(r.certified,false);
 }
});
test('rule or slate mismatch and duplicate candidates never receive a computed result',()=>{
 assert.throws(()=>deriveChamberSeats({...args,law:{...law,approved:false}}),/approved-law/);
 assert.throws(()=>deriveChamberSeats({...args,law:{...law,scopeId:'other'}}),/scope-quota/);
 assert.throws(()=>deriveChamberSeats({...args,slates:[...slates,slates[0]]}),/invalid-slate/);
 assert.throws(()=>deriveChamberSeats({...args,independents:[...independents,slates[0].candidates[0]]}),/duplicate-nominee/);
});
test('exact final independent tie leaves reserved seats open with no ID tie-break',()=>{
 const pool=Array.from({length:21},(_,i)=>({nominationId:'n'+i,candidateId:'c'+i}));
 const tally={...total,source:{player:{cast:21},npc:{cast:0}},choices:pool.map(x=>({source:'player',lane:'independent',choice:x.nominationId,votes:1}))};
 const r=deriveChamberSeats({...args,independents:pool,tally});assert.equal(r.independent.length,0);
 assert.equal(r.ties.independentSeats,20);assert.equal(r.ties.independentNominationIds.length,21);
});

test('dual lanes and extra NPC weight cannot activate approved-form allocation',()=>{
 assert.throws(()=>deriveChamberSeats({...args,law:{...law,ballotFormat:'dual-lane-v1'}}),/approved-law/);
 assert.throws(()=>deriveChamberSeats({...args,law:{...law,politicalNpcWeight:2}}),/approved-law/);
});
