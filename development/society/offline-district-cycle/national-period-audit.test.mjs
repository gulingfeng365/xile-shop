import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {periodLedger,periodEvidence} from './national-period-audit.mjs';

// Synthetic two-district economy. The third minor is counted as 14..17
// across a settlement boundary. The next district starts at minor zero.
const scope={cities:1,districts:2,settlements:3,population:13,households:7,minor:4,retired:4,workingAge:5};
const policy='c38-local-day-v15';
const stamp=i=>createHash('sha256').update(String(i)).digest('hex');
const head=n=>stamp(stamp(n+'a')+stamp(n+'b'));
const jsonl=rows=>rows.map(r=>JSON.stringify(r)).join('\r\n')+'\r\n';
const baseline={day:0,...scope,formal:false};
function daily(day){
 return {...scope,day,formal:false,complete:true,pending:0,policy,earned:40,productionTax:2,residentReturn:2,
  pensions:2,incomeSupport:1,contributions:3,openingCash:200+4*(day-1),cash:200+4*day,spent:38,
  mealAid:7,extra:'private data',audit:{allAccounts:true,verifiedBefore:true},
  headsSha256:head(day),previousHeadsSha256:day===1?null:head(day-1)};
}
function fixture(day=30){
 const days=Array.from({length:30},(_,i)=>daily(day-29+i));
 const ledger=periodLedger(day,[jsonl(days)],scope);
 const checkpoint={headsSha256:head(day),previousHeadsSha256:head(day-1)};
 function district(id,ages,boundaries,places,incomes){
  const a=id==='a',population=ages.length,households=incomes.length;
  const flags=Uint8Array.from(ages),families=Uint32Array.from(boundaries);
  const d={district:id,city:0,population,places:places.map(({kind,home,end})=>({kind,population:families[end]-families[home]}))};
  const report={day,district:id,city:0,policy,population,households,incomeDays:30,periodIncome:a?780:480,
   retired:a?4:0,minor:a?3:1,workingAge:a?2:3,
   earned:a?24:16,productionTax:a?2:0,residentReturn:a?2:0,pensions:a?2:0,incomeSupport:a?0:1,contributions:a?2:1,
   openingCash:100+2*(day-1),cash:100+2*day,spent:a?24:14};
  return [d,{flags,families,places},{day,report,flags:flags.slice(),digest:stamp(day+id),
   receipts:{periodIncome:Uint16Array.from(incomes)}}];
 }
 const rows=[
  district('a',[2,2,1,1,4,1,4,2,2],[0,1,4,6,7,9],
   [{kind:'town',home:0,end:2},{kind:'village',home:2,end:5}],[0,160,150,320,150]),
  district('b',[4,1,4,4],[0,2,4],[{kind:'main',home:0,end:2}],[130,350])
 ];
 return {days,ledger,checkpoint,rows,run:()=>periodEvidence(ledger,checkpoint,rows)};
}

test('cash flows counted once per home, equivalent income weighted by people across districts',()=>{
 const r=fixture().run(),n=r.national;
 assert.equal(r.formal,false);
 assert.equal(n.people,13);assert.equal(n.households,7);
 assert.equal(n.periodIncome,(40+2+2+1-3)*30);
 assert.deepEqual(r.flows,{earned:1200,residentReturn:60,pensions:60,incomeSupport:30,contributions:90});
 // Independent pairwise Gini and exact 2.6-person quintile boundaries.
 const values=[0,...Array(9).fill(100),350/1.5,350/1.5,320],sum=values.reduce((a,b)=>a+b,0);
 const gap=values.flatMap(x=>values.map(y=>Math.abs(x-y))).reduce((a,b)=>a+b,0);
 assert.ok(Math.abs(n.gini-gap/(2*13*sum))<1e-12);
 assert.ok(Math.abs(n.s80s20-(320+1.6*350/1.5)/160)<1e-12);
 assert.ok(Math.abs(n.mean-sum/13)<1e-12);
 assert.equal(n.median,100);assert.equal(r.povertyThreshold,60);assert.equal(n.poverty,1/13);
 assert.equal(r.rural.people,5);assert.equal(r.rural.periodIncome,620);
 assert.equal(r.urban.people,8);assert.equal(r.urban.periodIncome,640);
 assert.equal(r.urban.poverty,1/8);assert.equal(r.rural.poverty,0);
 assert.equal(n.zeroIncomeHouseholds,1);assert.equal(n.zeroIncomePeople,1);
 assert.equal(r.retiredAlone.zeroIncomePeople,1);
 assert.equal(r.retiredAlone.gini,null);assert.equal(r.retiredAlone.s80s20,null);
 assert.equal(r.retiredAlone.poverty,1);assert.equal(r.retiredTogether.people,2);
 assert.equal(r.retiredWithOthers.people,3);assert.equal(r.withoutRetirees.people,7);
 assert.equal(r.withMinors.people,7);assert.equal(r.withMinors.median,100);
 assert.doesNotMatch(JSON.stringify(r),/private data|hist|mealAid|openingCash|receipts|families/);
});

