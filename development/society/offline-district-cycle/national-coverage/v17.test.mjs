import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const json=name=>JSON.parse(file(name));
function days(v=17){
 const [header,...lines]=file('v'+v+'-days1-30.csv').trimEnd().split('\n');
 const keys=header.split(',');
 assert.equal(keys.length,107);
 assert.equal(lines.length,30);
 return lines.map(line=>{
  const row=line.split(',');
  assert.equal(row.length,keys.length);
  return Object.fromEntries(keys.map((key,i)=>[key,!i||key.includes('摘要')?row[i]:Number(row[i])]));
 });
}
test('every v17 close agrees with the original 104 economic and attendance columns',()=>{
 const previous=days(16),monthly=json('v17-month-30.json');
 let prior='',deductions=0,earned=0,short=0;
 const hashes=new Set();
 for(const [i,r] of days().entries()){
  assert.equal(r.日序,i+1);
  assert.equal(r.核账规则,'c38-local-day-v17');
  assert.equal(r.前日区存档摘要,prior);
  assert.match(r.当日区存档摘要,/^[0-9a-f]{64}$/);
  prior=r.当日区存档摘要;hashes.add(prior);
  assert.notEqual(prior,previous[i].当日区存档摘要);
  for(const key of Object.keys(r))if(!key.includes('摘要')&&key!=='核账规则')
   assert.equal(r[key],previous[i][key],key+' day '+r.日序);
  assert.equal(r.当日核验区数,296);assert.equal(r.期初逐户比对区数,296);
  assert.equal(r.家庭期末余额,r.家庭期初余额+r.工资-r.缴费+r.养老金+r.收入补助+r.居民返还-r.家庭净消费);
  assert.equal(r.有餐人数,25000000);assert.equal(r.零餐人数,0);
  assert.equal(r.缺餐份,r.买不起份+r.缺货份);
  deductions+=r.缴费;earned+=r.工资;short+=r.缺餐份;
 }
 assert.equal(hashes.size,30);
 assert.equal(monthly.headsSha256,prior);
 assert.equal(monthly.previousHeadsSha256,days()[28].当日区存档摘要);
 assert.equal(earned,monthly.flows.earned);assert.equal(deductions,monthly.flows.contributions);
 assert.equal(short,5721499);
 const old=json('v16-month-30.json');
 for(const key of ['flows','coverage','national','urban','rural'])assert.deepEqual(monthly[key],old[key]);
});

test('all salary and pocket display totals agree by city, age, duty and the day-30 closed books',()=>{
 const e=json('v17-pockets-30.json'),r=days().at(-1);
 assert.equal(e.formal,false);assert.equal(e.day,30);
 assert.equal(e.checkpoint,r.当日区存档摘要);
 assert.equal(e.unit,'legacy-model-unit');
 assert.equal(e.cities.length,63);assert.equal(new Set(e.cities.map(c=>c.city)).size,63);
 assert.equal(e.cities.reduce((n,c)=>n+c.districts,0),296);
 for(const rows of [e.cities,Object.values(e.groups)]){
  for(const key of Object.keys(e.total))assert.equal(rows.reduce((n,x)=>n+x[key],0),e.total[key]);
  for(const q of rows){
   assert.equal(q.gross,q.deduction+q.net);
   assert.equal(q.openingPocket+q.net+q.pension+q.benefit+q.support,q.pocket+q.spent);
   assert.ok(q.zeroClose<=q.people&&q.zeroOpen<=q.people);
  }
 }
 const t=e.total,g=e.groups;
 assert.deepEqual([t.people,t.gross,t.deduction,t.pension,t.support,t.benefit,t.spent,t.shifts,t.openingPocket,t.pocket],
  [r.人口,r.工资,r.缴费,r.养老金,r.收入补助,r.居民返还,r.家庭净消费,r.获薪班次,r.家庭期初余额,r.家庭期末余额]);
 assert.equal(g.worked.net+g.cover.net,t.net);assert.equal(g.resting.net,0);
 assert.equal(g.minor.pocket,0);assert.equal(g.minor.zeroClose,r.未成年);
 assert.equal(t.zeroClose-g.minor.zeroClose,4580766);
 assert.equal(g.resting.zeroClose,207964);
 assert.equal(g.resting.people,r.轮休);
 assert.equal(g.worked.people+g.cover.people,r.出勤);
 assert.doesNotMatch(JSON.stringify(e),/"(account|holder|slot|name|dwelling|members)"\s*:/);
});

