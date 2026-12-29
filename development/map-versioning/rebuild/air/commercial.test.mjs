import test from 'node:test';
import assert from 'node:assert/strict';
import {airAirport,airports,airOperatorSite} from '../../../../site/city2d-rebuild-air-airport.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {scheduledJet} from '../../../../site/city2d-rebuild-air-connection.js';
import {airSupply} from './schedule.mjs';
import {airStep} from './host.mjs';
import {clone} from './fixture.mjs';
import {atCounter,selectRun,enterGate,streetExit,isolatedCarrier} from './operator-fixture.mjs';

import {visit} from './airport-fixture.mjs';

const includes=(text,q)=>JSON.stringify(q).includes(text);
function privateOnly(f){
  const {scope,subject}=f.context;
  for(const s of [scope,subject.epochId,subject.cid,'test-only-receipt','"receipt"','"subject"','"scope"'])
    assert.equal(includes(s,f.reply),false,'leaked '+s);
}
async function failed(f,cmd,fields,reason){
  const result=await f.step(cmd,false,fields);
  assert.equal(result.reason,reason);
  assert.equal(result.land,undefined);
  privateOnly(f);return result;
}

test('unregistered schedules and role claims cannot open a service',async()=>{
  const {f,airServices,calls}=await atCounter();
  assert.equal(f.offered('duty-list'),undefined);
  await failed(f,'duty-list',{role:'captain'},'invalid-action');
  const revision=airServices.revision;
  airServices.approved=false;
  await f.step();assert.ok(!f.reply.commercial&&!f.offered('flight-list'));
  await failed(f,'flight-list',{},'invalid-action');
  airServices.approved=true;airServices.revision+='-not-approved';
  await f.step();assert.ok(!f.reply.commercial&&!f.offered('flight-list'));
  airServices.revision=revision;
  const saved=airServices.reserve;delete airServices.reserve;
  await f.step();assert.equal(f.offered('flight-list'),undefined);
  airServices.reserve=saved;await f.step();await f.choose('flight-list');
  assert.equal(f.reply.departures.length,airports[0].doors.length);
  assert.equal(calls.stock.length,0);
  const {run}=f.reply.departures[0];
  await failed(f,'select-flight',{runId:run.runId,fee:0},'invalid-action');
  await failed(f,'select-flight',{runId:'air/XL101/999/a'},'invalid-action');
  await f.choose('select-flight',q=>q.runId===run.runId);
  assert.ok(f.reply.quote.payable);
  airServices.approved=false;await f.step();
  assert.ok(!f.offered('to-apron'));assert.equal(f.reply.quote,null);
  await f.choose('desk');
  assert.ok(f.offered('train-ground'));
  assert.equal(calls.seats.length+calls.payments.length+calls.duties.length,0);
});

test('last train is an inclusive departure threshold with a 15 second gate allowance, even after a missed service',async()=>{
  const {f,calls}=await atCounter();
  const selected=await selectRun(f,null,-1);
  const {run,latestDeskMs,lastTrainMs}=selected;
  assert.ok(lastTrainMs>latestDeskMs);
  assert.equal(f.reply.pose.remainingMs,latestDeskMs+1-f.context.nowMs);
  f.setTime(latestDeskMs+1);
  await failed(f,'to-apron',{runId:run.runId},'missed-connection');
  await f.choose('reselect');
  const next=f.reply.departures.find(v=>v.run.service===run.service);
  assert.ok(next.run.runId!==run.runId&&next.run.departMs>run.departMs);
  await f.choose('select-flight',q=>q.runId===next.run.runId);
  f.setTime(next.latestDeskMs);
  await f.choose('to-apron');
  const {transfer}=f.reply.pose;
  assert.equal(transfer.departMs,next.lastTrainMs);
  assert.ok(transfer.endMs+15000<next.closeMs);
  await failed(f,'admit',{runId:next.run.runId},'invalid-action');
  assert.equal(calls.stock.length,0);
  f.setTime(transfer.endMs);await f.step();
  const user=f.offered('admit');
  assert.ok(user&&calls.stock.length===1);
  f.setTime(next.closeMs);
  await failed(f,'admit',user.fields,'boarding-closed');
  await f.choose('return-express');
  assert.equal(f.reply.pose.stage,'back');
  const reverse=f.reply.pose.transfer;
  assert.ok(reverse.reverse);assert.equal(reverse.siteId,run.from);
  await failed(f,'exit',{},'invalid-action');
  f.setTime(reverse.endMs);await f.step();
  assert.deepEqual(f.reply.pose.point,airAirport(run.from).gatePoint);
  await f.choose('exit');await f.ready();
  const result=await f.choose('ack');assert.deepEqual(result.land,airAirport(run.from).point);
  assert.equal(calls.payments.length+calls.seats.length,0);
});

