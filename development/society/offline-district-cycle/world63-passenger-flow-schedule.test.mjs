import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crosstown} from '../../../site/city2d-crosstown.js';
import {metro2Name,metro2Stops} from '../../../site/city2d-corridors.js';
import {passengerScene} from './world63-passenger-flow.mjs';
import {createPassengerSchedule,advancePassengerSchedule} from './world63-passenger-flow-schedule.mjs';

const cross=crosstown({list:[{city:0,number:1,hub:'总统府站',name:'1 路'}]},new Map());
const entry=cross.book.list[0], leg=entry.legs[0];
const startMs=Date.UTC(2026,11,27), key=entry.id+'/1';
const line={entry,direction:1,capacity:2};
const metro={vehicleId:'fixture.train',capacity:2};
const setup=(options={})=>createPassengerSchedule({cross,lines:[line],population:20,
  startMs,motionMs:0,worldMsPerMotionMs:1,...options});
const trip=(cid,t=0,props={})=>({id:cid+'.'+t,atMs:startMs+t,cid,service:key,from:leg.from,to:leg.to,...props});
const trio=['A','B','C'].map(cid=>trip(cid));
const persist=s=>JSON.parse(JSON.stringify(s));
const advance=(s,t,arrivals=[],extra={})=>advancePassengerSchedule(s,{cross,nowMs:startMs+t,arrivals,...extra});
const first=cross.next(0,leg.key,leg.from), arrival=cross.at({},first+1,leg.key).arrivalPhase;
const second=cross.next(arrival,leg.key,leg.from);

test('actual 1 路 first two vehicles: full, wait, unload, next pickup, no repeated door on a saved boundary',()=>{
  let s=advance(setup(),Math.ceil(first)-1,trio);
  assert.equal(s.flow.waiting.length,3);
  assert.equal(s.flow.boarded,0);
  s=advance(s,Math.ceil(first));
  assert.equal(s.flow.leftBehind,1);
  assert.deepEqual(s.flow.waiting.map(p=>p.cid),['C']);
  assert.deepEqual(s.flow.events.map(e=>e.ids[0]),['A','B']);
  assert.equal(s.flow.vehicles.find(v=>v.load===2).vehicleId,cross.at({},first+1,leg.key).vehicleId);
  assert.deepEqual(advance(persist(s),Math.ceil(first),trio),s);
  s=advance(s,Math.ceil(arrival));
  assert.equal(s.flow.completed,2);
  assert.equal(passengerScene(s.flow).waiting[0].sinceMs,startMs);
  s=advance(s,Math.ceil(second));
  assert.equal(s.flow.boarded,3);
  assert.equal(s.flow.waitMs,2*Math.ceil(first)+Math.ceil(second));
  assert.equal(s.flow.vehicles.find(v=>v.load===1).vehicleId,cross.at({},second+1,leg.key).vehicleId);
  const final=Math.ceil(cross.at({},second+1,leg.key).arrivalPhase);
  s=advance(s,final);
  assert.equal(s.flow.completed,3);
  assert.deepEqual(s,advance(setup(),final,trio));
});

test('absolute 1.5x, 50x and shifted motion clocks round only after conversion and keep the same run',()=>{
  for (const rate of [1.5,50]) {
    const motionMs=120000;
    const firstWorld=Math.ceil((first-motionMs)*rate);
    const initial=setup({worldMsPerMotionMs:rate,motionMs,calendarOffsetMs:3600000});
    let s=advance(initial,firstWorld-1,trio);
    assert.equal(s.flow.boarded,0);
    s=advance(s,firstWorld);
    assert.equal(s.flow.boarded,2);
    assert.equal(s.flow.travelMinute,540+Math.floor(firstWorld/60000));
    const end=Math.ceil((arrival-motionMs)*rate);
    assert.deepEqual(advance(s,end),advance(initial,end,trio));
  }
});

test('one individual cannot be waiting, on a bus and making the return trip; busy drivers are excluded',()=>{
  const reverse={...line,direction:-1};
  const back=entry.legs[entry.legs.length/2];
  const rideHome=t=>trip('A',t,{service:entry.id+'/-1',from:back.from,to:back.to});
  let s=advance(setup({lines:[line,reverse]}),300000,
    [trip('A'),rideHome(10),rideHome(150000),trip('driver'),rideHome(260000)],{busyCids:['driver']});
  assert.equal(s.skipped.busy,1);
  assert.equal(s.skipped.active,2);
  assert.equal(s.flow.entered,2);
  assert.equal(s.flow.completed,1);
  assert.equal(s.flow.waiting.length,1);
  s=advance(s,680000);
  assert.equal(s.flow.completed,2);
});

