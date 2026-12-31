import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {blockKey} from '../../../site/city2d-grid.js';
import {layoutBlock,streetRect} from '../../../site/city2d-rebuild-block.js';
import {createRebuildTransit} from '../../../site/city2d-rebuild-transit.js';
import {lines,stops} from '../../../site/city2d-transit.js';
import {terminals,ordinaryRailGate} from '../../../site/city2d-hubs.js';
import {metro2Gate,metro2Name,metro2Stops,metro2SampleAtMotion} from '../../../site/city2d-corridors.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {aircraft,dispatchFlight,flightGate,flightPlan} from '../../../site/city2d-aviation.js';
import {persistBoardedRide,readBoardedRide} from '../../../site/city2d-bus-ride-resume.js';
import {railAction,metro2Action} from '../../society/rail-life.mjs';
import {designService} from './services.mjs';
import {protectedTransitSources} from './transit-sources.mjs';

const pin={...mapFormat,revision:'offline-transit-test',manifestDigest:'b'.repeat(64)};
const scope='a'.repeat(64);
const owner=()=>({scope,me:{cid:'test-rider',generation:1},now:1200000,motionMs:3200});
const check=(ok,msg)=>assert.ok(ok,msg);
const clock=motionMs=>({protocol:railMotionProtocol,paused:false,rate:1.5,motionMs});
const sources=protectedTransitSources(pin);
const halls=new Map();
for (const [i,t] of terminals.entries()) {
  const id='metro-'+blockKey(t.i,t.j);
  const spec=designService(t.mode==='航空'?'airport':'terminal');
  const lot={spec,id,district:'test',source:{terminalMode:t.mode}};
  const {lots}=layoutBlock(streetRect(t.i,t.j,3,3),i%2===1,i%4<2?[lot]:[],i%4<2?[]:[lot]);
  halls.set(id,lots[0]);
}
const use=options=>createRebuildTransit({pin,...sources,lot:id=>halls.get(id),...options});
const first={line:'silver-bus:01',from:'大学路',to:'银杏路'};
const next={line:metro2Name,from:metro2Stops[0],to:metro2Stops[1]};

test('original public catalogue is distinct from a verified ride or charter',()=>{
  const api=use();
  assert.equal(stops.size,21019);
  assert.equal(lines.length,20654);
  for (const [name] of stops) assert.equal(api.station(name).id,name);
  for (const l of lines) {
    const info=api.line(l.name);
    assert.equal(info.operating,null);
    assert.equal(info.mode,l.mode);
    assert.deepEqual(info.path,l.path);
  }
  for (const l of lines.filter(l=>l.mode==='航空')) {
    const [from,to]=l.path;
    assert.equal(api.resolve({line:l,from,to}),null);
  }
  assert.equal(api.resolve({...first,line:'银杏 1 路'}),null);
  assert.equal(api.resolve({...next,to:'喜乐大学城'}),null);
  assert.equal(api.resolve({...next,mode:'有轨电车'}),null);
  assert.equal(api.station('杏花北苑西南站').curbId,'apricot-six:杏花北苑西南站');
});

test('bus to metro uses a swept footpath, the original A exit and the indoor gate',async()=>{
  const api=use(),p=await api.transfer(first,next);
  assert.equal(p.from.id,'silver-right:银杏路');
  assert.equal(p.to.id,'metro-0');
  assert.deepEqual(p.to.local,[metro2Gate.x,metro2Gate.y]);
  assert.deepEqual(p.points[0],p.from.point);
  assert.deepEqual(p.points.at(-1),p.to.point);
  assert.equal(p.distanceM,routeMetres(p.points));
  assert.ok(p.outdoorM>routeMetres([p.from.street,p.to.street]));
  assert.ok(p.distanceM>p.outdoorM);
  for (const walk of [()=>null,(a,b)=>({points:[a,b],streets:[],distanceM:0}),
    (a,b)=>({points:[b,a],streets:[],distanceM:routeMetres([a,b])})])
    assert.equal(await use({walk}).transfer(first,next),null);
  const missing=use({platform:()=>null});
  assert.equal(await missing.transfer(first,next),null);
});

