import test from 'node:test';
import assert from 'node:assert/strict';
import {airports,airAirport,airDestination} from '../../../../site/city2d-rebuild-air-airport.js';
import {airFlight} from '../../../../site/city2d-rebuild-air-jet.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {projectPractice,stableTrim} from '../../../../site/city2d-rebuild-air-practice.js';
import {airStep} from './host.mjs';
import {mayServe} from './crew.mjs';
import {clone} from './fixture.mjs';
import {visit} from './airport-fixture.mjs';

async function answer(f,sequence){
  for(const id of sequence){
    await f.ready();await f.choose(id);
    const {pose,itinerary}=f.reply;
    if(pose.stage!=='trainer')continue;
    assert.deepEqual(pose.point,airAirport(itinerary.from).gatePoint);
    const delay=pose.remainingMs;
    if(delay){
      const midpoint=projectPractice(itinerary,f.context.nowMs+delay/2);
      assert.ok(midpoint.trainer.aircraft.point.every(Number.isFinite));
      assert.ok(midpoint.trainer.position.point.every(Number.isFinite));
      assert.equal(midpoint.speedMps,0,'simulation cannot transport the actor');
    }
  }
  return f.ready();
}

async function officer(f){
  await f.choose('train-first-officer');
  const {from,service}=f.reply.itinerary,a=airAirport(from),b=airAirport(airDestination(service,from));
  const load=f.context.record.trip.variant%2?'jet-manifest':'jet-reduce';
  await answer(f,[load,'jet-'+a.designator,'jet-v1','jet-vr','jet-gear','jet-field-'+b.city,
    'jet-'+b.designator,'jet-locked','jet-clear','jet-stopped','finish-training']);
  assert.ok(mayServe(f.context.record,'first-officer'));
}

async function align(f){
  const {trim}=f.reply.itinerary;
  for(let i=0;i<Math.floor(Math.abs(trim.y)/2);i++)await f.choose(trim.y>0?'jet-left':'jet-right');
  for(let i=0;i<Math.floor(Math.abs(trim.z)/2);i++)await f.choose(trim.z>0?'jet-lower':'jet-raise');
  assert.ok(stableTrim(f.reply.itinerary.trim));
}

test('only the original airport can start a course and the captain must first pass officer training',async()=>{
  const f=await visit();
  const waiting=await f.context.view.locate(airports[0].id);
  const door=f.context.ground.point;
  f.context.ground.point=waiting.point;
  await f.step();assert.equal(f.offered('enter-airport'),undefined);
  await f.step('enter-airport',false,{siteId:airports[0].id});
  f.context.ground.point=door;
  await f.step();await f.choose('enter-airport');
  assert.ok(f.reply.pose.remainingMs>8000);
  await f.step('train-cabin',false,{role:'cabin'});
  await f.ready();
  assert.equal(f.offered('train-captain'),undefined);
  await f.step('train-captain',false,{role:'captain'});
  await f.step('train-first-officer',false,{role:'first-officer',lessons:50});
  assert.equal(f.context.record.log.crew,undefined);
  await officer(f);
  assert.equal(f.reply.crew['first-officer'].lessons,1);
  assert.equal(f.reply.crew.captain.qualified,false);
  assert.ok(f.offered('train-captain'));
  await f.step('finish-training',false);
  const status=await f.choose('exit');
  assert.equal(status.land,undefined);
  await f.ready();const outside=await f.choose('ack');
  assert.deepEqual(outside.land,door);assert.equal(f.context.record.trip,null);
});