test('legacy zero balances split by spend timing, transitions and family liquidity without minors',()=>{
 const {total:t,groups:g,cities}=json('v17-pockets-30.json');
 for(const row of [t,...cities,...Object.values(g)]){
  const end=row.adultZeroHome+row.adultZeroWithFamilyCash;
  assert.equal(row.adultBecameZero+row.adultStillZero,end);
  assert.equal(row.adultZeroBeforeSpending+row.adultZeroAfterSpending,end);
  assert.equal(row.zeroOpen-row.zeroClose,row.adultRecovered-row.adultBecameZero);
  assert.ok(row.adultZeroAlone<=row.adultZeroHome&&row.adultZeroWithNetWage<=row.adultZeroAfterSpending);
 }
 for(const [key,row] of Object.entries(g)){
  assert.equal(row.adultZeroHome+row.adultZeroWithFamilyCash,key==='minor'?0:row.zeroClose);
  assert.equal(row.adultZeroWithNetWage,['cover','worked'].includes(key)?row.zeroClose:0);
 }
 assert.equal(t.adultZeroHome+t.adultZeroWithFamilyCash,t.zeroClose-g.minor.people);
 assert.deepEqual([t.adultZeroBeforeSpending,t.adultZeroAfterSpending,t.adultZeroWithNetWage],[370729,4210037,429137]);
 assert.deepEqual([g.resting.adultZeroHome,g.resting.adultZeroWithFamilyCash],[207113,851]);
});
test('workerd v17 replays all 30 closed days and the month, comparing independent national totals',()=>{
 const daybook=days(),worker=json('v17-workerd.json'),month=json('v17-month-30.json');
 assert.equal(worker.formal,false);assert.equal(worker.build.formal,false);
 assert.equal(worker.build.policy,month.policy);
 assert.equal(worker.build.districts,worker.groupsPerDay*8);
 assert.equal(worker.build.districts*worker.days,8880);
 assert.equal(worker.repeatedCloses,30);
 assert.equal(worker.daily.length,30);
 assert.equal(new Set(worker.daily.map(r=>r.hash)).size,30);
 for(const [i,r] of worker.daily.entries()){
  const x=daybook[i];
  assert.match(r.hash,/^[0-9a-f]{64}$/);
  assert.deepEqual([r.day,r.employed,r.worked,r.retailSupport,r.paid,r.spent,r.hungry],
   [x.日序,x.当日在职,x.出勤,x.其中零售服务代班,x.工资,x.家庭净消费,x.零餐人数]);
 }
 assert.equal(worker.streetGroups,18138);assert.equal(worker.privateBoundaries,12);assert.equal(worker.streetSelections,23);
 assert.equal(worker.build.root,'e9bd21127d0155269e0665fbb5276912944a75045f59be7d5a4ed8d601170157');
 const q=worker.replayedMonth;
 assert.equal(q.day,month.day);
 for(const k of ['people','households','zeroIncomePeople','periodIncome'])assert.equal(q[k],month.national[k]);
 for(const k of ['mean','median','gini','s80s20','poverty'])
  assert.ok(Math.abs(q[k]-month.national[k])<1e-8,k);
 assert.doesNotMatch(JSON.stringify(worker),/"(members|query|answer|local|family)"\s*:/);
});
