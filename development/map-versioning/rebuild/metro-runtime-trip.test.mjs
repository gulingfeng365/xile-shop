import test from 'node:test';
import assert from 'node:assert/strict';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {compileMetroLine,createRebuildMetro} from '../../../site/city2d-rebuild-metro.js';
import {createMetroVisit,resumeMetroVisit} from '../../../site/city2d-rebuild-metro-trip.js';
import {metroLine} from './metro-plan.mjs';

const pin={...mapFormat,revision:'metro-test',manifestDigest:'1'.repeat(64)};
const other={...pin,revision:'another-map'};
const gate=(id,x,y)=>({id,name:id,point:[x,y-54],shaft:[x,y]});
const raw=metroLine('branch','地铁','test',[gate('centre',0,0),gate('edge',100000,90000)]);
const second=gate('additional',98900,91000),end=raw.stations[1];
end.exits=[{...second,platform:end.platform,depthM:18,galleryDepthM:12,
  access:[second.point,second.shaft,[100000,91000],end.shaft,end.platform]}];
const line=compileMetroLine(raw),[a,b]=line.stations;
const make=()=>{
  const time={protocol:railMotionProtocol,motionMs:0,paused:false};
  const session=opts=>createRebuildMetro({pin,lines:[line],clock:()=>time,...opts});
  const enter=opts=>createMetroVisit({
    metro:session(),lineId:line.id,stationId:a.id,point:a.point,...opts
  });
  const restore=(saved,proof,opts)=>resumeMetroVisit({
    metro:session({readAccepted:()=>proof,...opts}),saved
  });
  return {time,session,enter,restore};
};

test('manual controls bind each prompt to an accepted queue, car and doorway',()=>{
  const {time,enter}=make();
  assert.equal(enter({stationId:'missing'}),null);
  assert.equal(enter({exitId:'wrong'}),null);
  assert.equal(enter({point:a.platform}),null);
  const visit=enter();
  assert.deepEqual(visit.actions(),[]);
  assert.equal(visit.act('wait'),false);
  time.motionMs=visit.pose().proof.readyMs;
  assert.equal(visit.step().stage,'platform');
  assert.equal(visit.act('board'),false);
  assert.equal(visit.act('wait'),true);
  assert.equal(visit.actions().find(q=>q.id==='board').disabled,false);
  const missed=visit.pose().runId;
  time.motionMs=visit.pose().departMs;
  assert.equal(visit.act('board'),false);
  assert.equal(visit.pose().runId,null);
  assert.equal(visit.act('wait'),true);
  assert.notEqual(visit.pose().runId,missed);
  assert.equal(visit.actions().find(q=>q.id==='board').disabled,true);
  time.motionMs=visit.pose().openMs;
  assert.equal(visit.step().status,'ready-to-board');
  assert.equal(visit.act('board'),true);
  assert.equal(visit.act('exit'),false);
  assert.equal(visit.act('alight'),false);
  time.motionMs=visit.pose().trip.arriveMs+500;
  assert.equal(visit.step().stage,'ride');
  assert.equal(visit.pose().status,'ready-to-alight');
  assert.equal(visit.act('alight'),true);
  assert.deepEqual(visit.pose().point,b.platform);
  assert.equal(visit.act('exit:unknown'),false);
  assert.equal(visit.act('exit:additional'),true);
  assert.equal(visit.pose().stage,'exit');
  time.motionMs=visit.pose().proof.readyMs;
  assert.equal(visit.step().stage,'outside');
  assert.deepEqual(visit.pose().point,second.point);
  assert.equal(visit.save(),null);
  assert.deepEqual(visit.actions(),[]);
});

test('recovery replays only a trusted car, entrance or landing at the live clock',async()=>{
  const {time,enter,restore}=make();
  let visit=enter();
  async function check(forge) {
    const save=JSON.parse(JSON.stringify(visit.save()));
    const proof=visit.pose().proof;
    assert.deepEqual(save.proof,proof);
    assert.equal(Object.hasOwn(save,'point'),false);
    assert.equal(Object.hasOwn(proof,'point'),false);
    assert.equal(await restore(save,null),null);
    assert.equal(await restore(save,{...proof,revision:other.revision}),null);
    assert.equal(await restore({...save,proof:{...save.proof,...forge}},proof),null);
    assert.equal(await restore({...save,proof:{...save.proof,...forge}},{...proof,...forge}),null);
    assert.equal(await restore(save,proof,{pin:other}),null);
    const next=await restore({...save,point:[999,999],motionMs:1e11},proof);
    assert.ok(next);
    assert.deepEqual(next.pose().point,visit.pose().point);
    assert.equal(next.pose().stage,visit.pose().stage);
    assert.deepEqual(next.save(),save);
    visit=next;
  }
  time.motionMs=6500;
  assert.equal(visit.step().status,'lift');
  await check({readyMs:12});
  time.motionMs=visit.pose().proof.readyMs;
  visit.step();visit.act('wait');
  await check({exitId:'unknown'});
  assert.equal(visit.act('board'),true);
  time.motionMs=visit.pose().trip.departMs+5000;
  visit.step();
  await check({boardedMs:0});
  time.motionMs=visit.pose().trip.arriveMs+500;
  assert.equal(visit.act('alight'),true);
  await check({arrivedMs:0});
  assert.equal(visit.act('exit:additional'),true);
  time.motionMs+=25000;
  assert.equal(visit.step().depthM,12);
  await check({startedMs:0});
  const save=visit.save();
  time.motionMs=save.proof.readyMs+1000;
  const returned=await restore(save,save.proof);
  assert.equal(returned.pose().stage,'outside');
  assert.deepEqual(returned.pose().point,second.point);
});

