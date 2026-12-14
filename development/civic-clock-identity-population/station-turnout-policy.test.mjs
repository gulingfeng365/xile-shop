
import test from 'node:test';
import assert from 'node:assert/strict';
import {planPhysicalStation, turnoutAt, stationOptionTotals,createPrivateStationFrontier,joinPrivateStationFrontiers} from './station-turnout-policy.mjs';
const kit={checkIn:{lanes:2,serviceMs:20_000},mark:{lanes:4,serviceMs:30_000},deposit:{lanes:1,serviceMs:5_000}};
const who=(i,changes={})=>({privateKey:'NPC-'+i,optionId:i%2?'yes':'no',willingnessBp:10000,notifiedAt:0,freeAt:0,responseMs:0,travelMs:0,...changes});
const run=(close,rows)=>planPhysicalStation({station:'S-1',opensAt:0,closesAt:close,seed:'fixed-contest',optionIds:['yes','no'],stationKit:kit,electors:rows});
test('short contest keeps arrival, ability and willingness separate',()=>{
const p=run(60_000,[...Array.from({length:60},(_,i)=>who(i)),who(100,{willingnessBp:0}),who(101,{travelMs:120_000}),who(102,{freeAt:80_000}),who(103,{notifiedAt:60_000})]);
assert.equal(p.completed,1); // second reaches box exactly at cutoff, not admitted
assert.deepEqual(p.privateAccounting,{unwilling:1,missedTravel:3,processingMissed:59});
assert.equal(turnoutAt(p,54_999).cast,0);
assert.equal(turnoutAt(p,55_000).cast,1);
assert.equal(turnoutAt(p,100_000).cast,1);
assert.equal(stationOptionTotals(p,{at:59_999,verified:true}),null);
assert.equal(stationOptionTotals(p,{at:60_000,verified:false}),null);
assert.equal(stationOptionTotals(p,{at:60_000,verified:true}).cast,1);
assert.ok(!JSON.stringify(p).includes('NPC-'));
});
test('queue order not controlled by party or source processing order',()=>{
const rows=Array.from({length:600},(_,i)=>who(i));
const a=run(180_000,rows),b=run(180_000,[...rows].reverse());
assert.deepEqual(a,b);
assert.deepEqual(a.completions,run(180_000,rows.map(e=>({...e,optionId:e.optionId==='yes'?'no':'yes'}))).completions);
assert.ok(a.completed<rows.length);
});
test('one identity per station and a nonempty physical facility',()=>{
assert.throws(()=>run(60_000,[who(1),who(1)]),/repeated/);
assert.throws(()=>planPhysicalStation({station:'S-1',opensAt:0,closesAt:1,seed:'x',optionIds:['a','b'],stationKit:{},electors:[]}),/facility/);
});

test('distributed station frontiers yield the exact same result as one pass',()=>{
const rows=Array.from({length:700},(_,i)=>who(i,{travelMs:i%14*7000,willingnessBp:i%2?3000:9500}));
const input={station:'S-1',opensAt:0,closesAt:180_000,seed:'fixed-contest',optionIds:['yes','no'],stationKit:kit};
const chunks=Array.from({length:9},()=>createPrivateStationFrontier(input));
rows.forEach((row,i)=>chunks[i%9].visit(row));
const pieces=chunks.map(x=>x.snapshot());
assert.ok(pieces.every(x=>x.frontier.length<=16));
assert.deepEqual(joinPrivateStationFrontiers(input,pieces.reverse()),planPhysicalStation({...input,electors:rows}));
assert.ok(pieces.every(x=>!JSON.stringify(x).includes('NPC-')));
});
