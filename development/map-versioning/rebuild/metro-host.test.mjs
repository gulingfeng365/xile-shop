import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine} from '../../../site/city2d-rebuild-metro.js';
import {createMetroSession} from '../../../site/city2d-rebuild-metro-session.js';
import {metroLine} from './metro-plan.mjs';
import {createMetroHost} from './metro-host.mjs';

const pin={...mapFormat,revision:'test-map',manifestDigest:'a'.repeat(64)};
const other={...pin,manifestDigest:'b'.repeat(64)};
const scope={epochId:'test',epochAt:1,cid:'traveller',generation:1};
const line=compileMetroLine(metroLine('trial','接驳线','test',[
  {id:'east',name:'东站',point:[0,-54],shaft:[0,0]},
  {id:'west',name:'西站',point:[96000,-54],shaft:[96000,0]}
]));
const lines=[line],[a,b]=line.stations;
const gate={lineId:line.id,stationId:a.id};
const enter={id:'enter',seq:0,...gate};
const reject=(reply,reason)=>assert.deepEqual(reply,{ok:false,reason});

function world() {
  let current=pin,foot=a.point;
  const tick={worldMs:1000000,motionMs:0,revision:1,protocol:railMotionProtocol,rate:50,paused:false};
  const now=()=>tick.motionMs;
  const host=createMetroHost({pin,currentPin:()=>current,lines,clock:()=>tick});
  const at=t=>{
    tick.worldMs+=Math.floor((t-tick.motionMs)*tick.rate);
    tick.motionMs=t;
  };
  const read=()=>host.read(scope);
  const act=req=>host.act(scope,req,foot);
  const client=opts=>createMetroSession({pin,lines,now,read,act,...opts});
  return {host,read,act,tick,at,client,map:p=>current=p,ground:p=>foot=p};
}

test('host isolates a verified character, rejects forged request fields, and holds a single sequence',()=>{
  const {host,read,act}=world();
  for (const absent of [null,{},'',{...scope,generation:null},{...scope,cid:''}])
    reject(host.read(absent),'scope-required');
  for (const key of ['scope','pin','point','motionMs','runId','vehicleId','seatId','ticketId','saved','proof'])
    reject(host.act(scope,{...enter,[key]:{}},a.point),'invalid-request');
  reject(host.act(scope,enter),'foot-required');
  reject(host.act(scope,enter,a.platform),'invalid-entrance');
  reject(host.act(scope,{...enter,stationId:b.id},a.point),'invalid-entrance');
  assert.equal(read().pose,null);
  const started=act(enter);
  assert.ok(started.ok);
  assert.equal(started.seq,1);
  assert.equal(started.pose.stage,'enter');
  assert.throws(()=>started.saved.proof.readyMs=0);
  assert.throws(()=>started.pose.point[0]=999);
  reject(act(enter),'out-of-date');
  reject(act({...enter,seq:1}),'visit-pending');
  reject(act({seq:1,id:'board'}),'action-unavailable');
  for (const actor of [{...scope,cid:'other'},{...scope,generation:2},{...scope,epochId:'another'},
    {...scope,epochAt:2},JSON.stringify(scope)]) {
    const packet=host.read(actor);
    assert.equal(packet.seq,0);
    assert.equal(packet.pose,null);
    reject(host.act(actor,{seq:0,id:'board'}),'action-unavailable');
  }
  assert.deepEqual(host.read({...scope}).saved,started.saved);
});

