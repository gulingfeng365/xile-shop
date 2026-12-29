import test from 'node:test';
import assert from 'node:assert/strict';
import {airports,airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {simSeed,simAdvance,simKeys as key,simEncode,simTickLimit,simFinished}
  from '../../../../site/city2d-rebuild-air-sim.js';
import {airFlight} from '../../../../site/city2d-rebuild-air-jet.js';
import {atCounter} from './operator-fixture.mjs';
import {airStep} from './host.mjs';
import {routes,stick} from './sim-audit.mjs';
import {clone} from './fixture.mjs';

const simulated=async(site=airports[0],mode='sim-launch',service=site.doors[0].service)=>{
  const scenario=await atCounter(site);
  const {f}=scenario;
  await f.choose('sim-open');
  await f.choose(mode,q=>q.service===service);
  return scenario;
};
function privateTraining(f,site){
  const {reply}=f;
  assert.equal(reply.pose.stage,'sim');
  assert.deepEqual(reply.pose.point,site.gatePoint);
  assert.equal(reply.pose.siteId,site.id);
  assert.equal(reply.pose.from,site.id);assert.equal(reply.pose.to,site.id);
  for(const field of ['scope','trip','receipt','job','duty','quote','subject','reserve','checkin','log']){
    assert.equal(reply[field],undefined,field);
  }
  const q=reply.itinerary;
  assert.equal(q.startedMs,undefined);assert.equal(q.carryMs,undefined);
  assert.ok(JSON.stringify(f.context.record).length<3000);
}
const noEconomy=calls=>assert.ok(Object.values(calls).every(rows=>!rows.length));
const samples=(n,flags=0)=>simEncode(flags).repeat(n);

test('both practice starts are anchored to the desk at every departure airport and destination',async()=>{
  let directed=0;
  for(const site of airports){
    const {f,calls}=await atCounter(site);
    const log=clone(f.context.record.log);
    await f.choose('sim-open');
    assert.equal(f.reply.pose.stage,'sim-menu');
    assert.deepEqual(f.reply.pose.point,site.gatePoint);
    for(const {service} of site.doors){
      directed++;
      for(const id of ['sim-launch','sim-final']){
        await f.choose(id,r=>r.service===service);
        privateTraining(f,site);
        const p=airFlight(service,site.id);
        const m=id==='sim-launch'?'departure':'final';
        assert.deepEqual(f.reply.itinerary.model,simSeed(p,m));
        const inputs=samples(4)+(m==='departure'?simEncode(key.toga):simEncode(0))+samples(15);
        f.elapse(1500);
        await f.step('sim-save',true,{inputs});
        assert.equal(f.reply.itinerary.model.frame,20);
        await f.choose('sim-open');
      }
    }
    await f.choose('sim-close');
    assert.equal(f.reply.pose.stage,'desk');
    assert.deepEqual(log,f.context.record.log);
    noEconomy(calls);
  }
  assert.equal(directed,54);
});

test('manual checkpoint admission rejects forged state, omitted clocks, overrun time and stale saves',async()=>{
  const {f,calls}=await simulated();
  const site=airAirport(f.reply.itinerary.from);
  const start=clone(f.context.record),inputs=simEncode(key.toga)+samples(149);
  const malformed=[undefined,1,'','0','😀','__','03','./','- ',{},null,[],samples(simTickLimit+1)];
  for(const data of malformed)await f.step('sim-save',false,{inputs:data});
  const first={id:'sim-save',seq:f.reply.seq,inputs};
  for(const fake of [{point:site.point},{nowMs:99999},{session:75},{frame:2300},{model:{}},{earn:true}]){
    await f.step({...first,...fake},false);
  }
  await f.step('finish-training',false);await f.step('admit',false);
  await f.step('ack',false);await f.step('exit',false);
  f.elapse(9999);
  assert.equal((await f.step(first,false)).reason,'sim-clock');
  f.elapse(1);assert.deepEqual(start,f.context.record);
  const ok=await f.step(first);
  assert.equal(ok.state.trip.model.frame,150);
  assert.equal(ok.state.trip.carryMs,0);assert.equal(ok.land,undefined);
  assert.equal(ok.jobChange,undefined);assert.equal(ok.dutyResult,undefined);
  const frame=ok.reply.itinerary.model;
  frame.point[0]=1;
  assert.notEqual(frame.point[0],ok.state.trip.model.point[0]);
  assert.equal((await f.step(first,false)).reason,'out-of-date');
  assert.equal((await f.step('sim-save',false,{inputs:samples(1)})).reason,'sim-clock');
  f.elapse(60*60*1000);
  await f.step();
  assert.equal(f.reply.itinerary.model.frame,150);
  await f.step('sim-save',true,{inputs:samples(1)});
  assert.equal(f.context.record.trip.carryMs,3000);
  await f.step('sim-save',false,{inputs:samples(31)});
  await f.step('sim-save',true,{inputs:samples(30)});
  await f.step('sim-save',false,{inputs:samples(1)});
  const record=clone(f.context.record);
  for(const overwrite of [
    {frame:90000},{status:'paid'},{phase:'entered'},{point:[0,0]},{gear:-1},{throttle:2},
    {aid:32},{speedMps:990},{heading:NaN},{goArounds:4},{loop:{atM:200}},{fuelKg:900},
    {wallet:3000},{touchdown:{speedMps:43}},{distanceM:-3},{reason:'terrain'}
  ]){
    const fake=clone(record);
    Object.assign(fake.trip.model,overwrite);
    const reply=await airStep({...f.context,record:fake,body:null});
    assert.equal(reply.reason,'record-unavailable');
    assert.equal(reply.reply.itinerary,undefined);
  }
  privateTraining(f,site);
  noEconomy(calls);
});

test('manual controls can finish the short runway with server replay, pause, cold restore and a same-door exit',async()=>{
  const p=routes().find(x=>x.to.lengthM===950);
  const {f,calls}=await simulated(p.from,'sim-launch',p.service);
  const {ground}=f.context;
  const log=clone(f.context.record.log),session=f.reply.itinerary.session;
  let state=simSeed(p),batches=0;
  while(!simFinished(state)){
    let inputs='';
    const count=160+(batches*27)%105;
    for(let i=0;i<count&&!simFinished(state);i++){
      const flags=stick(p,state);inputs+=simEncode(flags);
      state=simAdvance(p,state,flags);
    }
    f.elapse(Math.ceil(inputs.length/2*100/1.5)+10);
    if(batches%11===2){
      f.setTime(f.context.nowMs,true);
      const held=await f.step('sim-save',false,{inputs});
      assert.equal(held.reason,'paused');
      assert.deepEqual(held.reply.actions,[]);
      f.setTime(f.context.nowMs,false);
    }
    const r=await f.step('sim-save',true,{inputs});
    assert.equal(r.land,undefined);
    assert.equal(r.reply.itinerary.session,session);
    assert.deepEqual(r.reply.itinerary.model,state);
    assert.deepEqual(r.state.log,log);
    f.context.record=clone(r.state);
    if(!(batches%6)){
      await f.step();assert.deepEqual(f.reply.itinerary.model,state);
      privateTraining(f,p.from);
    }
    batches++;
  }
  assert.ok(batches>30);
  assert.equal(state.status,'landed');
  assert.equal(f.offered('sim-save'),undefined);
  await f.step('sim-save',false,{inputs:samples(1)});
  await f.choose('sim-again');
  assert.ok(f.reply.itinerary.session>session);
  assert.deepEqual(f.reply.itinerary.model,simSeed(p));
  await f.choose('sim-close');
  await f.choose('exit');await f.ready();
  const step=await f.choose('ack');
  assert.deepEqual(step.land,ground.point);
  assert.notDeepEqual(step.land,p.to.point);
  assert.deepEqual(step.state.log,log);
  noEconomy(calls);
});

test('an interrupted lesson can close safely without movement or recovered payroll',async()=>{
  const {f,calls}=await simulated(airports[1],'sim-final');
  const base=clone(f.context.record.log);
  f.elapse(3000);
  await f.step('sim-save',true,{inputs:samples(25)+simEncode(key.toga)});
  const initial=clone(f.reply.itinerary.model);
  assert.equal(initial.goArounds,1);
  f.context.rights.assigned=true;
  f.elapse(30000);
  await f.step();
  assert.deepEqual(f.reply.actions.map(a=>a.id),['sim-close']);
  assert.deepEqual(initial,f.reply.itinerary.model);
  await f.step('sim-save',false,{inputs:samples(10)});
  const end=await f.choose('sim-close');
  assert.equal(end.reply.pose.stage,'desk');
  assert.equal(end.dutyResult,undefined);
  assert.deepEqual(end.state.log,base);
  noEconomy(calls);
});