test('calendar month after a restart uses only its own 30 observations, not savings or discounts',()=>{
 const {days,ledger,checkpoint,rows,run}=fixture(60);
 const earlier=Array.from({length:30},(_,i)=>daily(i+1));
 earlier[0].policy='c38-local-day-v14';
 const segments=[jsonl([baseline,...earlier,...days.slice(0,8)]),jsonl([baseline,...days.slice(8),daily(61)])];
 const joined=periodLedger(60,segments,scope);
 assert.deepEqual(joined,ledger);
 assert.deepEqual(periodEvidence(joined,checkpoint,rows),run());
 assert.equal(joined.firstDay,31);assert.equal(joined.openingHeadsSha256,head(30));
 for(const r of days)r.mealAid+=100;
 assert.deepEqual(periodLedger(60,[jsonl(days)],scope),ledger);
 days[0].audit.verifiedBefore=false;
 assert.equal(periodLedger(60,[jsonl(days)],scope).verifiedBeforeDays,29);
});

test('a zero-income family contributes all its members and a zero bottom quintile has no finite ratio',()=>{
 const {rows,run}=fixture();
 const amounts=rows[0][2].receipts.periodIncome;
 amounts[3]+=amounts[1];amounts[1]=0;
 const {national,urban,withMinors}=run();
 assert.equal(national.periodIncome,1260);
 assert.equal(national.zeroIncomeHouseholds,2);
 assert.equal(national.zeroIncomePeople,4);
 assert.equal(urban.zeroIncomePeople,4);
 assert.equal(withMinors.zeroIncomePeople,3);
 assert.equal(national.s80s20,null);
 assert.ok(national.gini>0&&national.gini<1);
});

test('incomplete months, mixed policy, duplicate days, bad links and unfunded transfers are rejected',()=>{
 const {days}=fixture();
 const read=rows=>periodLedger(30,[jsonl(rows)],scope);
 assert.throws(()=>periodLedger(29,[jsonl(days)],scope),/月末/);
 assert.throws(()=>periodLedger(30,['{'],scope),/JSON/);
 assert.throws(()=>read(days.slice(0,-1)),/缺少/);
 assert.throws(()=>read(days.slice(1)),/缺失/);
 assert.throws(()=>read([...days,days[29]]),/重复/);
 for(const patch of [{policy:'c38-local-day-v14'},{complete:false},{pending:1},{formal:true},{households:6},
  {audit:{allAccounts:false}},{incomeSupport:-1},{earned:Number.MAX_SAFE_INTEGER},{residentReturn:1},
  {pensions:4},{incomeSupport:3,contributions:5},{contributions:0},{contributions:null},{headsSha256:head(2)},{previousHeadsSha256:head(5)},
  {previousHeadsSha256:null},{openingCash:1},{spent:1},{cash:999}]){
  const bad=days.slice();bad[10]={...bad[10],...patch};
  assert.throws(()=>read(bad),/全月收入核验/);
 }
 const later=fixture(60);
 assert.throws(()=>periodLedger(60,[jsonl([{...daily(30),headsSha256:head(28)},...later.days])],scope),/接续/);
});

test('closing evidence must match both linked heads, every home, every district and the month total',()=>{
 const cases=[
  f=>f.checkpoint.headsSha256=head(3),
  f=>f.checkpoint.previousHeadsSha256=head(28),
  f=>f.rows.reverse(),
  f=>f.rows.pop(),
  f=>f.rows.push(f.rows[0]),
  f=>f.rows[0][2].report.incomeDays=29,
  f=>f.rows[0][2].report.policy='c38-local-day-v14',
  f=>f.rows[0][2].flags[2]=0,
  f=>f.rows[0][1].places[1].home=1,
  f=>f.rows[0][2].receipts.periodIncome=new Uint32Array(5),
  f=>f.rows[0][2].receipts.periodIncome=new Uint16Array(4),
  f=>f.rows[0][2].receipts.periodIncome[2]++,
  f=>f.rows[0][2].receipts.periodIncome[0]=65535,
  f=>{f.rows[0][2].report.pensions--;f.rows[0][2].report.incomeSupport++},
  f=>{f.rows[1][2].receipts.periodIncome[1]++;f.rows[1][2].report.periodIncome++},
  f=>{f.rows[1][2].report.earned+=2;f.rows[1][2].report.spent+=2}
 ];
 for(const change of cases){
  const f=fixture();change(f);
  assert.throws(f.run,/全月收入核验/);
 }
});

test('both complete v15 and v16 months retain their own policy; mixed pricing queues cannot masquerade as a full month',()=>{
 const rows=Array.from({length:30},(_,i)=>daily(i+1));
 assert.equal(periodLedger(30,[jsonl(rows)],scope).policy,policy);
 rows[0].policy='c38-local-day-v16';
 assert.throws(()=>periodLedger(30,[jsonl(rows)],scope),/全国日报覆盖/);
 for(const r of rows)r.policy='c38-local-day-v16';
 assert.equal(periodLedger(30,[jsonl(rows)],scope).policy,'c38-local-day-v16');
});