test('server alone accepts actual phase, arrival and post-landing foot before releasing the old station',()=>{
  const {host,read,act,tick,at,ground}=world();
  const start=act(enter);
  at(start.pose.proof.readyMs);
  const platform=read();
  assert.equal(platform.pose.stage,'platform');
  reject(act({seq:1,id:'board'}),'action-unavailable');
  const queue=act({id:'wait',seq:1});
  assert.ok(queue.ok);
  assert.equal(queue.pose.runId,queue.saved.runId);
  at(queue.pose.departMs);
  reject(act({id:'board',seq:2}),'action-unavailable');
  const next=act({id:'wait',seq:2});
  assert.notEqual(next.pose.runId,queue.pose.runId);
  at(next.pose.openMs-1);
  reject(act({id:'board',seq:3}),'action-unavailable');
  at(next.pose.openMs);
  const on=act({id:'board',seq:3});
  assert.equal(on.pose.stage,'ride');
  assert.equal(on.pose.trip.boardedMs,tick.motionMs);
  assert.equal(on.pose.trip.ticketId,null);
  assert.equal(on.pose.trip.seatId,null);
  reject(act({id:'exit',seq:4}),'action-unavailable');
  at(on.pose.trip.arriveMs+399);
  reject(act({id:'alight',seq:4}),'action-unavailable');
  at(on.pose.trip.arriveMs+400);
  const alighted=act({id:'alight',seq:4});
  assert.deepEqual(alighted.pose.point,b.platform);
  const exiting=act({id:'exit',seq:5});
  reject(act({id:'ack',seq:6}),'ground-unconfirmed');
  at(exiting.pose.proof.readyMs);
  assert.equal(read().pose.stage,'outside');
  assert.deepEqual(read().pose.point,b.point);
  reject(act({id:'ack',seq:6}),'ground-unconfirmed');
  reject(host.act(scope,{id:'ack',seq:6},[b.point[0]+1,b.point[1]]),'ground-unconfirmed');
  ground(b.point);
  const accepted=act({id:'ack',seq:6});
  assert.equal(accepted.seq,7);
  assert.equal(accepted.settled,true);
  ground([120000,120000]);
  assert.equal(read().pose,null);
  assert.equal(read().saved,null);
  reject(act(enter),'out-of-date');
  reject(act({...enter,seq:7}),'invalid-entrance');
  assert.equal(read().settled,true);
});

test('clock and map failures do not consume an action, downgrade the clock or change the actor',()=>{
  const {read,act,tick,at,map}=world();
  const entered=act(enter);
  at(entered.pose.proof.readyMs);
  const before=read();
  tick.paused=true;tick.rate=0;
  reject(act({id:'wait',seq:1}),'paused');
  assert.equal(read().pose.blocked,'paused');
  tick.paused=false;tick.rate=1.5;tick.revision=2;
  assert.equal(read().seq,1);
  const original={...tick};
  for (const change of [{motionMs:-1},{worldMs:1},{revision:1},{protocol:'legacy-50'},{rate:80}]) {
    Object.assign(tick,change);
    reject(act({id:'wait',seq:1}),'clock-unavailable');
    Object.assign(tick,original);
  }
  map(other);
  reject(read(),'map-unavailable');
  reject(act({id:'wait',seq:1}),'map-unavailable');
  map(pin);
  assert.deepEqual(read().pose.point,before.pose.point);
  assert.equal(act({id:'wait',seq:1}).seq,2);
});

test('client sends intent only, waits for the host, and cannot locally advance an unconfirmed action',async()=>{
  const {client,act,read}=world();
  let resolve,sent;
  const s=client({act:request=>new Promise(done=>{resolve=done;sent=request;})});
  assert.ok(await s.sync());
  const entering=s.enter({...gate,point:b.point,motionMs:999999});
  assert.deepEqual(JSON.parse(JSON.stringify(sent)),enter);
  assert.ok(s.pending());
  assert.equal(s.pose(),null);
  assert.equal(await s.enter(gate),false);
  resolve(act(sent));
  assert.ok(await entering);
  assert.equal(s.pose().stage,'enter');
  assert.deepEqual(s.pose().point,read().pose.point);
  assert.equal(s.pending(),false);
  assert.equal(await s.act('board'),false);
});

