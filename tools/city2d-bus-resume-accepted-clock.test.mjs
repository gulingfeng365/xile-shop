import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {busSeatScope,confirmedBusResumePhase} from '../site/city2d-bus-continuation.js';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const map=read('city2d.js'),societyCode=read('city2d-society.js');
const setup=societyCode.slice(societyCode.indexOf('const ambientRoadClock='),societyCode.indexOf('const sceneClock='));
const readAnchor=societyCode.split('\n').find(line=>line.includes('observe(result.trafficClock,receiptTime)'));
const resume=map.slice(map.indexOf('function refreshBoardedBusClock(){'),map.indexOf(" document.addEventListener('visibilitychange',()=>{\n  if(!silverRide)"));
const scope='a'.repeat(64);
const packet=(motionMs,revision,worldMs,paused=false)=>({motionMs,revision,worldMs,paused,rate:paused?0:1.5,protocol:'world63-dual-phase-v1'});
async function run(returned,{initial=packet(100000,5,15000000),owner=true}={}){
 const acceptance=runInNewContext(setup+';({observe:(result,receiptTime)=>{'+readAnchor+'},acceptedTrafficPacket})',{createTrafficClock});
 acceptance.observe({trafficClock:initial},0);acceptance.observe({trafficClock:returned},1000);
 const ride={scope,lastPhase:100000,wallAt:70000,waitingClock:true};
 const steps=[];
 const ctx={silverRide:ride,world63OwnerPlay:owner,busSeatScope,confirmedBusResumePhase,document:{hidden:false},performance:{now:()=>1000},Date:{now:()=>71000},
  society:{acceptedTrafficPacket:acceptance.acceptedTrafficPacket,visualReturnScope:()=>scope,sessionRejected:()=>false,
   refreshResidents:async()=>({me:{},paused:returned.paused,visualReturnScope:scope,trafficClock:returned})},
  updateSilverBus:p=>steps.push(['update',p]),resumeMainFrame:()=>steps.push(['frame']),
  armBusClockRetry:()=>{},setTimeout:()=>{},clearTimeout:()=>{}};
 const start=runInNewContext(resume+';refreshBoardedBusClock',ctx);
 start();
 await new Promise(resolve=>setImmediate(resolve));
 return {ride,steps};
}
test('a foreground bus cannot use a server packet rejected by the official traffic anchor',async()=>{
 const stale=packet(101000,4,15001500);
 assert.equal(confirmedBusResumePhase({before:100000,wallBefore:70000,wallAfter:71000,sample:stale}),101000);
 const result=await run(stale);
 assert.deepEqual(result.steps,[]);
 assert.equal(result.ride.waitingClock,true);
});
test('an accepted dual sample resumes the existing seat; legacy trial is unchanged',async()=>{
 for(const [p,owner] of [[packet(101000,6,15001500),true],[{worldMs:5050000,paused:false},false]]){
  const result=await run(p,{owner});
  assert.deepEqual(result.steps,[['update',101000],['frame']]);
  assert.equal(result.ride.waitingClock,false);
 }
});
