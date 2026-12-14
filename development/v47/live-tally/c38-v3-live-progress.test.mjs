
import assert from 'node:assert/strict';
import test from 'node:test';
import {MAP_VERSION_V3,stationIdsV3,ONLINE_V3} from './official-national-station-v3.mjs';
import {prepareV3FrozenTimeline,publicV3Progress} from './c38-v3-live-progress.mjs';
const ids=stationIdsV3(),t=1767225600000;
const plan={id:'test-fictional',title:'合成测试',clock:'wall',mapVersion:MAP_VERSION_V3,opensAt:t,closesAt:t+90000,options:[{id:'a',label:'赞成'},{id:'b',label:'反对'}],registeredNpc:4160,registeredPlayers:4};
const data=ids.map((station,i)=>({station,registered:2,completed:1,completions:[[t+55000+i%5000,1]],choices:{a:i%2,b:1-i%2}}));
const lock=prepareV3FrozenTimeline(plan,data);
const online={station:ONLINE_V3,certified:true,publishedAt:t+90000,choices:{a:1,b:0}};
const proofs=data.map((x,i)=>({station:x.station,choices:x.choices,publishedAt:t+90001+i,certified:true}));
test('all 2080 participation, cutoff immutable, live station results while preventing source exposure',()=>{
 let row=publicV3Progress({plan,now:t+30000,verifiedTimeline:lock,livePlayerCast:1});
 assert.equal(row.cast,1);assert.equal(row.options[0].total,null);
 row=publicV3Progress({plan,now:t+65000,verifiedTimeline:lock,livePlayerCast:1});
 assert.equal(row.cast,2081);assert.equal(row.options[0].total,null);
 row=publicV3Progress({plan,now:t+90500,livePlayerCast:1,cutoffCast:2081,certifiedStations:[online]});
 assert.equal(row.cast,2081);assert.equal(row.options[0].total,null);
 row=publicV3Progress({plan,now:t+90500,livePlayerCast:0,cutoffCast:2081,certifiedStations:[online,...proofs.slice(0,3)]});
 assert.equal(row.cast,2081);assert.equal(row.stationsReported,3);assert.ok(row.options.every(o=>Number.isSafeInteger(o.total)));
 row=publicV3Progress({plan,now:t+95000,livePlayerCast:0,cutoffCast:2081,certifiedStations:[online,...proofs]});
 assert.equal(row.cast,2081);assert.equal(row.status,'final');assert.equal(row.stationsReported,2080);
 assert.equal(row.options.reduce((a,b)=>a+b.total,0),2081);assert.ok(!JSON.stringify(row).includes('registeredNpc'));
});
