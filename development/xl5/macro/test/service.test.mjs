import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMacro,switchName} from '../src/index.mjs';
import {statsFixture,testService} from '../fixtures/statistics.mjs';
import {head as sample,month} from '../fixtures/settlements.mjs';

const lab=async t=>{
  const f=await statsFixture();
  t.after(f.close);return f;
};
const demoHead=()=>({...sample,worldVersion:1,epochAt:0});
const signed=(h,args,patch={})=>({...args,eventId:'xl5_macro_release_1',revision:1,approved:true,
  isolated:h.isolated,worldMs:h.worldMs,withdrawn:false,...patch});

test('upstream owner-only economy authenticates both roles; original values, world and DB are preserved',async t=>{
  const f=await lab(t);
  const count=f.count();
  assert.equal((await f.get({owner:false})).status,403);
  const records=[f.record(1),f.record(1,{cohort:'registered'}),f.record(1,{cohort:'approved-model'})];
  const {service,env,host}=testService(f.head,records);
  const q=await service.decorate(f.report);
  const s=q.xl5_macro;
  assert.ok(s.available&&s.synthetic);
  assert.equal(q.economy,f.report.economy);
  assert.equal(s.point.observed.paidCents,1200);
  assert.equal(s.point.observed.enterpriseLifetimeProfitCents,2500);
  assert.equal(s.point.observed.unemploymentRate,null);
  assert.equal(s.point.estimate.modelEmployed,11791445);
  assert.equal(s.groups['approved-model'].months[0].kind,'estimate');
  assert.equal(s.groups.activity.months[0].index,104);
  assert.equal(f.count(),count);
  assert.doesNotMatch(JSON.stringify(s),/fixture-private|session|actorId|sampleKey|sourceStamp|proof-payment/);
  host.access=()=>({statisticsOwner:false});
  assert.equal(await service.decorate(f.report),f.report);
  env[switchName]=false;
  host.access=()=>assert.fail('disabled service did work');
  assert.equal(await service.decorate(f.report),f.report);
  assert.equal((await service.publication('2026-01')).reason,'disabled');
  assert.equal(await createMacro().decorate(f.report),f.report);
});