test('manual power, a rejected departure, flight controls, an unstable approach and a successful landing',async()=>{
  const f=await visit();
  await f.enter();await officer(f);await f.choose('train-captain');
  await answer(f,['jet-release','jet-power']);
  const target=airAirport(airDestination(f.reply.itinerary.service,f.reply.itinerary.from));
  const speed=()=>f.reply.pose.trainer.aircraft.speedMps;
  assert.ok(Math.abs(speed()-43)<1e-6);
  await answer(f,['jet-reject']);
  assert.ok(speed()<1e-5);assert.equal(f.reply.pose.trainer.aircraft.airborne,false);
  await answer(f,['jet-again','jet-power','jet-continue']);
  assert.ok(Math.abs(speed()-49)<1e-5);
  await f.choose('jet-rotate');
  const initial=f.reply.pose.trainer.aircraft;
  await f.step('jet-gear',false);
  f.elapse(1800);await f.step();
  const climbing=f.reply.pose.trainer.aircraft;
  assert.ok(climbing.elevationM>initial.elevationM&&climbing.airborne);
  await answer(f,['jet-gear','jet-final','jet-down']);
  const uncorrected=f.reply.itinerary.trim;
  assert.ok(!stableTrim(uncorrected));
  await answer(f,['jet-fly']);
  const unstable=f.reply.pose.trainer.aircraft;
  assert.ok(Math.abs(unstable.lateralM)>1.5);
  await answer(f,['jet-hold']);
  assert.equal(f.reply.lesson.errors,1);assert.ok(!f.reply.itinerary.outcome);
  await answer(f,['jet-around']);
  assert.equal(f.reply.pose.trainer.aircraft.phase,'go-around');
  assert.ok(f.reply.pose.trainer.aircraft.elevationM>unstable.elevationM);
  await answer(f,['jet-final','jet-down']);
  const start=f.reply.pose.trainer.aircraft.point;
  await align(f);
  assert.deepEqual(f.reply.pose.trainer.aircraft.point,start,'steering cannot teleport the jet');
  await f.choose('jet-fly');
  f.elapse(3000);await f.step();
  const correction=f.reply.pose.trainer.aircraft;
  assert.ok(Math.abs(correction.lateralM)<Math.abs(uncorrected.y));
  assert.ok(airGap(correction.point,start)>150&&correction.gear===1);
  await answer(f,['jet-hold','jet-flare']);
  assert.ok(Math.abs(f.reply.pose.trainer.aircraft.elevationM-target.deckM)<1e-6);
  await answer(f,['jet-brake','jet-shutdown']);
  assert.ok(speed()<1e-6);assert.equal(f.reply.itinerary.outcome,'passed');
  assert.equal(mayServe(f.context.record,'captain'),false);
  const outcome=await f.choose('finish-training');
  assert.equal(outcome.land,undefined);
  assert.equal(mayServe(f.context.record,'captain'),true);
  assert.equal(f.reply.crew.captain.duties,0);
  assert.deepEqual(f.reply.pose.point,airports[0].gatePoint);
});

test('attendant walks the actual aisle, ground stays on its own stand and no training reserves a seat',async()=>{
  const forbidden=()=>{throw Error('training touched commercial authority')};
  const f=await visit(airports[2],{tickets:{quote:forbidden,authorize:forbidden},
    airServices:{approved:false,confirm:forbidden,reserve:forbidden,reserveDuty:forbidden}});
  await f.enter();
  await f.choose('train-cabin');await answer(f,['jet-brief']);
  const id='jet-row-'+f.reply.notice[0];
  assert.match(id,/^jet-row-[1-4]$/);
  await f.choose(id);assert.ok(f.reply.pose.remainingMs>1000);
  f.elapse(500);await f.step();
  assert.equal(f.reply.pose.trainer.position.local[1],0);
  await answer(f,['jet-verify','jet-arm','jet-secure','jet-respond','jet-stash','jet-ready',
    'jet-disarm','finish-training']);
  assert.equal(mayServe(f.context.record,'cabin'),true);
  await f.choose('train-ground');
  const {from,service}=f.reply.itinerary,field=airAirport(from);
  const plan=airFlight(service,from);
  await answer(f,['jet-chocks','jet-fuel-'+plan.dispatch.fuelKg,'jet-unload','jet-remove','jet-move']);
  const {position,aircraft}=f.reply.pose.trainer;
  assert.ok(airGap(position.point,plan.a.gate)<10&&airGap(aircraft.point,position.point)>50);
  assert.equal(position.elevationM,field.deckM);
  await answer(f,['jet-report','finish-training']);
  assert.equal(mayServe(f.context.record,'ground'),true);
  assert.equal(mayServe(f.context.record,'first-officer'),false);
  assert.equal(f.context.record.trip.from,airports[2].id);
});

test('wrong answers, changed duties, interrupted links and tampered training history are recoverable without credit',async()=>{
  const f=await visit();await f.enter();await f.choose('train-first-officer');
  await f.step('jet-v1',false);
  await answer(f,['jet-reduce','jet-reduce','jet-reduce']);
  assert.equal(f.reply.itinerary.outcome,'failed');
  assert.equal(f.offered('finish-training'),undefined);
  await f.choose('retry-training');await f.choose('jet-manifest');await f.choose('jet-09');
  f.elapse(2500);await f.step();const {pose}=f.reply;
  const copied=clone(f.context.record);
  const prior=await airStep({...f.context,record:copied,body:null});
  assert.deepEqual(clone(prior.reply.pose),pose);
  copied.trip.events.push(['jet-v1',f.context.nowMs]);
  const tampered=await airStep({...f.context,record:copied,body:null});
  assert.equal(tampered.reason,'record-unavailable');
  f.context.rights.assigned=true;
  await f.ready();
  assert.deepEqual(f.reply.actions.map(a=>a.id),['stop-training']);
  await f.choose('stop-training');
  assert.equal(f.context.record.trip.stage,'desk');
  assert.equal(mayServe(f.context.record,'first-officer'),false);
  assert.ok(f.offered('exit'));
});
