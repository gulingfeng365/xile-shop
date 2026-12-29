// Isolated test double. Nothing here is available from the scene host.
// There is no account, registry, transaction, money or real-world authority.
import assert from 'node:assert/strict';
import {airports} from '../../../../site/city2d-rebuild-air-airport.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {airRoles} from './crew.mjs';
import {airScheduleRevision,airRun} from './schedule.mjs';
import {visit} from './airport-fixture.mjs';

export function isolatedCarrier(){
  const calls={quotes:[],payments:[],stock:[],seats:[],duties:[]};
  const terms={amount:17,payable:true,free:false,currency:'联邦币'};
  const inventory={remaining:8,nextSeat:1,roles:airRoles.slice()};
  const tickets={
    quote(q){calls.quotes.push({...q});return {...terms}},
    authorize(q){
      calls.payments.push({...q});
      const {amount,free}=terms;
      return {ok:true,amount,free,receipt:{...q,amount,id:'test-only-receipt-'+calls.payments.length}};
    }
  };
  // Arbitrary amounts for independent rate, whole-coin and carry tests only.
  const wages={captain:73,'first-officer':59,cabin:53,ground:47};
  const staff={revision:airScheduleRevision,employerId:'example-test-operator',employerName:'隔离试验航空队',
    contractId:'test-employer-v1',wages,openings:airRoles.slice(),eligible:true};
  const airServices={approved:true,revision:airScheduleRevision,staff,
    async confirm(run){
      calls.stock.push({...run});
      assert.deepEqual(run,airRun(run.runId));
      return {ok:true,runId:run.runId,...inventory};
    },
    async reserve(input){
      calls.seats.push({...input});
      const {seat,receiptId,...run}=input;
      assert.deepEqual(run,airRun(run.runId));
      assert.equal(receiptId,'test-only-receipt-'+calls.payments.length);
      return {ok:true,runId:run.runId,seat};
    },
    async reserveDuty(input){
      calls.duties.push({...input});
      const {role,contractId,wage,employerId,...run}=input;
      if(!this.trial){
        assert.equal(contractId,this.staff.contractId);assert.equal(employerId,this.staff.employerId);
        assert.equal(wage,this.staff.wages[role]);
      }
      assert.deepEqual(run,airRun(run.runId));
      return {ok:true,runId:run.runId,role};
    }
  };
  return {calls,terms,inventory,tickets,airServices,staff};
}
export async function atCounter(site=airports[0],options={}){
  const fixture=isolatedCarrier();
  const {tickets,airServices}=fixture;
  const f=await visit(site,{tickets,airServices,...options});
  await f.enter();
  return {f,...fixture};
}
export async function selectRun(f,role=null,index=0){
  if(role)await f.choose('duty-list',q=>q.role===role);
  else await f.choose('flight-list');
  const link=f.reply.departures.at(index);
  await f.choose('select-flight',q=>q.runId===link.run.runId);
  assert.equal(f.reply.connection.canReach,true);
  return f.reply.connection;
}
export async function enterGate(f,role=null,index=0){
  const link=await selectRun(f,role,index);
  await f.choose('to-apron');
  assert.equal(f.reply.pose.stage,'to-gate');
  f.setTime(Math.max(link.transfer.endMs,link.run.boardOpenMs));
  await f.step();
  assert.equal(f.reply.pose.phase,'gate-open');
  return link;
}
export async function streetExit(f){
  const leg=airJourney(f.reply.itinerary);
  const when=Math.max(leg.returning.endMs,f.context.nowMs);
  f.setTime(when+15000);await f.step();
  assert.equal(f.reply.pose.stage,'outside');
  const result=await f.choose('ack');
  assert.deepEqual(result.land,leg.exit.point);
  assert.equal(result.state.trip,null);
  return result;
}
export async function hire(f,role){
  await f.choose('jobs');
  await f.choose('apply-'+role);
  assert.equal(f.context.record.log.airJob,undefined);
  const result=await f.choose('accept-job');
  const {action,...job}=result.jobChange;
  assert.equal(role,job.role);
  assert.equal(action,'hire');
  assert.deepEqual(job,f.context.record.log.airJob);
  assert.equal(f.reply.jobChange,undefined);
  return job;
}