test('clock, pause, reload and stale map failures preserve the last verified point and save',async()=>{
  const {time,enter,restore,session}=make();
  let current=pin;
  const visit=enter({metro:session({currentPin:()=>current})});
  time.motionMs=visit.pose().proof.readyMs;
  visit.step();visit.act('wait');
  const original=visit.save();
  const point=visit.pose().point;
  time.paused=true;
  assert.equal(visit.step().blocked,'paused');
  assert.ok(visit.actions().every(q=>q.disabled));
  assert.equal(visit.act('board'),false);
  const reloaded=await restore(original,original.proof);
  assert.ok(reloaded);
  assert.deepEqual(reloaded.save(),original);
  time.paused=false;
  assert.equal(reloaded.step().runId,original.runId);
  time.protocol='wrong-clock';
  assert.equal(visit.step().blocked,'clock-unavailable');
  assert.equal(visit.act('exit'),false);
  assert.deepEqual(visit.pose().point,point);
  time.protocol=railMotionProtocol;
  current=other;
  assert.equal(visit.step().blocked,'map-unavailable');
  assert.equal(visit.act('board'),false);
  assert.deepEqual(visit.save(),original);
  await assert.doesNotReject(async()=>{
    assert.equal(await restore(original,null,{readAccepted:()=>{throw Error('offline');}}),null);
  });
});

test('three-stop destination selection changes the accepted ticketless run without bypassing stops',()=>{
  const track=[[0,0],[30000,0],[60000,0]];
  const stations=track.map(([x],i)=>{
    const platform=[x,-50.4],shaft=[x,-146.4],point=[x,-200.4];
    return {id:'s'+i,name:'站'+i,trackIndex:i,point,platform,shaft,depthM:18,access:[point,shaft,platform]};
  });
  const l={id:'many',name:'三站',district:'test',mode:'地铁',track,stations};
  const t={protocol:railMotionProtocol,motionMs:0,paused:false};
  const metro=createRebuildMetro({pin,lines:[l],clock:()=>t});
  const visit=createMetroVisit({metro,lineId:l.id,stationId:'s0',point:stations[0].point});
  t.motionMs=visit.pose().proof.readyMs;
  visit.step();
  assert.equal(visit.act('choose:s2'),true);
  assert.equal(visit.act('choose:s0'),false);
  assert.equal(visit.act('wait'),true);
  assert.equal(visit.act('board'),true);
  assert.equal(visit.pose().trip.to,'s2');
  t.motionMs=metro.preview(l.id,'s0','s1')[0].arriveMs+500;
  assert.equal(visit.step().atStop,'s1');
  assert.equal(visit.act('alight'),false);
  t.motionMs=visit.pose().trip.arriveMs+500;
  assert.equal(visit.act('alight'),true);
  assert.equal(visit.pose().stationId,'s2');
});

test('an existing landing cannot be replaced with unrelated station coordinates',()=>{
  const {session,time}=make(),api=session();
  const wait=api.wait(line.id,a.id,b.id,a.platform);
  assert.equal(api.wait(line.id,b.id,a.id,b.platform),null);
  assert.equal(api.exit(line.id,b.id,b.platform),null);
  time.motionMs=wait.openMs;
  const trip=api.board(wait,a.platform);
  time.motionMs=trip.arriveMs+500;
  const arrived=api.alight(trip);
  assert.ok(arrived);
  assert.equal(api.enter(line.id,a.id,a.point),null);
  assert.equal(api.wait(line.id,a.id,b.id,a.platform),null);
  assert.equal(api.exit(line.id,a.id,a.platform),null);
  assert.ok(api.exit(line.id,b.id,b.platform));
});