test('changed fare or next seat requires a fresh acknowledgement, including an approved zero fare',async()=>{
  const {f,terms,inventory,calls}=await atCounter();
  const {run}=await enterGate(f);
  const request=f.offered('admit').fields;
  assert.match(request.offer,/^[a-f0-9]{64}$/);
  await failed(f,'admit',{...request,seat:8},'invalid-action');
  await failed(f,'admit',{runId:run.runId},'air-price');
  const cloneActor={...f.context,scope:'c'.repeat(64),record:{...f.context.record,scope:'c'.repeat(64)}};
  const other=await airStep({...cloneActor,body:{...request,seq:cloneActor.record.seq,id:'admit'}});
  assert.equal(other.reason,'air-price');
  terms.amount++;
  await failed(f,'admit',request,'air-price');
  const second=f.offered('admit').fields;
  assert.notEqual(second.offer,request.offer);
  inventory.nextSeat=2;inventory.remaining--;
  await failed(f,'admit',second,'air-price');
  assert.notEqual(f.offered('admit').fields.offer,second.offer);
  const latest=f.offered('admit').fields;
  for(const q of [
    {amount:-1},{amount:1.2},{amount:2,payable:false},{amount:0,payable:true,free:false},
    {amount:0,currency:'test',free:true},{amount:9,currency:'联邦币',free:true}
  ]){
    Object.assign(terms,q);
    await failed(f,'admit',latest,'ticket-unavailable');
    assert.equal(f.offered('admit'),undefined);
  }
  Object.assign(terms,{amount:0,payable:true,free:true,currency:'联邦币'});
  await failed(f,'admit',latest,'air-price');
  assert.equal(calls.payments.length+calls.seats.length,0);
  assert.equal(f.reply.checkin.fare.free,true);
  await f.choose('admit');
  assert.equal(f.context.record.trip.receipt.amount,0);
  assert.equal(f.context.record.trip.seat,2);
  assert.equal(calls.seats.length,1);assert.equal(calls.payments.length,1);
  assert.deepEqual(calls.payments[0],{mode:'air',service:run.service,runId:run.runId,from:run.from,to:run.to,km:run.km});
  privateOnly(f);
});

test('no early boarding, malformed inventory, partial receipt or lost reservation can move the traveller',async()=>{
  const {f,inventory,calls,airServices,tickets,terms}=await atCounter();
  const link=await selectRun(f,null,-1);
  await f.choose('to-apron');f.setTime(link.transfer.endMs);await f.step();
  assert.equal(f.reply.pose.phase,'wait-gate');
  await failed(f,'admit',{runId:link.run.runId},'boarding-early');
  f.setTime(link.run.boardOpenMs);await f.step();
  const request=f.offered('admit').fields;
  const initial={...inventory};
  for(const bad of [{remaining:12},{remaining:0},{nextSeat:9},{nextSeat:1.5},{roles:['x']},{roles:['cabin','cabin']}]){
    Object.assign(inventory,initial,bad);
    await failed(f,'admit',request,'air-inventory');
  }
  Object.assign(inventory,initial,{remaining:0,nextSeat:null});
  await failed(f,'admit',request,'seat-unavailable');
  Object.assign(inventory,initial);
  const confirm=airServices.confirm;
  airServices.confirm=async()=>{throw Error('read timeout')};
  await failed(f,'admit',request,'air-inventory');
  airServices.confirm=confirm;
  const quote=tickets.quote;
  let n=0;
  tickets.quote=q=>({...quote(q),amount:terms.amount+n++});
  await failed(f,'admit',request,'air-price');
  tickets.quote=quote;
  assert.equal(calls.payments.length,0);
  const authorize=tickets.authorize;
  for(const repair of [q=>({...q,amount:q.amount+1}),q=>({...q,free:true}),q=>({...q,receipt:null}),
    q=>({...q,receipt:{...q.receipt,to:'other'}}),q=>({...q,receipt:{...q.receipt,runId:'other'}})]){
    tickets.authorize=request=>repair(authorize(request));
    await failed(f,'admit',request,'air-receipt');
  }
  assert.equal(calls.seats.length,0);
  tickets.authorize=authorize;
  const reserve=airServices.reserve;
  for(const mismatch of [{ok:false},{ok:true,seat:1,runId:'other'},{ok:true,seat:8,runId:link.run.runId}]){
    airServices.reserve=async()=>mismatch;
    await failed(f,'admit',request,'seat-unavailable');
  }
  assert.equal(f.context.record.trip.stage,'express');
  assert.equal(f.context.record.trip.receipt,undefined);
  airServices.reserve=reserve;
  await f.choose('admit');assert.equal(calls.seats.length,1);
});

