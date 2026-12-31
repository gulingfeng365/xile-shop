import test from 'node:test';
import assert from 'node:assert/strict';
import {airports,airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airFlight} from '../../../../site/city2d-rebuild-air-jet.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {airCarriage,carriageAt} from '../../../../site/city2d-rebuild-air-carriage.js';
import {airSupply,airRun,dutyClose} from './schedule.mjs';
import {airRoles,mayServe} from './crew.mjs';
import {airDutyResult,dutyTasks,dutyStatus,dutyPreview} from './mission.mjs';
import {airStep} from './host.mjs';
import {clone} from './fixture.mjs';
import {atCounter,enterGate,hire,streetExit} from './operator-fixture.mjs';

async function qualify(f,role){
  if(role==='captain')await qualify(f,'first-officer');
  await f.choose('train-'+role);
  const {service,from}=f.reply.itinerary;
  const p=airFlight(service,from);
  const commands=async(...ids)=>{
    for(const id of ids){await f.ready();await f.choose(id)}
    await f.ready();
  };
  if(role==='first-officer'){
    await commands('jet-manifest','jet-'+p.from.designator,'jet-v1','jet-vr','jet-gear',
      'jet-field-'+p.to.city,'jet-'+p.to.designator,'jet-locked','jet-clear','jet-stopped');
  }else if(role==='captain'){
    await commands('jet-release','jet-power','jet-reject','jet-again','jet-power','jet-continue',
      'jet-rotate','jet-gear','jet-final','jet-down');
    const {y,z}=f.reply.itinerary.trim;
    for(let i=0;i<Math.floor(Math.abs(y)/2);i++)await commands(y>0?'jet-left':'jet-right');
    for(let i=0;i<Math.floor(Math.abs(z)/2);i++)await commands(z>0?'jet-lower':'jet-raise');
    await commands('jet-fly','jet-hold','jet-flare','jet-brake','jet-shutdown');
  }else if(role==='ground'){
    await commands('jet-chocks','jet-fuel-'+p.dispatch.fuelKg,'jet-unload','jet-remove','jet-move','jet-report');
  }else{
    await commands('jet-brief');
    const row=Math.ceil(f.reply.lesson.attention/2);
    await commands('jet-row-'+row,'jet-verify','jet-arm','jet-secure','jet-respond','jet-stash',
      'jet-ready','jet-disarm');
  }
  assert.equal(mayServe(f.context.record,role),false);
  await f.choose('finish-training');
  assert.ok(mayServe(f.context.record,role));
  assert.equal(f.reply.crew[role].duties,0);
}

test('all 54 runs provide unique duty windows, physical stations and no instantaneous self-certification',()=>{
  let events=0;
  for(const pattern of airSupply().runs){
    const run=airRun('air/'+pattern.service+'/0/'+pattern.direction);
    for(const role of airRoles){
      const carriage=airCarriage(run.runId,role,dutyClose(run)-1),tasks=dutyTasks(carriage);
      const record={trip:{role,events:[]},anchor:{motionMs:carriage.at}};
      const preview=dutyPreview(run,role);
      assert.deepEqual(preview,dutyTasks(airCarriage(run.runId,role,run.boardOpenMs)).map(
        ({title,openMs,closeMs})=>({title,openMs,closeMs,state:'preview'})));
      assert.ok(JSON.stringify(preview).length<1000);
      const ids=new Set();
      for(const t of tasks){
        assert.ok(t.closeMs-t.openMs>=10000);
        assert.ok(t.openMs>=carriage.at);
        assert.ok(t.closeMs<=carriage.endMs);
        for(const act of t.choices){
          assert.ok(!ids.has(act.id));ids.add(act.id);
        }
        const physical=carriageAt(carriage,t.openMs);
        if(role==='ground')assert.equal(physical.siteId,run.from);
        else if(t.code==='round')assert.ok(Math.abs(physical.position.local[1])<1e-8);
        else assert.ok(['seated','wait-exit'].includes(physical.phase)||physical.plane.phase!=='parked');
        const i=record.trip.events.length;
        const before=dutyStatus(record,carriage,t.openMs-1);
        assert.equal(before.dutyPlan[i].state,'waiting');
        assert.deepEqual(before.dutyPlan[i],{...preview[i],state:'waiting'});
        assert.ok(before.dutyPlan.slice(0,i).every(item=>item.state==='done'));
        assert.deepEqual(before.actions,[]);
        const during=dutyStatus(record,carriage,t.openMs);
        assert.ok(during.actions.some(a=>a.id===t.answer));
        assert.ok(!includesAnswer(during));
        assert.deepEqual(during.dutyPlan[i],{...preview[i],state:'active'});
        const late=dutyStatus(record,carriage,t.closeMs);
        assert.ok(late.duty.skipped);assert.equal(late.dutyPlan[i].state,'missed');
        record.trip.events.push([t.answer,t.closeMs-1]);
        record.anchor.motionMs=t.closeMs-1;
        events++;
      }
      assert.equal(dutyStatus(record,carriage,carriage.endMs).duty.passed,true);
    }
  }
  assert.equal(events,1242);
});
const includesAnswer=reply=>JSON.stringify(reply).includes('"answer"');

