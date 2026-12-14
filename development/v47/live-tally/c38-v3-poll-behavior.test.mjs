
import assert from 'node:assert/strict';
import test from 'node:test';
import {stationResourceV3,modelFrozenStationV3} from './c38-v3-poll-behavior.mjs';
import {stationIdsV3} from './official-national-station-v3.mjs';
import {planPhysicalStation} from './station-turnout-policy.mjs';
const stations=stationIdsV3();
const begin=1767225600000;
const plan={verified:true,clock:'wall',publishedAt:begin,opensAt:begin,closesAt:begin+60000,privateSeed:'not-a-public-seed-for-real-use',optionIds:['yes','no'],ballotType:'referendum'};
test('all 2,080 physical facilities and different ballot service times',()=>{
assert.equal(stations.length,2080);
assert.equal(stations.filter(s=>stationResourceV3(s).name==='hub').length,80);
assert.throws(()=>stationResourceV3('national-online'),/not a physical/);
assert.ok(stationResourceV3(stations[0],'chamber').mark.serviceMs>stationResourceV3(stations[0]).mark.serviceMs);
});
test('one-minute no-notice fixture is constrained by actual travel and wait, not preset turnout',()=>{
const station=stations[0], politics={optionId:'yes',turnoutBp:6500};
const voters=Array.from({length:400},(_,i)=>modelFrozenStationV3({station,plan,political:politics,row:{cid:'PN'+String(i+1).padStart(9,'0'),age:20+i%60,eligible:true,baseline:{occupation:i%2?'在校':'零售'}}}));
const result=planPhysicalStation({station,opensAt:plan.opensAt,closesAt:plan.closesAt,seed:plan.privateSeed,stationKit:stationResourceV3(station),optionIds:plan.optionIds,electors:voters});
assert.ok(result.privateAccounting.unwilling>0 && result.privateAccounting.missedTravel>0);
assert.equal(result.completed,0);
assert.throws(()=>modelFrozenStationV3({station,plan:{...plan,clock:'game'},political:politics,row:{cid:'PN000000001',age:20,eligible:true}}),/wall schedule/);
});

test('already queued voters may finish in minute one, but cannot exceed staffed intake',()=>{
 const by=new Map();
 for(const station of stations){const kit=stationResourceV3(station);if(!by.has(kit.name))by.set(kit.name,{station,kit,sites:0});by.get(kit.name).sites++;}
 const service=limit=>[...by.values()].reduce((n,{station,kit,sites})=>{
 const mock=Array.from({length:300},(_,i)=>({privateKey:'mock'+i,optionId:'yes',willingnessBp:10000,
 notifiedAt:begin-60000,freeAt:begin-60000,responseMs:0,travelMs:0}));
 const p=planPhysicalStation({station,opensAt:begin,closesAt:begin+limit,seed:'all-queued-bound-fixture',stationKit:kit,optionIds:['yes','no'],electors:mock});
 return n+sites*p.completed;
 },0);
 const first=service(60000),fifteen=service(900000);
 assert.ok(first>0&&first<5000);
 assert.ok(fifteen>=first&&fifteen<250000);
 console.log('Illustrative physical capacity with every lane continuously queued, not turnout:',{first,fifteen});
});
