import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {progressRides} from '../society/fleet.mjs';
import {advanceOutings} from '../society/outings.mjs';
const candidate=process.env.XILE_OWN_TRAVEL_CANDIDATE;
const file=candidate?pathToFileURL(resolve(candidate)):new URL('../../site/city2d-society.js',import.meta.url);
const {ordinaryTravelEtaText}=await import(file.href);
const source=readFileSync(file,'utf8');
const previous=process.env.XILE_OWN_TRAVEL_OLD?readFileSync(process.env.XILE_OWN_TRAVEL_OLD,'utf8'):null;
const S='a'.repeat(64),B='b'.repeat(64),start=100_000_000,due=start+3_000_000;
function snapshot({rate=1.5,paused=false,worldMs=start,now=start,scope=S,cid='fixture-travel-A',generation=1}={}){
 return {preview:false,now,paused,visualReturnScope:scope,trafficClock:{worldMs,motionMs:1000,rate,paused,revision:1,protocol:'world63-dual-phase-v1'},
  life:{generation},me:{cid,generation,ride:{title:'隔离原货运',due,received:false,delayed:false,escrow:18},outing:{id:'fixture-resident',name:'隔离街坊',destination:'原会面处',until:due}}};
}
const ctx={world63OwnerPlay:true,world63ReadOnly:false,visualReturnScope:S,mapScopeReadState:'confirmed',sessionRejected:false,
 overviewRecovery:false,overviewAuthRejected:false,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,document:{hidden:false},enterpriseClockAccepted:true};