test('month correction restates dependent months across advanced heads; restored state cannot hide tombstones',async t=>{
  const f=await lab(t),head={...f.head},rows=[f.record(1),f.record(2),f.record(3)];
  const {service}=testService(head,rows);
  const initial=await service.inspect(f.report);
  assert.equal(initial.groups.activity.months[2].employmentChange,0);
  assert.equal((await service.inspect(f.report)).groups.activity.recomputedFrom,null);
  const e={...f.record(2),revision:2};
  e.payload.rows[0].labour.employed++;e.payload.rows[0].labour.labourForce++;
  rows.push(e);head.worldVersion++;
  const r={...f.report,asOf:{...f.report.asOf,version:head.worldVersion},
    economy:{...f.report.economy,worldVersion:head.worldVersion}};
  const changed=await service.inspect(r);
  assert.equal(changed.groups.activity.recomputedFrom,'2026-02');
  assert.equal(changed.groups.activity.months[2].employmentChange,-1);
  const {checkpoint}=await service.checkpoint();
  assert.equal(checkpoint.audit.length,4);
  const fresh=testService(head,rows).service;
  const recovered=await fresh.inspect(r,{checkpoint});
  assert.deepEqual(recovered.groups.activity.months,changed.groups.activity.months);
  assert.equal((await testService(head,rows.filter(q=>q.scope.period!=='2026-02')).service.inspect(r,{checkpoint})).available,false);
  rows.push({...e,revision:3,kind:'statistics.withdrawn',payload:null});
  const {groups}=await fresh.inspect(r);
  assert.equal(groups.activity.months[1].employmentChange,null);
  assert.equal(groups.activity.months.length,2);
  assert.equal(await service.decorate(f.report),f.report);
});
test('public facts require all inputs public, exact original approval and verified coverage; samples stay isolated',async()=>{
  const head=demoHead(),eligible=month(1,{visibility:'public'});
  const no=await testService(head,[eligible]).service.publication('2026-01');
  assert.equal(no.available,false);
  const readRelease=args=>signed(head,args);
  const lab=testService(head,[eligible],{readRelease}),service=lab.service;
  const {preview,event}=await service.publication('2026-01');
  assert.equal(event,undefined);
  assert.equal(preview.visibility,'test');
  assert.equal(preview.kind,'macro.period');
  assert.equal(preview.scope.synthetic,true);
  assert.equal(preview.payload.gdp,296*560000);
  assert.equal(preview.payload.priceIndex.numerator,104000000);
  assert.doesNotMatch(JSON.stringify(preview),/activity-fixture|enterpriseLifetime|approved-model|products|eventSource|personId/);
  lab.host.readRelease=args=>signed(head,args,{hash:'old'});
  assert.equal((await service.publication('2026-01')).available,false);
  const hidden=month(1,{visibility:'public'});
  for(const row of hidden.payload.rows)row.labour={employed:0,paidWorkers:0,labourForce:null,seekers:null,payroll:0};
  for(const e of [month(),month(1,{count:295,visibility:'public'}),month(1,{cohort:'approved-model'}),hidden]){
    const attempt=await testService(head,[e],{readRelease}).service.publication('2026-01');
    assert.equal(attempt.available,false);
  }
  const withdrawn={...eligible,revision:2,kind:'statistics.withdrawn',payload:null};
  const revoked=await testService(head,[eligible,withdrawn],{
    readRelease:args=>signed(head,args,{withdrawn:true,revision:2})
  }).service.publication('2026-01');
  assert.equal(revoked.preview.payload,null);
  assert.equal(revoked.preview.revision,2);
});
test('role revocation or world changes between reads cancel the result',async()=>{
  const head=demoHead();
  const record=month(1,{visibility:'public'});
  for(const type of ['role','head']){
    let access=true;
    const {service}=testService(head,[record],{
      access:()=>({releaseReader:access}),readRelease:args=>{
        if(type==='head')head.worldVersion++;
        else access=false;
        return signed(head,args);
      }});
    assert.equal((await service.publication('2026-01')).available,false);
  }
});

test('a partially received manifest cannot be checkpointed even after an earlier good read',async t=>{
  const f=await lab(t),records=[f.record(1),f.record(2)];
  const {service}=testService(f.head,records);
  assert.equal((await service.inspect(f.report)).available,true);
  assert.ok((await service.checkpoint()).available);
  const missing=records.pop();
  assert.equal((await service.inspect(f.report)).available,false);
  assert.equal((await service.checkpoint()).available,false);
  records.push(missing);
  assert.equal((await service.inspect(f.report)).available,true);
  assert.ok((await service.checkpoint()).available);
});

test('publication cannot reuse IDs across periods or forget a signed withdrawal on process restart',async t=>{
  const f=await lab(t);
  const records=[f.record(1,{visibility:'public'}),f.record(2,{visibility:'public'})];
  let release={};
  const readRelease=args=>signed(f.head,args,release);
  const {service}=testService(f.head,records,{readRelease});
  assert.ok((await service.publication('2026-01')).available);
  assert.equal((await service.publication('2026-02')).available,false);
  assert.equal((await service.publication('2027-01')).available,false);
  records.push({...records[0],revision:2,visibility:'owner'});
  release={revision:2,withdrawn:true};
  assert.equal((await service.publication('2026-01')).preview.payload,null);
  const {checkpoint}=await service.checkpoint();
  assert.equal(checkpoint.releases.length,1);
  const fresh=()=>testService(f.head,records,{readRelease});
  assert.equal((await fresh().service.inspect(f.report,{checkpoint:{...checkpoint,releases:[]}})).available,false);
  const next=fresh();
  assert.ok((await next.service.inspect(f.report,{checkpoint})).available);
  records.push({...records[0],revision:3});
  release={revision:3};
  assert.equal((await next.service.publication('2026-01')).available,false);
  assert.equal(next.alarms.at(-1).reason,'release-conflict');
});
