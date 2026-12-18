// Foreground of a waiting traveler can also show a known ordinary loan.
// Both consumers share one existing authorized read after the visibility update.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const [map,soc,reader]=globalThis.__xileJointForeground??['city2d.js','city2d-society.js','city2d-owner-equipment-refresh.js'].map(read);
const resumeStart=map.indexOf('function resumeMainFrame(');
assert.ok(resumeStart>=0);
const mapStart=map.indexOf('if(world63OwnerPlay){',resumeStart);
const mapEnd=map.indexOf('function revealStreetView()',mapStart);
const ownerStart=soc.indexOf(' const ownerEquipmentRead=createOwnerEquipmentRead(');
const ownerEnd=soc.indexOf(' function flushPending(){',ownerStart);
assert.ok(mapStart>=0&&mapEnd>mapStart&&ownerStart>=0&&ownerEnd>ownerStart);
const createOwnerEquipmentRead=new Function(reader.slice(0,reader.indexOf('// Store only')).replace('export function','function')+'\nreturn createOwnerEquipmentRead')();
async function drain(){for(let i=0;i<9;i++)await Promise.resolve()}
function harness({me={},transit={},hidden=false}={}){
 const callbacks=new Map(),requests=[],writes=[],frames=[],defer=[];
 let epoch=0;
 const timers=[];
 const on=(type,fn)=>{if(!callbacks.has(type))callbacks.set(type,[]);callbacks.get(type).push(fn)};
 const fire=(type,event={})=>{for(const cb of callbacks.get(type)??[])cb(event)};
 const fireNative=async(type,event={})=>{for(const cb of callbacks.get(type)??[]){cb(event);await drain()}};
 const task=async()=>{for(const cb of timers.splice(0)){cb();await drain()}};
 const ctx=createContext({
  createOwnerEquipmentRead,createOwnerEquipmentForeground:()=>({wake(){throw Error('not the administrator fast path')}}),
  ownerLease:{suspend:()=>{epoch++},epoch:()=>epoch,intended:()=>false,valid:()=>false},
  setTimeout:fn=>timers.push(fn),
  data:{me},ownerEquipSeen:false,ownerEquipmentLastRead:0,performance:{now:()=>epoch*10},
  world63OwnerPlay:true,document:{hidden,addEventListener:on},window:{addEventListener:on},addEventListener:on,
  dialog:{open:false},body:{querySelector:()=>null},endpoint:'/game',
  resumeMainFrame:()=>frames.push('paint'),society:{},pump:()=>false,
  silverRide:null,coastRide:null,passage:null,metro2Busy:false,busWait:null,metro:null,
  metro2Stops:['银杏路','喜乐市政厅'],inMetro:()=>false,near:()=>null,busy:false,
  ...transit
 });
 ctx.sync=command=>{
  if(command!==undefined)writes.push(command);
  if(ctx.busy)return Promise.resolve(null);
  ctx.busy=true;requests.push({epoch,command});
  return new Promise(r=>defer.push(r)).finally(()=>{ctx.busy=false;ctx.pump()})
 };
 ctx.society.refreshResidents=()=>ctx.sync();
 // Production registers the map listeners before constructing its society.
 runInContext(map.slice(mapStart,mapEnd),ctx);
 runInContext(soc.slice(ownerStart,ownerEnd)+
  '\nsociety.refreshOwnerEquipment=refreshOwnerEquipment;pump=()=>ownerEquipmentRead.pump();',ctx);
 return {fire,fireNative,task,ctx,requests,writes,frames,epoch:()=>epoch,
  complete:async(value=null)=>{defer.shift()?.(value);await drain()}};
}
const atBus={busWait:{from:'银杏路',route:'6'}};
const atMetro={metro:{name:'喜乐市政厅'},inMetro:()=>true,near:()=>'service'};
const parcel={firm:17,ticket:7,tool:'camera'};
test('coincident bus/metro wake plus a known ordinary loan starts one GET, after the visibility epoch changes',async()=>{
 for(const transit of [atBus,atMetro])for(const order of [
  ['visibilitychange','pageshow'],['pageshow','visibilitychange']
 ]){
  const f=harness({me:{carried:parcel},transit});
  for(const event of order)await f.fireNative(event,{persisted:true});
  await f.task();
  const firstEpoch=f.requests[0]?.epoch;
  assert.equal(f.frames.length,2);
  await f.complete({ok:true});
  await f.fireNative('pageshow',{persisted:true});await f.task();
  assert.equal(f.requests.length,1);
  assert.equal(firstEpoch,f.epoch());assert.equal(f.ctx.data.me.carried,parcel);
  assert.deepEqual(f.writes,[]);assert.equal(f.frames.length,3);
 }
});
test('wait only and known ordinary belongings only still get one read; an unrelated wake gets none',async()=>{
 for(const opts of [{transit:atMetro},{me:{carried:{firm:17,ticket:8,packed:true}}},{}]){
  const f=harness(opts);f.fire('visibilitychange');f.fire('pageshow',{persisted:true});await drain();
  const expected=Object.keys(opts).length?1:0;
  assert.equal(f.requests.length,expected);
  if(expected)assert.equal(f.requests[0].epoch,f.epoch());
  await f.complete();assert.equal(f.requests.length,expected);assert.deepEqual(f.writes,[]);
 }
});
test('hidden, occupied journey, and non-restored pages do not start a waiting read or modify a seat',async()=>{
 const seat={phase:43,ticket:'same'};
 for(const options of [{hidden:true,transit:atBus},{transit:{...atBus,silverRide:seat}},{transit:{...atMetro,passage:seat}}]){
  const f=harness(options);f.fire('visibilitychange');f.fire('pageshow',{persisted:true});await drain();
  assert.equal(f.requests.length,0);assert.deepEqual(f.writes,[]);
 }
 const f=harness({transit:atBus});f.fire('pageshow',{persisted:false});await drain();
 assert.deepEqual(f.requests,[]);assert.deepEqual(seat,{phase:43,ticket:'same'});
});
test('an expired read may be renewed on a later real foreground without changing existing travel or equipment',async()=>{
 const f=harness({me:{carried:parcel},transit:atBus});f.fire('visibilitychange');
 await drain();assert.equal(f.requests.length,1);await f.complete(null);
 f.ctx.document.hidden=true;f.fire('visibilitychange');await drain();
 assert.equal(f.requests.length,1);
 f.ctx.document.hidden=false;f.fire('visibilitychange');await drain();
 assert.equal(f.requests.length,2);assert.equal(f.requests.at(-1).epoch,f.epoch());
 assert.equal(f.ctx.busWait,atBus.busWait);assert.equal(f.ctx.data.me.carried,parcel);assert.deepEqual(f.writes,[]);
});

