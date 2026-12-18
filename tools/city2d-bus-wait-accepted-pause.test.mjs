import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import {createTrafficClock,departureIssue} from '../site/city2d-traffic-clock.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf(' const leg=busWait;',source.indexOf('function updateSilverBus('));
const view=source.slice(start,source.indexOf('\n}\nfunction matchingBusLine(',start));
test('the station reports the accepted pause rather than an ETA from a rejected old clock revision',()=>{
 const clock=createTrafficClock();
 const pause={protocol:'world63-dual-phase-v1',worldMs:420000,motionMs:20000,revision:8,paused:true,rate:0};
 const old={...pause,worldMs:419000,motionMs:19000,revision:7,paused:false,rate:1.5};
 assert.equal(clock.observe(pause,10),true);
 assert.equal(clock.observe(old,20),false);
 assert.equal(clock.paused(),true);
 const issue=departureIssue(200,{me:{},paused:false,trafficClock:old});
 assert.equal(issue,'');
 const busWait={route:'city-physical-bus:0:9403:11617:9403:11613',from:'杏花北苑',to:'杏花北苑北站',line:{label:'杏花北苑 2 路'}};
 let notice='',read=0;
 const ctx={world63OwnerPlay:true,society:{roadClockPaused:()=>clock.paused(),boardingIssue:()=>issue,trafficTime:()=>clock.phase(30)},
  label:t=>{notice=t},arrivedAtTransitPlatform:()=>true,transportStops:new Map(),busWait,autoTrip:null,busBoard:{hidden:false},busCancel:{hidden:true},
  silverTraffic:()=>null,canEnterSilver:()=>{read++;return false},matchingBusLine:()=>busWait.line,
  silverRightBus:{key:'off'},apricotBus:{key:'off'},civicFeeder:{key:'off'},world:{},apricotLocal:{nextArrival:()=>clock.phase(30)+5000},
  qingheBus:{nextArrival:()=>null},regionalBus:{nextArrival:()=>null},campusFederalValidation:{nextArrival:()=>null},xuelinValidation:{nextArrival:()=>null}};
 runInNewContext('()=>{'+view+'}',ctx)();
 assert.match(notice,/正式世界已暂停.*保留候车目标/);
 assert.doesNotMatch(notice,/预计.*现实时间/);
 assert.equal(read,0);assert.equal(ctx.busBoard.hidden,true);assert.equal(ctx.busCancel.hidden,false);assert.equal(ctx.busWait,busWait);
 assert.equal(clock.observe({...pause,worldMs:420100,revision:9,paused:false,rate:1.5},31),true);
 runInNewContext('()=>{'+view+'}',ctx)();
 assert.match(notice,/预计等候 5 秒/);assert.equal(read,1);
});
