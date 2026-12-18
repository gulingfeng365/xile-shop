import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {confirmedBusResumePhase,busSeatScope} from '../site/city2d-bus-continuation.js';
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const handler=map.slice(map.indexOf('function refreshBoardedBusClock(){'),map.indexOf('function updateSilverBus(confirmedPhase='));
const scope='a'.repeat(64);
const packet=(phase,paused)=>({protocol:'world63-dual-phase-v1',motionMs:phase,revision:1,worldMs:200000,rate:paused?0:1.5,paused});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(before,reply){
 const ride={scope,lastPhase:before,wallAt:5000},events=[],listeners={};
 const ctx={silverRide:ride,world63OwnerPlay:true,Date:{now:()=>5000},performance:{now:()=>1000},
  document:{hidden:false,addEventListener:(type,cb)=>listeners[type]=cb},addEventListener:(type,cb)=>listeners[type]=cb,
  society:{visualReturnScope:()=>scope,sessionRejected:()=>false,acceptedTrafficPacket:()=>true,
   refreshResidents:async()=>{events.push('read');return {me:{},paused:reply.paused,visualReturnScope:scope,trafficClock:reply}},
   compete:()=>{throw Error('same-page resume must not submit another operation')}},
  confirmedBusResumePhase,busSeatScope,armBusClockRetry:()=>{},setTimeout:()=>{},clearTimeout:()=>{},
  updateSilverBus:phase=>events.push(['phase',phase]),resumeMainFrame:()=>events.push('frame')};
 runInNewContext(handler,ctx);
 return {ride,events,listeners,seat:()=>ctx.silverRide};
}
test('persisted pageshow keeps the same accepted zero/equal seat and only reads, without a new boarding or fare',async()=>{
 const a=fixture(0,packet(0,true));
 a.listeners.pageshow({persisted:false});assert.deepEqual(a.events,[]);
 a.listeners.pageshow({persisted:true});a.listeners.visibilitychange();
 await settle();
 assert.equal(a.seat(),a.ride);assert.equal(a.ride.waitingClock,false);
 assert.equal(a.events.filter(x=>x==='read').length,1);
 assert.deepEqual(a.events.filter(Array.isArray),[['phase',0]]);
 const b=fixture(1000,packet(1000,false));
 b.listeners.pageshow({persisted:true});await settle();
 assert.equal(b.seat(),b.ride);assert.deepEqual(b.events.filter(Array.isArray),[['phase',1000]]);
 assert.equal(b.events.filter(x=>x==='read').length,1);
});
