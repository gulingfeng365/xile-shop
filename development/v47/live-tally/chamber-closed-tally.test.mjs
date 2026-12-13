import test from 'node:test';
import assert from 'node:assert/strict';
import {createChamberClosedTally} from './chamber-closed-tally.mjs';
const base={contest_id:'race',scope_id:'district',tier:'district',rule_version:'frozen-law',polls_open_ms:100,polls_close_ms:200,
 rate:50,world_ms:210,ballot_format:'one-of-two-v1',player_registered:3,npc_registered:5,stopped:0,sealed:1,
 ballots:'{"player":2,"npc":3}',receipts:'{"player":2,"npc":3}',choices:JSON.stringify([
  {source:'player',lane:'party',choice:'Slate',votes:2},{source:'npc',lane:'independent',choice:'nomination-1',votes:3}
 ])};
const read=row=>createChamberClosedTally({prepare(sql){
 assert.match(sql,/world_ms>=polls_close_ms/);assert.match(sql,/WITH\s*phase/);
 return {bind(k){assert.equal(k,'race');return {first:async()=>row};}};
}})('race');
test('closed contests expose separate reconciled source totals but no seats or per-ballot data',async()=>{
 const x=await read(base);assert.equal(x.phase,'counted-awaiting-certification');assert.equal(x.source.player.abstained,1);
 assert.equal(x.source.npc.cast,3);assert.equal(x.choices[0].source,'npc');assert.equal(Object.hasOwn(x,'winners'),false);
});
test('vote direction stays sealed before closing, after cancellation or missing sealed nomination list',async()=>{
 for(const p of [{world_ms:150},{world_ms:80},{stopped:1},{sealed:0}]){
  const x=await read({...base,...p});assert.equal(Object.hasOwn(x,'choices'),false);assert.equal(Object.hasOwn(x,'source'),false);
 }
});
test('one-per-CID counts, approved lanes and reachable turnout must reconcile',async()=>{
 await assert.rejects(read({...base,receipts:'{"player":2,"npc":2}'}),/receipt-ballot-mismatch/);
 await assert.rejects(read({...base,npc_registered:2}),/receipt-ballot-mismatch/);
 await assert.rejects(read({...base,choices:JSON.stringify([...JSON.parse(base.choices),{source:'npc',lane:'party',choice:'Slate-2',votes:1}])}),/invalid-lane-turnout/);
 assert.equal((await read({...base,ballot_format:'dual-lane-v1',choices:JSON.stringify([...JSON.parse(base.choices),{source:'npc',lane:'party',choice:'Slate-2',votes:1}])})).source.npc.cast,3);
});
