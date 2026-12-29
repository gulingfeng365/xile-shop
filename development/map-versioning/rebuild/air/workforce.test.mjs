import test from 'node:test';
import assert from 'node:assert/strict';
import {industries,shiftMs} from '../../../../site/city2d-jobs.js';
import {additionalOccupationCatalog} from '../../../../site/city2d-occupation-catalog.js';
import {occupationRole} from '../../../society/world63-occupation-roster.mjs';
import {staffSummary,attendanceText,wageText,workedText,drawCareer} from '../../../../site/city2d-rebuild-air-career.js';
import {airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {airWorkforce,staffCard,jobTerms} from './workforce.mjs';
import {airDutyResult,dutyTasks} from './mission.mjs';
import {atCounter,enterGate,hire,streetExit} from './operator-fixture.mjs';
import {clone} from './fixture.mjs';
import {tracedCanvas} from './ui-fixture.mjs';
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
test('all four airline occupations satisfy the existing transport role interface without a base salary',()=>{
  assert.equal(airWorkforce.length,4);
  assert.equal(new Set(airWorkforce.map(r=>r.key)).size,4);
  for(const r of airWorkforce){
    assert.equal(r.sector,8);assert.equal(r.industry,'交通物流');
    assert.equal(r.key,'extra:air-'+r.role);
    assert.ok(!industries[r.sector].jobs.some(job=>job.title===r.label));
    assert.equal(r.title,r.label);assert.equal(r.proposed,true);
    for(const name of ['referencePay','grade','pay','wage'])assert.ok(!Object.hasOwn(r,name));
    assert.ok(r.duty.length>5);
    assert.deepEqual(occupationRole({sector:8},r.key,airWorkforce),
      {key:r.key,title:r.title,duty:r.duty,modelRole:false,isolatedProposedRole:true});
    assert.equal(occupationRole({sector:5},r.key,airWorkforce),null);
    for(const q of additionalOccupationCatalog){
      if(q.key===r.key||q.sector===8&&q.title===r.title){
        assert.equal(q.key,r.key);assert.equal(q.title,r.title);assert.equal(q.sector,r.sector);
      }
    }
    assert.equal(r.referenceShiftMs,shiftMs);
    assert.equal(r.currency,'联邦币');
  }
});

test('missing terms, a blocked person, changed contract and forged grade never appoint an employee',async()=>{
  const {f,airServices,staff}=await trained();
  delete airServices.staff;
  await f.step();assert.equal(f.offered('jobs'),undefined);assert.equal(f.offered('duty-list'),undefined);
  for(const missing of [null,{}, {...staff,revision:'other'},{...staff,contractId:''},
    {...staff,openings:['bad-role']},{...staff,openings:Array(1)},
    ...[0,-1,101,1.1,Number.MAX_SAFE_INTEGER,NaN,Infinity,'12',false,undefined].map(cabin=>
      ({...staff,wages:{...staff.wages,cabin}})),
    ...[null,[],{other:12},Object.create({cabin:12})].map(wages=>({...staff,wages})),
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

test('a missing carrier rate leaves training and the roster visible but blocks this role only',async()=>{
  const {f,staff}=await trained();
  staff.wages={captain:89,ground:31,cabin:null};
  await f.step();await f.choose('jobs');
  const row=role=>f.reply.staff.roles.find(q=>q.role===role);
  assert.equal(row('cabin').trained,true);
  for(const r of ['cabin','first-officer']){
    assert.equal(row(r).wage,null);assert.equal(row(r).open,false);assert.equal(row(r).mayApply,false);
    assert.equal(jobTerms(staff,r),null);
  }
  assert.equal(row('ground').open,true);assert.equal(row('ground').mayApply,false);
  assert.equal(row('captain').wage,89);
  await f.step('apply-cabin',false,{role});
  const {ctx,state}=tracedCanvas();
  drawCareer(ctx,{w:330,h:332,p:f.reply.pose,frame:f.reply});
  assert.ok(state.words.includes('未核价'));assert.ok(state.words.includes('31 联邦币 / 4 小时'));
  staff.wages={};await f.step();
  assert.match(f.reply.notice,/尚未核价/);assert.ok(f.reply.staff.roles.every(q=>!q.open&&!q.mayApply));
  assert.equal(f.offered('apply-cabin'),undefined);
  await f.choose('close-jobs');assert.ok(f.offered('train-cabin'));
  staff.wages={cabin:1};await f.choose('jobs');assert.ok(row('cabin').mayApply);
  await f.choose('apply-cabin');assert.equal(f.reply.proposal.wage,1);
  staff.wages.cabin=null;await f.step('accept-job',false);
  assert.ok(!f.offered('accept-job'));assert.equal(f.context.record.log.airJob,undefined);
  await f.choose('jobs');await f.choose('close-jobs');
  staff.wages={cabin:100};const contract=await hire(f,'cabin');
  assert.equal(contract.wage,100);assert.ok(f.offered('duty-list'));
  staff.wages={cabin:null};await f.step();
  assert.equal(f.reply.staff.current.wage,100);assert.equal(f.reply.staff.current.eligible,false);
  assert.ok(!f.offered('duty-list'));await f.step('duty-list',false,{role});
  await f.choose('jobs');await f.choose('review-leave');await f.choose('leave-job');
  assert.ok(!f.context.record.log.airJob);
});

function ledgerProof(receipt,rate,workedMs,priorCarry){
  const n=BigInt(workedMs)*BigInt(rate)+BigInt(priorCarry),d=BigInt(shiftMs);
  const amount=Number(n/d),carry=Number(n%d);
  return {id:receipt.id,runId:receipt.runId,role:receipt.role,passed:true,status:amount?'paid':'accrued',
    amount,workedMs,rate,priorCarry,carry,...amount?{receiptId:'synthetic-proof/only'}:{}};
}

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
  const paid=ledgerProof(receipt,original.wage,18*60000+4000,shiftMs-1);
  assert.ok(paid.amount>0&&paid.amount<original.wage);
  for(const wrong of [{receiptId:''},{receiptId:undefined},{amount:999},{amount:original.wage},{id:'wrong'},
    {runId:'other'},{status:'unsupported'},{role:'captain'},{passed:false},{workedMs:0},{workedMs:1.2},
    {workedMs:paid.workedMs+1},{rate:paid.rate+1},{rate:1000},{priorCarry:-1},{priorCarry:shiftMs},
    {priorCarry:0},{carry:shiftMs},{carry:paid.carry-1},{carry:-1},{carry:0.1},
    {status:'pending'},{status:'accrued'},{status:'pending',receiptId:null,amount:0}]){
    replacement.last={...paid,...wrong};await f.step();
    assert.equal(f.reply.staff.last.status,'unverified');assert.equal(f.reply.staff.last.amount,0);
    assert.equal(f.reply.staff.last.workedMs,undefined);
  }
  const accrued=ledgerProof(receipt,original.wage,517,0);
  replacement.last=accrued;await f.step();
  assert.equal(f.reply.staff.last.status,'accrued');assert.equal(f.reply.staff.last.amount,0);
  assert.ok(staffSummary(f.reply).includes('已结转'));
  assert.ok(staffSummary(f.reply).includes('工时 不足 1 秒'));
  for(const wrong of [{status:'pending'},{status:'paid'},{receiptId:'prior-account'}]){
    replacement.last={...accrued,...wrong};await f.step();assert.equal(f.reply.staff.last.status,'unverified');
  }
  replacement.last={...paid,status:'pending',receiptId:null};await f.step();
  assert.equal(f.reply.staff.last.status,'pending');
  assert.equal(f.reply.staff.last.amount,paid.amount);
  assert.ok(staffSummary(f.reply).includes('待领取 '+paid.amount+' 联邦币'));
  assert.ok(!staffSummary(f.reply).includes('已入账'));
  replacement.last=paid;
  airServices.approved=false;await f.step();
  assert.equal(f.reply.staff.last.status,'unverified');
  assert.equal(f.reply.staff.last.amount,0);
  assert.ok(!staffSummary(f.reply).includes('已入账'));
  airServices.approved=true;await f.choose('jobs');
  assert.equal(f.reply.staff.last.status,'paid');
  assert.equal(f.reply.staff.last.amount,paid.amount);
  assert.equal(f.reply.staff.last.workedMs,paid.workedMs);
  assert.equal(f.reply.staff.last.rate,original.wage);assert.equal(f.reply.staff.last.carry,paid.carry);
  assert.equal(f.reply.staff.last.priorCarry,shiftMs-1);
  assert.ok(staffSummary(f.reply).includes('工时 18分4秒'));
  for(const [w,h] of [[330,355],[670,352],[310,130]]){
    const {state,ctx}=tracedCanvas();
    drawCareer(ctx,{w,h,p:f.reply.pose,frame:f.reply});
    assert.ok(state.words.includes('已入账 '+paid.amount+' 联邦币'));
    assert.ok(!state.words.includes('已入账 '+original.wage+' 联邦币'));
    assert.ok(state.words.some(t=>t.includes('18分4秒')));
  }
  for(const workedMs of [1,shiftMs-1,shiftMs,shiftMs*2,Number.MAX_SAFE_INTEGER]){
    const x=ledgerProof(receipt,original.wage,workedMs,1);
    replacement.last=x;
    const last=()=>staffCard(f.context,f.context.record).last;
    assert.equal(last().amount,x.amount);assert.equal(last().status,x.status);
    x.carry++;
    assert.equal(last().status,'unverified');
  }
  replacement.last=paid;
  assert.ok(staffSummary(f.reply).includes(original.employerName));
  assert.ok(staffSummary(f.reply).includes('已入账 '+paid.amount+' 联邦币'));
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
test('rates, attendance duration and verified settlement are distinct',()=>{
  assert.equal(wageText(null),'未核价');assert.equal(wageText(101),'未核价');
  assert.equal(wageText(99),'99 联邦币 / 4 小时');
  assert.equal(workedText(0),'');assert.equal(workedText(1),'不足 1 秒');
  assert.equal(workedText(90000),'1分30秒');assert.equal(workedText(7202150),'2时0分2秒');
  assert.equal(workedText(40*60000),'40分');
  assert.equal(attendanceText({passed:true,status:'pending',amount:5}),'待领取 5 联邦币');
  assert.equal(attendanceText({passed:true,status:'accrued',amount:0}),'不足 1 联邦币 · 已结转');
});
test('desk displays each authorized rate in four-hour units and never fills missing offers locally',async()=>{
  const {f,staff}=await atCounter();
  staff.wages={captain:52,'first-officer':38,cabin:26,ground:20};
  await f.choose('jobs');
  for(const [w,h] of [[690,280],[330,325],[320,107]]){
    const {ctx,state}=tracedCanvas();
    drawCareer(ctx,{w,h,p:f.reply.pose,frame:f.reply});
    for(const rate of Object.values(staff.wages))assert.ok(state.words.includes(wageText(rate)));
  }
  staff.wages={ground:20};await f.step();
  assert.deepEqual(f.reply.staff.roles.map(q=>q.wage),[null,null,null,20]);
  assert.ok(f.reply.staff.roles.every(q=>!q.mayApply));
});