test('an admitted journey survives interruption and operator closure without repeating a sale or following the next flight',async()=>{
  const {f,calls,airServices}=await atCounter(airports.at(-1));
  const {run}=await enterGate(f);
  const attempt={id:'admit',seq:f.reply.seq,...f.offered('admit').fields};
  await f.step(attempt);
  const locked=clone(f.context.record);
  assert.equal(locked.trip.receipt.runId,run.runId);
  assert.equal(locked.trip.receipt.amount,17);
  assert.equal(locked.trip.role,null);
  const {carriage,returning}=airJourney(f.reply.itinerary);
  await failed(f,attempt,{},'out-of-date');
  assert.equal(calls.payments.length,1);
  privateOnly(f);
  const hold=clone(calls);
  airServices.approved=false;
  f.context.airServices=null;f.context.tickets=null;
  for(const changes of [{seat:12},{role:'captain'},{revision:'expired'},{at:run.departMs},
    {transferAt:run.departMs},{receipt:null},{events:[['duty-load-a',locked.trip.at]]}]){
    const record=clone(locked);Object.assign(record.trip,changes);
    const result=await airStep({...f.context,record,body:null});
    assert.equal(result.reason,'record-unavailable');
    assert.deepEqual(result.state,record);
  }
  for(const now of [carriage.flow.mergeMs,run.departMs,run.departMs+carriage.flight.marks.liftMs+1400,
    run.arriveMs-1,run.arriveMs,carriage.endMs+1000,returning.arriveMs]){
    f.context.record=clone(locked);f.setTime(now);await f.step();
    assert.equal(f.reply.run.runId,run.runId);
    assert.equal(f.reply.pose.to,run.to);
    if(now>=run.departMs&&now<run.arriveMs){
      const actual=scheduledJet(run.aircraftId,now);
      assert.equal(actual.runId,run.runId);
      assert.deepEqual(f.reply.pose.carriage.plane.point,actual.point);
    }
    assert.equal(f.offered('ack'),undefined);
    privateOnly(f);
  }
  await failed(f,'ack',{},'invalid-action');
  f.setTime(returning.endMs+8*airSupply().cycleMs);
  await f.step();assert.equal(f.reply.pose.stage,'outside');
  const result=await streetExit(f);
  assert.deepEqual(result.land,airAirport(run.to).point);
  assert.equal(result.state.log.crew,undefined);
  assert.equal(result.state.trip,null);
  assert.deepEqual(calls,hold);
  await failed(f,'ack',{},'invalid-action');
});

test('the original terminal and the departing carrier stay distinct from a city hall or arrival',async()=>{
  assert.equal(airports.length,20);
  for(const site of airports){
    const {tickets,airServices}=isolatedCarrier();
    const f=await visit(site,{tickets,airServices});
    const origin=()=>airOperatorSite(f.context.record?.trip,f.context.ground);
    const {ground,view,pin}=f.context;
    const district=await view.district(site.district,pin);
    const hall=district.locate(site.id);
    assert.equal(origin(),site);
    assert.equal(origin().city,site.city);
    assert.equal(airOperatorSite({kind:'helicopter',from:site.id},ground),null);
    assert.equal(airOperatorSite({kind:'air',from:'not-a-port'},ground),null);
    const dock={point:site.dock.point,district:site.fieldDistrict};
    for(const changes of [{scene:'indoor'},{district:'remote'},{point:hall.point},dock,
      {point:[]},{point:[NaN,0]},{point:[site.point[0],site.point[1]+37]}]){
      assert.equal(airOperatorSite(null,{...ground,...changes}),null);
    }
    await f.step();await f.choose('enter-airport');
    assert.equal(f.reply.pose.stage,'entry');assert.equal(origin(),site);
    await f.ready();assert.equal(f.reply.pose.stage,'desk');assert.equal(origin(),site);
    for(const command of ['jobs','close-jobs','train-cabin','stop-training']){
      await f.choose(command);assert.equal(origin(),site);
      assert.equal(f.reply.pose.siteId,site.id);
    }
    const {run}=await enterGate(f);assert.equal(origin(),site);
    assert.equal(f.reply.pose.siteId,site.id);assert.equal(run.from,site.id);
    await f.choose('admit');assert.equal(origin(),site);
    const leg=airJourney(f.reply.itinerary);
    f.setTime(leg.returning.startMs+1);await f.step();
    assert.equal(f.reply.pose.siteId,run.to);assert.equal(origin(),site);
    const result=await streetExit(f),dest=airAirport(run.to);
    assert.equal(airOperatorSite(result.state.trip,{...ground,district:dest.district,point:result.land}),dest);
  }
});