test('when an ordinary world read is already blocked, both waking consumers queue only one new GET',async()=>{
 const f=harness({me:{carried:parcel},transit:atMetro});
 f.ctx.busy=true;
 f.fire('pageshow',{persisted:true});f.fire('visibilitychange');await drain();
 assert.equal(f.requests.length,0);
 f.ctx.busy=false;f.ctx.pump();await drain();assert.equal(f.requests.length,1);
 assert.equal(f.requests[0].epoch,f.epoch());await f.complete();
 assert.equal(f.requests.length,1);assert.deepEqual(f.writes,[]);
});

test('a genuine pageshow-only recovery waits for another task and does not need a visibility event',async()=>{
 const f=harness({me:{carried:parcel},transit:atBus});
 await f.fireNative('pageshow',{persisted:true});assert.equal(f.requests.length,0);
 await f.task();assert.equal(f.requests.length,1);assert.deepEqual(f.writes,[]);
 await f.complete();await f.fireNative('pageshow',{persisted:true});await f.task();
 assert.equal(f.requests.length,1);
});

test('an inflight read from a prior genuine visibility cycle cannot satisfy the next one',async()=>{
 const f=harness({me:{carried:parcel},transit:atBus});
 await f.fireNative('visibilitychange');assert.equal(f.requests.length,1);
 const first=f.requests[0].epoch;
 f.ctx.document.hidden=true;await f.fireNative('visibilitychange');
 f.ctx.document.hidden=false;await f.fireNative('visibilitychange');await f.task();
 assert.equal(f.requests.length,1);
 assert.notEqual(first,f.epoch());
 await f.complete({ok:true});
 assert.equal(f.requests.length,2);
 assert.equal(f.requests[1].epoch,f.epoch());
 await f.complete({ok:true});
 assert.deepEqual(f.writes,[]);
});
test('a fresh wake that is already hidden again does not dispatch its follow-up read',async()=>{
 const f=harness({me:{carried:parcel},transit:atBus});
 await f.fireNative('visibilitychange');
 f.ctx.document.hidden=true;await f.fireNative('visibilitychange');
 f.ctx.document.hidden=false;await f.fireNative('visibilitychange');
 f.ctx.document.hidden=true;await f.fireNative('visibilitychange');
 await f.complete({ok:true});
 assert.equal(f.requests.length,1);
 f.ctx.document.hidden=false;await f.fireNative('visibilitychange');
 assert.equal(f.requests.length,2);assert.equal(f.requests[1].epoch,f.epoch());
 await f.complete();assert.deepEqual(f.writes,[]);
});
