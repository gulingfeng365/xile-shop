
import assert from 'node:assert/strict';import test from 'node:test';
import {createV3TurnoutService} from './c38-v3-turnout-service.mjs';
import {stationIdsV3,MAP_VERSION_V3,ONLINE_V3} from './official-national-station-v3.mjs';
const sts=stationIdsV3(), begin=1_900_000_000_000, close=begin+120000;
const plan={id:'ref-00000000-0000-0000-0000-000000000001',title:'合成测试',kind:'referendum',verified:true,clock:'wall',
 mapVersion:MAP_VERSION_V3,planDigest:'a'.repeat(64),npcManifest:'b'.repeat(64),closureRoot:'c'.repeat(64),opensAt:begin,closesAt:close,playerCast:1,
 registeredNpc:4160,registeredPlayers:4,options:[{id:'yes',label:'赞成'},{id:'no',label:'反对'}]};
const q=()=>{let now=begin-1,cut=null,line=null;const rows=new Map(),exposed=new Map();
 const official={
  readPreparation:async()=>({...plan,verified:now<close,phase:now<begin?'prepared-unopened':'published-open'}),
  readPublished:async()=>plan,
  readClosure:async()=>({...plan,verified:now>=close,phase:'closed-sealed'}),
  visitSignedPart:async(e,p,visit)=>{visit({eligible:true},sts[0]);return {verified:true,id:e.id,part:p,planDigest:e.planDigest,rollRoot:'d'.repeat(64)};},
  certifyClosedStation:async(e,station,f)=>({id:e.id,planDigest:e.planDigest,closureRoot:e.closureRoot,verified:true,station,choices:f?.choices??{yes:1,no:0}})
 };
 const coordinator={
  openPart:async()=>({visit:()=>{},commit:async()=>({status:'part-stored'})}),
  preparePrivateStation:async(id,station)=>({electionId:id,station,opensAt:begin,closesAt:close,registered:2,completed:1,completions:[[begin+55000,1]],choices:{yes:1,no:0}})
 };
 const rowStore={putForecast:async x=>rows.set(x.station,x),readForecast:async(e,s)=>rows.get(s),allForecasts:async()=>[...rows.values()],
  putTimeline:async(e,x)=>{line=x;},timeline:async()=>line,cutoff:async()=>cut,putCutoff:async(e,x)=>{cut=x;},
  publishStation:async(e,x)=>{exposed.set(x.station,{station:x.station,certified:true,publishedAt:x.at,choices:x.choices});},publishedStations:async()=>[...exposed.values()]};
 return {moves:t=>{now=t;},service:createV3TurnoutService({coordinator,official,rowStore,authorityClock:async()=>now})};
};
test('full 2080 pipeline freezes turnout before station publishes; no online split',async()=>{
 const x=q(),v=x.service;
 assert.equal((await v.preparePart(plan.id,0)).status,'part-stored');
 await assert.rejects(v.countAndPublish(plan.id,sts[0]),/phase/);
 assert.equal((await v.sealAttendance(plan.id)).status,'awaiting-stations');
 for(const s of sts)await v.prepareStation(plan.id,s);
 assert.equal((await v.sealAttendance(plan.id)).status,'attendance-ready');
 x.moves(begin+55001);
 let live=await v.publicStatus(plan.id);assert.equal(live.cast,2081);assert.equal(live.options[0].total,null);
 x.moves(close+1);
 await assert.rejects(v.preparePart(plan.id,0),/expired/);
 assert.equal((await v.lockCutoff(plan.id)).status,'attendance-locked');
 await v.countAndPublish(plan.id,ONLINE_V3);
 assert.equal((await v.publicStatus(plan.id)).options[0].total,null);
 await v.countAndPublish(plan.id,sts[0]);
 live=await v.publicStatus(plan.id);assert.equal(live.cast,2081);assert.equal(live.options[0].total,2);
 for(const s of sts.slice(1))await v.countAndPublish(plan.id,s);
 const final=await v.publicStatus(plan.id);assert.equal(final.status,'final');assert.equal(final.cast,2081);
});