function actualCards(src,data,overrides={}){
 const pick=anchor=>{const i=src.indexOf(anchor);assert.ok(i>=0,anchor);const end=src.indexOf(';\n',i);assert.ok(end>i);return src.slice(i,end+1)};
 const receipt=pick('const row=card(ride.title,'),outing=pick("const walk=card('与'+q.name+'同行',");
 const card=(title,detail)=>({title,detail});
 const evaluate=new Function('c','with(c){'+receipt+outing+'return {receipt:row.detail,outing:walk.detail}}');
 return evaluate({...ctx,...overrides,data,ride:data.me.ride,q:data.me.outing,card,ordinaryTravelEtaText});
}
if(previous)test('exact original R1058 published two cards misleadingly say 60 seconds at legal 1.5x and even when paused; original 3000000 game ms actually needs 2000 real seconds',()=>{
 for(const q of [snapshot(),snapshot({rate:0,paused:true})]){
  const old=actualCards(previous,q);assert.equal(old.receipt,'车队在途 · 预计 60 秒后签收');assert.equal(old.outing,'约好在原会面处见面 · 还剩 60 秒');
 }
 assert.equal((due-start)/(1.5*1000),2000);
});
test('the actual new two original cards respect the same current confirmed 1.5x and legacy 50x rate, and use the authoritative clock instant rather than old processed game time',()=>{
 const slow=actualCards(source,snapshot());
 assert.equal(slow.receipt,'车队在途 · 预计 33 分 20 秒 后签收（按当前已核时钟）');
 assert.equal(slow.outing,'约好在原会面处见面 · 约还剩 33 分 20 秒（按当前已核时钟）');
 const fast=actualCards(source,snapshot({rate:50}));
 assert.match(fast.receipt,/预计 1 分 0 秒 后签收/);assert.match(fast.outing,/约还剩 1 分 0 秒/);
 const projected=actualCards(source,snapshot({worldMs:start+1_500_000,now:start}));
 assert.match(projected.receipt,/16 分 40 秒/);assert.match(projected.outing,/16 分 40 秒/);
});
test('the authoritative paused phase shows remaining game time, never a real-wall-clock promise, and does not fabricate receipt or attendance',()=>{
 const r=actualCards(source,snapshot({paused:true,rate:0}));
 assert.match(r.receipt,/世界时间已暂停 · 剩余 50 分 0 秒（游戏时间）/);
 assert.match(r.outing,/世界时间已暂停 · 剩余 50 分 0 秒（游戏时间）/);
 assert.doesNotMatch(r.receipt,/估计.*签收|预计 \d|已签收/);
});
test('no current owner/scope/generation, no accepted clock, mismatched pause, old processed time regression and transient/background state never show a made-up ETA',()=>{
 const q=snapshot();
 const bad=[
  [{...q,trafficClock:null},{}],
  [{...q,trafficClock:{...q.trafficClock,rate:99}},{}],
  [{...q,paused:true},{}],
  [snapshot({worldMs:start-1,now:start}),{}],
  [snapshot({scope:B}),{}],
  [snapshot({cid:''}),{}],
  [{...q,life:{generation:2}},{}],
  [q,{enterpriseClockAccepted:false}],
  [q,{mapScopeReadState:'transient'}],
  [q,{overviewRecovery:true}],
  [q,{overviewAuthRejected:true}],
  [q,{sessionRejected:true}],
  [q,{sceneWakePending:true}],
  [q,{sceneAsleep:true}],
  [q,{visualReturnPending:true}],
  [q,{document:{hidden:true}}]
 ];
 for(const [data,host] of bad){
  const r=actualCards(source,data,host);assert.equal(r.receipt,'车队在途 · 世界时钟待核实');assert.equal(r.outing,'约好在原会面处见面 · 世界时钟待核实');
 }
 // Explicit historical/isolated mode still uses its valid original public
 // legacy clock, not an invented official role or a missing-clock 50x default.
 const legacy={...q,preview:true,trafficClock:{worldMs:start,paused:false,rate:50}};
 const r=actualCards(source,legacy,{world63OwnerPlay:false,world63ReadOnly:false,visualReturnScope:null,mapScopeReadState:'initial',enterpriseClockAccepted:false});
 assert.match(r.receipt,/1 分 0 秒/);
});
test('an elapsed estimated time waits for the actual original receipt/status; true received and weather-delayed cards keep their original language',()=>{
 const q=snapshot({worldMs:due,now:start}),r=actualCards(source,q);
 assert.equal(r.receipt,'车队在途 · 已到预计签收时点，等待正式签收');assert.equal(r.outing,'约好在原会面处见面 · 已到同行截止时点，等待正式状态更新');
 const received=structuredClone(q);received.me.ride.received=true;
 assert.equal(actualCards(source,received).receipt,'已签收');
 received.me.ride.received=false;received.me.ride.delayed=true;
 assert.equal(actualCards(source,received,{enterpriseClockAccepted:false}).receipt,'天气影响，等待放行');
 // The exact existing manual action callbacks are still present; the helper
 // changes text only and creates no receipt, booking, payment or navigation.
 for(const line of [
  "button(row,'前往收货单位',()=>visit(car.city,ride.destination%12));",
  "if(ride.received)action(row,'收取运费 '+ride.escrow,'claimRide');",
  "else action(row,'将订单和运费转给货运站','abandonRide')",
  "button(walk,'继续跟上',()=>{dialog.close();resumeOuting(q.id)});",
  "action(walk,'提前道别','outing',{op:'leave',resident:q.id})"
 ])assert.ok(source.includes(line),line);
});
test('existing isolated owner progress remains on the actual game due, not 60 wall seconds, with no early cargo/escrow or duplicate delivery and no early outing expiry',()=>{
 // Pure original owner simulation, no production accounts, assets or D1.
 const p={ride:{title:'隔离原货运',city:0,destination:0,due,boxes:3,escrow:18,rough:true},outing:{id:'fixture-resident',name:'隔离街坊',until:due},streetBonds:{'fixture-resident':{trust:2}},history:[]};
 const state={people:{fixture:p},tick:0,now:start,firms:[{name:'原收货单位',material:0,delivered:0}],districts:[{}],routines:{}};
 for(const ms of [start+60_000*1.5,due-1]){
  state.now=ms;progressRides(state,ms,()=>{});assert.equal(state.firms[0].material,0);assert.notEqual(p.ride.received,true);assert.equal(p.ride.escrow,18);
  assert.equal(advanceOutings(state),false);assert.ok(p.outing);
 }
 state.now=due;progressRides(state,due,()=>{});assert.equal(state.firms[0].material,3);assert.equal(p.ride.received,true);assert.equal(p.ride.escrow,18);
 progressRides(state,due,()=>{});assert.equal(state.firms[0].material,3);assert.equal(state.shipments,1);
 assert.equal(advanceOutings(state),true);assert.equal(p.outing,undefined);assert.equal(advanceOutings(state),false);
});