test('migration can reduce capacity below in-flight riders without losing them or admitting extra demand',()=>{
  const s=advance(setup(),140000,trio.slice(0,2));
  const moved=advance(s,150000,[trip('C',145000)],{population:0});
  assert.equal(moved.flow.population,0);
  assert.equal(moved.skipped.population,1);
  assert.equal(moved.flow.vehicles.find(v=>v.load).load,2);
  const end=advance(moved,300000);
  assert.equal(end.flow.completed,2);
  const grown=advance(end,350000,[trip('C',340000)],{population:1});
  assert.equal(grown.flow.entered,3);
  assert.equal(grown.flow.waiting.length,1);
});

test('verified alight-only terminus survives checkpoints, all intermediate stops and competing directions',()=>{
  const out=entry.legs.slice(0,entry.legs.length/2);
  let phase=first;
  const times=[];
  for (const leg of out) {
    const bus=cross.at({},phase+1,leg.key);
    times.push(Math.ceil(phase));
    phase=bus.arrivalPhase;
  }
  const arrivals=trio.map(p=>({...p,to:out.at(-1).to}));
  const initial=setup({lines:[line,{...line,direction:-1}],metro});
  let s=initial;
  for (const t of times) s=advance(persist(s),t,arrivals);
  assert.ok(s.terminals.some(r=>r.ride.to===out.at(-1).to));
  assert.equal(s.flow.completed,0);
  s=advance(persist(s),Math.ceil(phase));
  assert.equal(s.flow.completed,2);
  assert.deepEqual(s,advance(initial,Math.ceil(phase),arrivals));
  assert.deepEqual(advance(persist(s),Math.ceil(phase),arrivals),s);
});

test('metro 2 opens at actual door threshold, changes direction under one train id, preserves waiting rider',()=>{
  const initial=setup({lines:[],metro});
  const [from,to]=metro2Stops;
  const arrivals=trio.map(p=>({...p,from,to,service:metro2Name+'/1'}));
  arrivals.push(trip('return',100000,{from:to,to:from,service:metro2Name+'/-1'}));
  let s=advance(initial,299,arrivals.slice(0,3));
  assert.equal(s.flow.boarded,0);
  s=advance(s,300);
  assert.equal(s.flow.boarded,2);
  s=advance(s,170300,arrivals);
  assert.equal(s.flow.completed,2);
  assert.equal(s.flow.boarded,3);
  s=advance(s,510300);
  assert.equal(s.flow.completed,4);
  assert.equal(s.flow.vehicles.length,1);
  assert.deepEqual(s,advance(initial,510300,arrivals));
});

test('a full day is identical in one advance and segmented JSON recovery, without historical receipt growth',()=>{
  const initial=setup({metro,lines:[line,{...line,direction:-1}]});
  const arrivals=Array.from({length:100},(_,i)=>trip('A'+(i%6),i*511000));
  const end=86400000;
  const whole=advance(initial,end,arrivals);
  let s=initial;
  for (let t=389903;t<end;t+=389903) {
    s=advance(persist(s),t,arrivals.filter(a=>a.atMs<=startMs+t));
  }
  s=advance(persist(s),end,arrivals);
  assert.equal(s.flow.completed,100);
  assert.ok(s.visits>6000);
  assert.deepEqual(s,whole);
  assert.deepEqual(s.flow.receipts,[]);
  assert.deepEqual(s.boundary,[]);
  assert.ok(s.flow.vehicles.length<16);
  assert.ok(JSON.stringify(s).length<18000);
});

test('invalid replay, change of timetable and clock reversal fail atomically',()=>{
  const s=advance(setup(),10,[trip('A',10)]), copy=persist(s);
  assert.throws(()=>advance(s,9),/boundary/);
  assert.throws(()=>advance(s,10,[trip('A',10,{cid:'B'})]),/conflicting/);
  assert.throws(()=>advance(s,11,[trip('C',12)]),/arrival time/);
  assert.throws(()=>advance(s,11,[trip('C',11,{to:'unknown'})]),/scheduled trip/);
  assert.throws(()=>advance(s,200000,[],{cross:{at:()=>null}}),/timetable/);
  assert.deepEqual(s,copy);
});