test('same rail service, role and active clock survive a move, only a receipt confirms exit',async()=>{
  for (const line of lines.filter(l=>['高铁','普通铁路'].includes(l.mode))) {
    for (const [from,to] of [line.path,line.path.toReversed()]) {
      const live=owner(),readAccepted=()=>live,api=use({readAccepted});
      const {boarding,alighting}=api.resolve({line,from,to});
      const ordinary=line.mode==='普通铁路';
      assert.equal(boarding.checkpoint,ordinary?'ordinaryRail':'service');
      assert.equal(alighting.name,to);
      assert.equal(boarding.level,1);
      assert.deepEqual(boarding.street,sources.terminal(boarding.id,pin).point);
      assert.notDeepEqual(boarding.street,api.cityHall(boarding.id).point);
      assert.equal(api.cityHall(boarding.id).checkpoint,null);
      const command={op:'board',line:line.name,from,to,request:'test-original-ride'};
      const gate=ordinary?ordinaryRailGate:metro2Gate;
      assert.deepEqual(boarding.local,[gate.x,gate.y]);
      railAction(live,live.me,command,check,{x:boarding.local[0],y:boarding.local[1],room:boarding.room},clock(live.motionMs));
      const ride=live.me.railJourney;
      Object.assign(ride,{cid:live.me.cid,worldScope:scope});
      const saved=structuredClone(live);
      live.motionMs+=100;
      const result=await api.resume(saved);
      assert.equal(result.status,'riding');
      assert.equal(result.run.id,ride.id);
      assert.equal(result.elapsedMs,100);
      assert.equal(result.alighting.name,to);
      assert.equal(result.seatId,null);
      assert.ok(!JSON.stringify(result).includes(scope));
      const changed=structuredClone(saved);
      changed.me.railJourney.id+='-other';
      assert.equal((await api.resume(changed)).status,'pending');
      assert.equal((await use({readAccepted,terminal:()=>null}).resume(saved)).status,'pending');
      assert.equal((await use({readAccepted,lot:()=>null}).resume(saved)).status,'riding');
      live.motionMs=ride.arriveMotion;live.now=ride.until;
      assert.equal((await api.resume(saved)).status,'awaiting-exit');
      railAction(live,live.me,{op:'arrive',line:line.name,journey:ride.id},check,null,clock(live.motionMs));
      assert.equal((await api.resume(saved)).status,'arrived');
      live.me.railHistory[0].confirmedMotion--;
      assert.equal((await api.resume(saved)).status,'pending');
    }
  }
});

test('G102 to K102 shares a terminal, retaining separate platform checkpoints',async()=>{
  const api=use({walk:()=>assert.fail('indoor transfer should stay inside')});
  const [from,to]=api.line('G102').path;
  const transfer=await api.transfer({from,to,line:'G102'},{from:to,to:from,line:'K102'});
  assert.equal(transfer.from.room,transfer.to.room);
  assert.notDeepEqual(transfer.from.local,transfer.to.local);
  assert.equal(transfer.outdoorM,0);
  assert.equal(transfer.distanceM,routeMetres(transfer.points));
});

test('metro uses the original timetable, not calendar deadlines or a later service',async()=>{
  const live=owner(),api=use({readAccepted:()=>live});
  const state=metro2SampleAtMotion(live.motionMs);
  assert.deepEqual(api.sample(metro2Name,live.motionMs),state);
  const action={op:'board',service:state.id,from:state.from,to:state.to};
  metro2Action(live,live.me,action,{room:'metro-0:1',...metro2Gate},check,clock(live.motionMs));
  const saved=structuredClone(live);
  const wrong=structuredClone(saved);
  wrong.me.metro2Journey.id+='-later';
  assert.equal((await api.resume(wrong)).status,'pending');
  live.now=state.until*5;
  assert.equal((await api.resume(saved)).status,'riding');
  live.motionMs=state.until/50;
  assert.equal((await api.resume(saved)).status,'awaiting-exit');
  metro2Action(live,live.me,{op:'arrive',service:state.id},null,check,clock(live.motionMs));
  assert.equal((await api.resume(saved)).status,'arrived');
});

