import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {metroLine} from './metro-plan.mjs';
import {createMetroHost} from './metro-host.mjs';

const old={...mapFormat,revision:'old',manifestDigest:'3'.repeat(64)};
const next={...mapFormat,revision:'new',manifestDigest:'4'.repeat(64)};
const change=[{kind:'building',id:'home',layer:'buildings',
  before:{district:'area',bounds:[0,0,72,144],plots:['home'],streets:['road']},
  after:{district:'area',bounds:[0,0,72,148],plots:['home'],streets:['road']}}];
const raw=metroLine('branch','双向接驳','area',[
  {id:'a',name:'青田南',point:[0,-54],shaft:[0,0]},
  {id:'b',name:'青田北',point:[96000,-54],shaft:[96000,0]}
]);
function snapshot(pin,line=raw) {
  const ref={id:'area',digest:pin.manifestDigest,lines:[line.id]};
  const amendment=pin===next?{parent:old,changes:change}:null;
  return {pin,ref:()=>ref,manifest:{districts:[ref],amendment},
    district:async()=>({metro:{lines:[line]}})};
}
const event=(a,b)=>mapUpdate(a.pin,b.pin,a.pin===old?change:
  change.map(c=>({...c,before:c.after,after:c.before})));
const one=snapshot(old),two=snapshot(next);
function fixture(){
  let now=0,current=old;
  const clock=()=>({worldMs:now*50,motionMs:now,rate:50,revision:1,protocol:railMotionProtocol,paused:false});
  const host=createMetroHost({pin:old,currentPin:()=>current,lines:[raw],clock});
  const read=()=>host.read('player');
  const act=(id,fields={},foot=raw.stations[0].point)=>host.act('player',{seq:read().seq,id,...fields},foot);
  const enter=()=>act('enter',{lineId:raw.id,stationId:'a',exitId:'a'});
  const stage=(a,b,e=event(a,b))=>host.stageMapChange({previous:a,current:b,event:e});
  async function swap(){
    const [a,b]=current===old?[one,two]:[two,one],before=read();
    assert(before.ok);
    const transition=await stage(a,b);
    assert.equal(read().reason,'map-update-pending');
    assert.equal(host.act('player',{id:'wait',seq:before.seq}).reason,'map-update-pending');
    transition.commit();
    current=b.pin;
    const result=read();
    assert(result.ok);
    assert.equal(result.seq,before.seq+1);
    assert.deepEqual(result.pin,b.pin);
    if(result.saved){
      assert.equal(result.saved.proof.revision,b.pin.revision);
      assert.equal(result.saved.proof.manifestDigest,b.pin.manifestDigest);
    }
    assert.equal(result.pose?.stage,before.pose?.stage);
    assert.deepEqual(result.pose?.point,before.pose?.point);
    assert.equal(result.pose?.runId,before.pose?.runId);
    assert.equal(host.act('player',{id:'exit',seq:before.seq}).reason,'out-of-date');
    assert.equal(host.read('other').pose,null);
    return result;
  }
  return {act,enter,at:x=>{assert(x>=now);now=x},stage,swap,read};
}

test('live owner moves all stages across approved map swaps, including undo and unacknowledged exits',async()=>{
  const {enter,act,at,swap,read}=fixture();
  const start=enter();
  assert.equal(start.pose.stage,'enter');
  await swap();
  at(start.pose.proof.readyMs);
  assert.equal(read().pose.stage,'platform');
  await swap();
  const waiting=act('wait');
  assert(waiting.ok);
  await swap();
  at(Math.max(waiting.clock.motionMs,waiting.pose.openMs));
  const riding=act('board');
  assert.equal(riding.pose.stage,'ride');
  at(riding.pose.trip.boardedMs+10000);
  const migrated=await swap();
  assert.equal(migrated.pose.trip.vehicleId,riding.pose.trip.vehicleId);
  assert.equal(migrated.pose.trip.boardedMs,riding.pose.trip.boardedMs);
  assert.equal(migrated.pose.trip.arriveMs,riding.pose.trip.arriveMs);
  at(riding.pose.trip.arriveMs+400);
  assert.equal(act('alight').pose.stage,'platform');
  await swap();
  const exit=act('exit');
  assert.equal(exit.pose.stage,'exit');
  await swap();
  at(exit.pose.proof.readyMs);
  assert.equal(read().pose.stage,'outside');
  await swap();
  assert.equal(act('ack').reason,'ground-unconfirmed');
  assert.equal(act('ack',{},raw.stations[1].point).settled,true);
  assert.equal((await swap()).pose,null);
});

test('a rejected amendment, foreign update or cancelled owner never overwrites a transport receipt',async()=>{
  const {enter,stage,read}=fixture(),original=enter();
  await assert.rejects(stage(one,snapshot(next,{...raw,headwayMs:300000})),/cannot preserve/);
  assert.deepEqual(read(),original);
  await assert.rejects(stage(one,two,{...event(one,two),districts:[]}),/cannot preserve/);
  assert.deepEqual(read(),original);
  const staged=await stage(one,two);
  await assert.rejects(stage(one,two),/already pending/);
  staged.cancel();
  assert.throws(()=>staged.commit(),/cancelled/);
  assert.deepEqual(read(),original);
});