for(const [i,role] of airRoles.entries()){
  test(role+' performs training, checks into an actual departure and completes the shift after a cold restart',async()=>{
    const {f,calls,airServices}=await atCounter(airports[0]);
    await qualify(f,role);
    assert.equal(f.offered('duty-list'),undefined);
    const {wage,contractId,employerId}=await hire(f,role);
    const link=await enterGate(f,role,i%2?0:-1);
    assert.equal(f.offered('admit'),undefined);
    assert.ok(f.offered('sign-duty'));
    assert.deepEqual(f.reply.dutyPlan,dutyPreview(link.run,role));
    await f.step('sign-duty',false,{runId:link.run.runId,role:'other'});
    await f.step('sign-duty',false,{runId:link.run.runId,role,seat:1});
    assert.equal(calls.duties.length,0);
    await f.choose('sign-duty');
    assert.ok(f.context.record.trip.events.length===0);
    assert.ok(f.reply.dutyPlan.every(t=>t.state==='waiting'));
    assert.equal(f.context.record.trip.seat,null);
    assert.equal(f.context.record.trip.receipt,null);
    assert.deepEqual(calls.duties,[{...link.run,role,wage,contractId,employerId}]);
    assert.equal(calls.seats.length+calls.quotes.length+calls.payments.length,0);
    const leg=airJourney(f.reply.itinerary);
    const steps=dutyTasks(leg.carriage);
    const original=clone(f.context.record);
    await f.step('admit',false,{runId:link.run.runId,offer:'a'.repeat(64)});
    await f.step(steps[0].answer,false);
    airServices.approved=false;
    for(const [index,t] of steps.entries()){
      f.setTime(t.openMs);
      f.context.record=clone(f.context.record);
      await f.step();
      assert.equal(f.reply.duty.active,true);
      assert.equal(f.reply.duty.title,t.title);
      assert.equal(f.reply.dutyPlan[index].state,'active');
      assert.equal(f.reply.duty.accepted,index);
      assert.equal(f.reply.pose.remainingMs,t.closeMs-t.openMs);
      assert.equal(f.reply.pose.siteId,carriageAt(leg.carriage,t.openMs).siteId);
      assert.ok(f.offered(t.answer));
      assert.ok(!includesAnswer(f.reply));
      const action={seq:f.reply.seq,id:t.answer};
      await f.step(action);assert.equal(f.reply.duty.accepted,index+1);
      assert.equal(f.reply.dutyPlan[index].state,'done');
      const repeated=await f.step(action,false);assert.equal(repeated.reason,'out-of-date');
      assert.equal(f.context.record.trip.events.length,index+1);
      assert.equal(f.reply.crew[role].duties,0);
    }
    assert.equal(f.reply.duty.passed,true);
    const finishMs=leg.carriage.endMs;
    assert.equal(airDutyResult(f.context.record,finishMs-1),null);
    const resultAtGate=airDutyResult(f.context.record,finishMs);
    assert.ok(resultAtGate.passed);
    assert.equal(resultAtGate.id,'air-duty/'+link.run.runId.slice(4)+'/'+role);
    assert.equal(resultAtGate.checkInMs,original.trip.at);
    assert.equal(resultAtGate.finishMs,finishMs);
    assert.equal(resultAtGate.total,steps.length);
    assert.equal(resultAtGate.accepted,steps.length);
    assert.equal(resultAtGate.missed,0);
    assert.deepEqual(original.trip.events,[]);
    const replay=clone(f.context.record);
    const events=replay.trip.events;events[0][1]=steps[0].openMs-1;
    const invalid=await airStep({...f.context,record:replay,body:null});
    assert.equal(invalid.reason,'record-unavailable');
    assert.equal(airDutyResult(replay,finishMs),null);
    const result=await streetExit(f);
    const site=airAirport(role==='ground'?link.run.from:link.run.to);
    assert.deepEqual(result.land,site.point);
    assert.deepEqual(result.dutyResult,resultAtGate);
    assert.equal(result.reply.dutyResult,undefined);
    assert.equal(result.state.dutyResult,undefined);
    assert.equal(airDutyResult(result.state,finishMs+900000),null);
    assert.equal(result.reply.crew[role].duties,1);
    assert.equal(result.reply.crew[role].lessons,1);
    assert.equal(result.state.log.crew[role].duties,1);
    assert.equal(result.state.log.airAttendance.passed,true);
    assert.equal(result.state.log.airAttendance.id,resultAtGate.id);
    await f.step('ack',false);
    assert.equal(f.reply.crew[role].duties,1);
    assert.equal(calls.duties.length,1);
    assert.equal(calls.seats.length+calls.quotes.length+calls.payments.length,0);
  });
}