test('air dispatch reuses both endpoints and original debit, with no new charge',async()=>{
  const live={...owner(),treasury:0},api=use({readAccepted:()=>live});
  const command={origin:0,destination:2,model:0};
  const plan=flightPlan(0,2,0);
  const [fee]=dispatchFlight(live,live.me,command,{...flightGate,room:plan.gate},check);
  const saved=structuredClone(live);
  assert.equal((await api.resume(saved)).status,'pending');
  live.ledger=[{world_ms:live.now,delta:fee}];
  const before=structuredClone(live);
  const result=await api.resume(saved);
  assert.equal(result.status,'riding');
  assert.equal(result.line.name,aircraft[0].name);
  assert.equal(result.boarding.room,plan.gate);
  assert.deepEqual(result.boarding.local,[flightGate.x,flightGate.y]);
  assert.deepEqual(result.boarding.street,sources.terminal(result.boarding.id,pin).point);
  assert.notDeepEqual(result.boarding.street,api.cityHall(result.boarding.id).point);
  assert.equal(result.alighting.name,plan.to);
  assert.deepEqual(live,before);
  live.ledger[0].world_ms++;
  assert.equal((await api.resume(saved)).status,'pending');
});

test('physical bus retains the accepted vehicle, cycle and seat across a pause',async()=>{
  for (const b of sources.buses) {
    const live=owner(),api=use({readAccepted:()=>live});
    const bus=b.at(live.motionMs),memory=new Map();
    const storage={setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)};
    assert.equal(api.sample(b.key,live.motionMs).cycle,bus.cycle);
    const ride={key:b.key,from:bus.atStop,to:bus.nextStop,scope,
      cycle:bus.cycle,vehicleId:bus.vehicleId,boardedPhase:live.motionMs,
      arrivalPhase:bus.arrivalPhase,serviceRevision:bus.groundRevision,lastPhase:live.motionMs,wallAt:1};
    assert.equal(persistBoardedRide(storage,scope,ride),true);
    live.busRide=readBoardedRide(storage,scope);
    const saved=structuredClone(live);
    live.motionMs+=12000;
    assert.equal((await api.resume(saved)).status,'riding');
    const before=structuredClone(live);
    for (const patch of [{vehicleId:'other'},{cycle:1},{arrivalPhase:ride.arrivalPhase+1},{seatId:'changed'}]) {
      const changed=structuredClone(saved);
      Object.assign(changed.busRide,patch);
      assert.equal((await api.resume(changed)).status,'pending');
    }
    assert.deepEqual(live,before);
    live.motionMs=ride.arrivalPhase;
    assert.equal((await api.resume(saved)).status,'awaiting-exit');
  }
});

test('a changed map, role or unavailable reader cannot reissue or redirect a trip',async()=>{
  const actor=owner();
  const saved=structuredClone(actor);
  assert.equal((await use().resume(saved)).status,'pending');
  assert.equal((await use({readAccepted:()=>{throw Error('unavailable')}}).resume(saved)).status,'pending');
  const changed={...pin,revision:'next'};
  assert.throws(()=>use({pin:changed}),/stale/);
  let current=pin;
  const moving=use({currentPin:()=>current,readAccepted:async()=>{current=changed;return actor;}});
  await assert.rejects(moving.resume(saved),/stale/);
  assert.throws(()=>moving.station(metro2Stops[0]),/stale/);
  current=pin;
  const walk=async()=>{current=changed;return null;};
  await assert.rejects(use({currentPin:()=>current,walk}).transfer(first,next),/stale/);
});
