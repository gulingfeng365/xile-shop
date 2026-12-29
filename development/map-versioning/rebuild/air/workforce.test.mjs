import test from 'node:test';
import assert from 'node:assert/strict';
import {industries,shiftMs} from '../../../../site/city2d-jobs.js';
import {staffSummary,attendanceText} from '../../../../site/city2d-rebuild-air-career.js';
import {airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {airWorkforce} from './workforce.mjs';
import {airDutyResult,dutyTasks} from './mission.mjs';
import {atCounter,enterGate,hire,streetExit} from './operator-fixture.mjs';
import {clone} from './fixture.mjs';
import {airStep} from './host.mjs';

const role='cabin';
async function trained(){
  const sample=await atCounter(),{f}=sample;
  await f.choose('train-cabin');await f.ready();await f.choose('jet-brief');await f.ready();
  const row=Math.ceil(f.reply.lesson.attention/2);
  for(const id of ['jet-row-'+row,'jet-verify','jet-arm','jet-secure','jet-respond','jet-stash',
    'jet-ready','jet-disarm','finish-training']){
    await f.ready();await f.choose(id);
  }
  return sample;
}
test('independent airline role keys use the transport sector as a reference only',()=>{
  assert.equal(airWorkforce.length,4);
  assert.equal(new Set(airWorkforce.map(r=>r.key)).size,4);
  for(const r of airWorkforce){
    assert.equal(r.sector,8);assert.equal(r.industry,'交通物流');
    assert.equal(r.key,'extra:air-'+r.role);
    assert.ok(!industries[r.sector].jobs.some(job=>job.title===r.label));
    assert.equal(r.referencePay,industries[r.sector].jobs[r.grade].pay);
    assert.equal(r.referenceShiftMs,shiftMs);
    assert.equal(r.currency,'联邦币');
  }
});

test('missing terms, a blocked person, changed contract and forged grade never appoint an employee',async()=>{
  const {f,airServices,staff}=await trained();
  delete airServices.staff;
  await f.step();assert.equal(f.offered('jobs'),undefined);assert.equal(f.offered('duty-list'),undefined);
  for(const missing of [null,{}, {...staff,revision:'other'},{...staff,contractId:''},
    {...staff,openings:['bad-role']},{...staff,wages:{...staff.wages,cabin:0}},
    {...staff,employerName:'\nwrong'}]){
    airServices.staff=missing;await f.step();assert.equal(f.offered('jobs'),undefined);
    await f.step('duty-list',false,{role});
  }
  airServices.staff=staff;staff.eligible=false;
  await f.step();await f.choose('jobs');
  assert.equal(f.offered('apply-cabin'),undefined);
  staff.eligible=true;staff.openings=['captain'];
  await f.step();await f.step('apply-captain',false,{role:'captain'});
  await f.step('apply-cabin',false,{role});
  staff.openings.push('cabin');staff.wages[role]=19;
  await f.step();await f.choose('apply-cabin');
  assert.equal(f.reply.proposal.wage,19);
  await f.step('accept-job',false,{wage:999});
  staff.wages[role]+=1;
  await f.step('accept-job',false);
  assert.equal(f.context.record.log.airJob,undefined);
  assert.equal(f.offered('accept-job'),undefined);
  await f.choose('jobs');await f.choose('close-jobs');
  const hired=await hire(f,role);
  assert.equal(hired.wage,20);
  assert.equal(hired.employerId,staff.employerId);
  assert.equal(f.reply.staff.current.eligible,true);
  assert.ok(f.offered('duty-list'));
  const repeated=await f.step('accept-job',false);assert.equal(repeated.jobChange,undefined);
  const fake=clone(f.context.record);fake.log.airJob.role='captain';
  assert.equal((await airStep({...f.context,record:fake,body:null})).reason,'record-unavailable');
  staff.contractId+='-new';
  await f.step();assert.ok(!f.offered('duty-list'));
  assert.deepEqual(f.context.record.log.airJob,hired);
  await f.choose('jobs');await f.choose('review-leave');
  const declined=await f.choose('jobs');
  assert.equal(declined.jobChange,undefined);
  assert.deepEqual(f.context.record.log.airJob,hired);
});

test('a registered crew member retains the departure employer, prior attendance and verified settlement across cities',async()=>{
  const {f,airServices,staff}=await trained();
  const original=await hire(f,role);
  const {run}=await enterGate(f,role,0);
  const terms=clone(staff);staff.eligible=false;
  const failed=await f.step('sign-duty',false,{runId:run.runId,role});
  assert.equal(failed.reason,'air-contract');
  staff.eligible=true;
  await f.step();await f.choose('sign-duty');
  const itinerary=airJourney(f.reply.itinerary);
  assert.deepEqual(f.context.record.trip.job,original);
  assert.equal(f.reply.itinerary.job,undefined);
  assert.equal(f.reply.itinerary.receipt,undefined);
  assert.equal(JSON.stringify(f.reply).includes(original.contractId),false);
  const actorRecord=clone(f.context.record);
  actorRecord.trip.job.wage++;
  assert.equal((await airStep({...f.context,record:actorRecord,body:null})).reason,'record-unavailable');
  const replacement={...terms,employerId:81,employerName:'目的地试验航空队',contractId:'test-away'};
  airServices.staff=replacement;
  await f.step('leave-job',false);
  for(const q of dutyTasks(itinerary.carriage)){
    f.setTime(q.openMs+1);await f.step();await f.choose(q.answer);
  }
  const receipt=airDutyResult(f.context.record,itinerary.carriage.endMs);
  assert.ok(receipt?.passed);
  assert.equal(f.reply.staff.current.employerName,original.employerName);
  assert.equal(f.reply.staff.current.eligible,false);
  const done=await streetExit(f);
  assert.deepEqual(done.dutyResult,receipt);
  assert.equal(done.reply.staff.last.status,'unverified');
  assert.deepEqual(done.state.log.airAttendance,{...receipt,job:original});
  const destination=airAirport(run.to);
  f.context.ground={...f.context.ground,point:done.land,district:destination.district,
    seq:f.context.ground.seq+1,motionMs:f.context.nowMs};
  await f.enter();
  assert.equal(f.reply.staff.current.employerName,original.employerName);
  assert.equal(f.reply.staff.current.local,false);
  assert.equal(f.reply.staff.employerName,replacement.employerName);
  const paid={id:receipt.id,runId:receipt.runId,role,passed:true,status:'paid',
    amount:original.wage,receiptId:'synthetic-proof/only'};
  for(const wrong of [{receiptId:''},{amount:999},{id:'wrong'},{status:'unsupported'},{role:'captain'},{passed:false}]){
    replacement.last={...paid,...wrong};await f.step();
    assert.equal(f.reply.staff.last.status,'unverified');assert.equal(f.reply.staff.last.amount,0);
  }
  replacement.last={...paid,status:'pending',amount:0};await f.step();
  assert.equal(f.reply.staff.last.status,'pending');
  replacement.last=paid;
  airServices.approved=false;await f.step();
  assert.equal(f.reply.staff.last.status,'unverified');
  assert.equal(f.reply.staff.last.amount,0);
  assert.ok(!staffSummary(f.reply).includes('已入账'));
  airServices.approved=true;await f.choose('jobs');
  assert.equal(f.reply.staff.last.status,'paid');
  assert.equal(f.reply.staff.last.amount,original.wage);
  assert.ok(staffSummary(f.reply).includes(original.employerName));
  assert.ok(staffSummary(f.reply).includes('已入账 '+original.wage+' 联邦币'));
  assert.ok(attendanceText({passed:false,missed:1,status:'paid'}).includes('未计薪'));
  assert.equal(JSON.stringify(f.reply).includes(paid.receiptId),false);
  await f.choose('review-leave');
  assert.equal(f.reply.proposal.employerName,original.employerName);
  const leaving=await f.choose('leave-job');
  assert.deepEqual(leaving.jobChange,{action:'leave',...original});
  assert.equal(leaving.state.log.airJob,undefined);
  assert.deepEqual(leaving.state.log.airAttendance,done.state.log.airAttendance);
  await f.step('leave-job',false);
  assert.equal(f.reply.staff.last.status,'paid');
  const next=await hire(f,role);
  assert.equal(next.employerId,replacement.employerId);
  assert.notEqual(next.contractId,original.contractId);
  assert.equal(f.reply.crew.cabin.duties,1);
});

test('the explicit no-staff trial cannot generate a private attendance result or a wage',async()=>{
  const {f,airServices}=await trained();
  airServices.trial=true;airServices.staff=null;
  await f.step();assert.equal(f.offered('duty-list'),undefined);
  delete airServices.staff;await f.step();
  await enterGate(f,role);
  await f.choose('sign-duty');
  const {carriage}=airJourney(f.reply.itinerary);
  for(const q of dutyTasks(carriage)){
    f.setTime(q.openMs+1);await f.step();await f.choose(q.answer);
  }
  assert.equal(airDutyResult(f.context.record,carriage.endMs),null);
  const result=await streetExit(f);
  assert.equal(result.dutyResult,undefined);
  assert.equal(result.state.log.airAttendance,undefined);
  assert.equal(result.state.log.airJob,undefined);
  assert.equal(result.state.log.crew.cabin.duties,0);
});