test('a sold-out cabin still has a separately validated crew list, and an occupied position or late shift is not replaceable',async()=>{
  const role='cabin',{f,inventory,calls,airServices}=await atCounter();
  await qualify(f,role);await hire(f,role);
  inventory.nextSeat=null;inventory.remaining=0;
  const {run,closeMs}=await enterGate(f,role);
  assert.ok(f.offered('sign-duty'));
  const fields=f.offered('sign-duty').fields;
  inventory.roles=['ground'];
  const unavailable=await f.step('sign-duty',false,fields);
  assert.equal(unavailable.reason,'role-unavailable');
  inventory.roles=['cabin'];
  f.context.rights.assigned=true;
  await f.step('sign-duty',false,fields);
  assert.equal(calls.duties.length,0);
  f.context.rights.assigned=false;
  const save=airServices.reserveDuty;
  airServices.reserveDuty=async q=>({ok:true,runId:q.runId,role:'captain'});
  const moved=await f.step('sign-duty',false,fields);
  assert.equal(moved.reason,'role-unavailable');
  airServices.reserveDuty=save;
  f.setTime(closeMs);
  const expired=await f.step('sign-duty',false,fields);
  assert.equal(expired.reason,'boarding-closed');
  assert.ok(closeMs<run.boardCloseMs);
  assert.equal(calls.duties.length,0);assert.equal(f.context.record.trip.stage,'express');
  await f.choose('return-express');await f.ready();
  assert.equal(f.reply.pose.stage,'desk');
});

test('a wrong check and an unattended shift trigger safe handover without duty credit or delayed passengers',async()=>{
  const {f,calls}=await atCounter();
  await qualify(f,'first-officer');await hire(f,'first-officer');
  const {run}=await enterGate(f,'first-officer');
  await f.choose('sign-duty');
  const {carriage}=airJourney(f.reply.itinerary);
  const [first,second,third]=dutyTasks(carriage);
  f.setTime(first.openMs);await f.step();
  const wrong=f.reply.actions.find(q=>q.id!==first.answer);
  await f.choose(wrong.id);assert.equal(f.reply.duty.skipped,1);
  assert.equal(f.reply.dutyPlan[0].state,'relieved');
  await f.step(first.answer,false);assert.equal(f.reply.duty.skipped,1);
  f.setTime(second.openMs,true);await f.step();
  assert.ok(!f.reply.actions.length);
  await f.step(second.answer,false);
  f.setTime(third.openMs);await f.step();assert.equal(f.reply.duty.skipped,2);
  assert.deepEqual(f.reply.dutyPlan.slice(0,3).map(t=>t.state),['relieved','missed','active']);
  f.context.rights.assigned=true;await f.step();
  assert.ok(!f.reply.actions.length);
  f.setTime(run.arriveMs);await f.step();
  assert.equal(f.reply.pose.siteId,run.to);assert.equal(f.reply.duty.passed,false);
  const result=await streetExit(f);
  assert.equal(result.reply.crew['first-officer'].duties,0);
  assert.equal(result.dutyResult.passed,false);
  assert.equal(result.dutyResult.missed,result.dutyResult.total);
  assert.equal(result.dutyResult.accepted,0);
  assert.deepEqual(result.land,airAirport(run.to).point);
  assert.equal(calls.duties.length,1);assert.equal(calls.payments.length,0);
});