test('authenticated reloads preserve the accepted train, stale tabs resync, ground handoff is not replayed',async()=>{
  const {client,at,ground,read}=world();
  const one=client(),two=client();
  assert.ok(await one.sync());
  assert.ok(await one.enter(gate));
  at(one.pose().proof.readyMs);
  one.step();
  assert.ok(await one.act('wait'));
  assert.ok(await two.sync());
  assert.equal(two.pose().runId,one.pose().runId);
  assert.ok(await one.act('board'));
  assert.equal(await two.act('board'),false);
  assert.equal(two.lastError(),'out-of-date');
  assert.equal(two.pose().stage,'ride');
  assert.equal(two.pose().trip.vehicleId,one.pose().trip.vehicleId);
  at(one.pose().arriveMs+500);
  assert.ok(await two.sync());
  assert.equal(two.pose().status,'ready-to-alight');
  assert.ok(await two.act('alight'));
  assert.ok(await two.act('exit'));
  at(two.pose().proof.readyMs);
  assert.equal(two.step().stage,'exit');
  assert.ok(two.pending());
  assert.ok(await two.sync());
  assert.equal(two.pose().stage,'outside');
  assert.equal(await two.acknowledge(),false);
  assert.equal(two.pose().stage,'outside');
  ground(two.pose().point);
  assert.ok(await two.acknowledge());
  assert.equal(two.pose(),null);
  ground([999999,999999]);
  const reloaded=client();
  assert.ok(await reloaded.sync());
  assert.equal(reloaded.settled(),true);
  assert.equal(reloaded.pose(),null);
  assert.equal(read().pose,null);
});

test('clock extrapolation is 1x in motion units, rejects corrupt packets and never admits a predicted action',async()=>{
  const {client,read,at}=world();
  let local=0;
  const s=client({now:()=>local});
  assert.ok(await s.sync());
  assert.ok(await s.enter(gate));
  const start=s.pose();
  local+=300;
  assert.equal(s.step().remainingMs,start.remainingMs-300);
  local=start.proof.readyMs;
  assert.equal(s.step().stage,'platform');
  assert.equal(await s.act('wait'),false);
  assert.equal(s.lastError(),'action-unavailable');
  assert.equal(s.pose().stage,'enter');
  at(local);
  assert.ok(await s.sync());
  assert.equal(s.pose().stage,'platform');
  for (const mutate of [
    q=>q.pin=other,q=>q.clock.protocol='legacy',q=>q.pose.point[0]++,
    q=>q.saved.proof.readyMs++,q=>q.pose.proof.manifestDigest=other.manifestDigest]) {
    const altered=structuredClone(read());mutate(altered);
    const trial=client({read:()=>altered});
    assert.equal(await trial.sync(),false);
    assert.equal(trial.pose(),null);
  }
});

test('the shared session planner follows the verified host phase and refreshes an expired anchor',async()=>{
  const {client,read,at}=world();
  let local=0,reads=0;
  const s=client({now:()=>local,read:()=>{reads++;return read();}});
  const from={id:'from',point:[a.point[0]-24,a.point[1]]};
  const to={id:'to',point:[b.point[0]+24,b.point[1]]};
  const ground={walk(p,q){
    if (Math.abs(p[0]-q[0])!==24) return null;
    return {points:[p,q],streets:['platform'],distanceM:1};
  }};
  const plan=()=>s.plan({from,to,ground});
  assert.ok(await s.sync());
  assert.equal(reads,1);
  local=160;
  const result=plan();
  assert.equal(result.startMs,160);
  assert.equal(result.entry.lineId,line.id);
  assert.equal(result.entry.stationId,a.id);
  const selected={from,to,ground,lineId:line.id,entryId:a.id,exitId:b.id,requireMetro:true};
  assert.deepEqual(s.plan(selected),result);
  for(const change of [{lineId:'unknown'},{entryId:b.id},{exitId:a.id}])
    assert.equal(s.plan({...selected,...change}),null);
  assert.equal(read().pose,null);
  assert.equal(s.pose(),null);
  local=31000;at(local);
  assert.equal(plan(),null);
  assert.equal(s.lastError(),'clock-expired');
  assert.equal(s.pending(),true);
  assert.ok(await s.sync());
  assert.equal(reads,2);
  assert.equal(plan().startMs,31000);
  assert.equal(read().seq,0);
  assert.ok(await s.enter(plan().entry));
});
