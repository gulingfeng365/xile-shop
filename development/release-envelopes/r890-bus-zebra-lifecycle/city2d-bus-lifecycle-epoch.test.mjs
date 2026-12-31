import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {confirmedBusResumePhase,busSeatScope,armBusClockRetry} from '../../../site/city2d-bus-continuation.js';
const source=fs.readFileSync(process.env.BUS_LIFECYCLE_SOURCE??new URL('./actual-composed-slices.js',import.meta.url),'utf8');
const a=source.indexOf('function refreshBoardedBusClock'),b=source.indexOf('function updateSilverBus',a);
const code=source.slice(a,b<0?source.length:b);
const scope='a'.repeat(64), flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve()};
function fixture(){
 let wall=10000,mono=5000,serial=0;const doc={},win={},pending=[],accepted=[],saved=[],timers=new Map();
 const ride={scope,lastPhase:100000,wallAt:10000,resumeEpoch:0,waitingClock:true,line:{label:'2'},to:'东园',key:'route-original'};
 const clock=(phase=100100)=>({me:{},visualReturnScope:scope,paused:false,trafficClock:{worldMs:1800000000000,paused:false,protocol:'world63-dual-phase-v1',motionMs:phase,revision:7,rate:1.5}});
 const ctx=vm.createContext({silverRide:ride,performance:{now:()=>mono},Date:{now:()=>wall},society:{visualReturnScope:()=>scope,sessionRejected:()=>false,refreshResidents:()=>new Promise(resolve=>pending.push(resolve))},
  document:{hidden:false,addEventListener:(name,fn)=>doc[name]=fn},addEventListener:(name,fn)=>win[name]=fn,sessionStorage:{},autoTrip:{id:'original-ride'},
  confirmedBusResumePhase,busSeatScope,armBusClockRetry,updateSilverBus:phase=>{if(phase!=null)accepted.push(phase)},resumeMainFrame:()=>{},busNumber:l=>l.label,tell:()=>{},
  persistBoardedRide:(storage,key,current,trip)=>saved.push([key,current.key,trip.id]),clearTimeout:id=>timers.delete(id),setTimeout:fn=>{let id=++serial;timers.set(id,fn);return id}});
 vm.runInContext(code,ctx);
 return {ctx,doc,win,ride,pending,accepted,saved,clock,advance(ms){wall+=ms;mono+=ms},fire(){const jobs=[...timers.values()];timers.clear();for(const fn of jobs)fn()}}
}
async function staleBoundary(kind){
 const f=fixture();f.ctx.refreshBoardedBusClock();assert.equal(f.pending.length,1);f.advance(300);
 const sample=f.clock(); // same role and valid raw clock, but obtained BEFORE suspension
 assert.equal(confirmedBusResumePhase({before:f.ride.lastPhase,wallBefore:f.ride.wallAt,sample:sample.trafficClock,wallAfter:10300}),100100);
 if(kind==='bfcache')f.win.pagehide({persisted:true});
 if(kind==='freeze')f.doc.freeze?.();
 f.advance(5000);
 if(kind==='bfcache'||kind==='pageshow-only')f.win.pageshow({persisted:true});
 if(kind==='freeze'){f.ctx.document.hidden=false}
 f.pending.shift()(sample);await flush();
 assert.deepEqual(f.accepted,[],'obsolete pre-suspension clock reply must not be accepted');
 assert.equal(f.ride.waitingClock,true);assert.equal(f.ctx.silverRide,f.ride);
 assert.equal(f.ride.key,'route-original');
 if(kind==='bfcache')assert.deepEqual(f.saved,[[scope,'route-original','original-ride']]);
 f.advance(1551);f.fire();assert.equal(f.pending.length,1);f.pending.shift()(f.clock(106000));await flush();
 assert.deepEqual(f.accepted,[106000]);assert.equal(f.ride.waitingClock,false);assert.equal(f.ctx.silverRide,f.ride);
}
test('bfcache pagehide/pageshow without visibilitychange rejects old reply and only fresh same-ride read resumes',()=>staleBoundary('bfcache'));
test('freeze without visibilitychange rejects old reply and resumes after fresh same-ride read',()=>staleBoundary('freeze'));
test('persisted pageshow missing earlier event rejects old reply',()=>staleBoundary('pageshow-only'));
test('normal foreground and ordinary hidden/visible reconciliation preserve original ride',async()=>{
 const f=fixture();f.ctx.refreshBoardedBusClock();f.pending.shift()(f.clock());await flush();assert.deepEqual(f.accepted,[100100]);
 f.advance(1600);f.ride.waitingClock=true;f.ctx.refreshBoardedBusClock();
 f.ctx.document.hidden=true;f.doc.visibilitychange();f.advance(5000);f.ctx.document.hidden=false;f.doc.visibilitychange();f.pending.shift()(f.clock(100200));await flush();
 assert.deepEqual(f.accepted,[100100]);f.advance(1551);f.fire();f.pending.shift()(f.clock(106000));await flush();
 assert.deepEqual(f.accepted,[100100,106000]);assert.equal(f.ctx.silverRide,f.ride);assert.equal(f.saved.length,2);
});
test('stale phase cannot restore a changed character or replace a newer physical ride',async()=>{
 const a=fixture();a.ctx.refreshBoardedBusClock();a.doc.freeze?.();a.advance(5000);a.pending.shift()(a.clock(100100));await flush();
 a.advance(1551);a.fire();a.ctx.society.visualReturnScope=()=> 'b'.repeat(64);
 const changed={...a.clock(106000),visualReturnScope:'b'.repeat(64)};a.pending.shift()(changed);await flush();
 assert.deepEqual(a.accepted,[]);assert.equal(a.ride.scopeChanged,true);assert.equal(a.ctx.silverRide,a.ride);
 const b=fixture();b.ctx.refreshBoardedBusClock();b.win.pagehide({persisted:true});
 const newRide={...b.ride,key:'second-physical-ride'};b.ctx.silverRide=newRide;b.pending.shift()(b.clock());await flush();
 assert.deepEqual(b.accepted,[]);assert.equal(b.ctx.silverRide,newRide);
});
